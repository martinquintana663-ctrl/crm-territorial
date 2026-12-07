<?php

namespace Tests\Unit;

use App\Modules\Agenda\Infrastructure\EventRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Multi-tenant FK & PII isolation tests for EventRepository (SEC-HIGH-05).
 */
class EventRepositoryTest extends TestCase
{
    private PDO $pdo;
    private EventRepository $repo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        $this->pdo->exec("
            CREATE TABLE usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                rol_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL
            );
            CREATE TABLE personas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL,
                dni TEXT NOT NULL
            );
            CREATE TABLE gestiones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                persona_id INTEGER NOT NULL,
                descripcion TEXT NOT NULL
            );
            CREATE TABLE agenda_eventos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                titulo TEXT NOT NULL,
                descripcion TEXT,
                fecha_hora TEXT NOT NULL,
                tipo TEXT DEFAULT 'reunion',
                gestion_id INTEGER,
                persona_id INTEGER,
                usuario_id INTEGER
            );
        ");

        $this->pdo->exec("
            INSERT INTO usuarios (id, organizacion_id, rol_id, nombre, apellido) VALUES
                (1, 1, 2, 'Admin', 'Org1'),
                (3, 1, 3, 'Operador', 'Org1'),
                (2, 2, 2, 'Admin', 'Org2');
            INSERT INTO personas (id, organizacion_id, nombre, apellido, dni) VALUES
                (1, 1, 'Vecino', 'Org1', '11111111'),
                (2, 2, 'Privado', 'Org2', '22222222');
            INSERT INTO gestiones (id, organizacion_id, persona_id, descripcion) VALUES
                (1, 1, 1, 'Gestion Org1'),
                (2, 2, 2, 'Gestion Secreta Org2');
        ");

        $this->repo = new EventRepository($this->pdo);
    }

    protected function tearDown(): void
    {
        TenantContext::setCurrentUser(null);
    }

    private function actAsTenant1Admin(): array
    {
        $user = ['id' => 1, 'organizacion_id' => 1, 'rol_id' => 2, 'rol_nombre' => 'Administrador'];
        TenantContext::setCurrentUser($user);
        return $user;
    }

    public function test_create_rejects_cross_tenant_persona_gestion_and_usuario(): void
    {
        $this->actAsTenant1Admin();

        foreach ([
            ['persona_id' => 2],
            ['gestion_id' => 2],
            ['usuario_id' => 2],
        ] as $badFk) {
            try {
                $this->repo->create(array_merge([
                    'titulo' => 'Evento Malicioso',
                    'fecha_hora' => '2026-06-15 10:00:00',
                ], $badFk));
                $this->fail('Expected DomainException for cross-tenant FK: ' . json_encode($badFk));
            } catch (\DomainException $e) {
                $this->assertNotEmpty($e->getMessage());
            }
        }
    }

    public function test_create_rejects_non_integer_and_negative_fks(): void
    {
        $this->actAsTenant1Admin();

        foreach (['abc', '-5', '0'] as $bad) {
            try {
                $this->repo->create([
                    'titulo' => 'Bad FK',
                    'fecha_hora' => '2026-06-15 10:00:00',
                    'persona_id' => $bad,
                ]);
                $this->fail("Expected InvalidArgumentException for persona_id={$bad}");
            } catch (\InvalidArgumentException $e) {
                $this->assertStringContainsString('persona_id', $e->getMessage());
            }
        }
    }

    public function test_list_by_tenant_never_leaks_cross_tenant_pii_via_left_joins(): void
    {
        $user = $this->actAsTenant1Admin();

        // Simulate a legacy/tampered row in Org 1 pointing to Org 2's persona, gestion, and usuario
        $this->pdo->exec("
            INSERT INTO agenda_eventos (organizacion_id, titulo, fecha_hora, tipo, gestion_id, persona_id, usuario_id)
            VALUES (1, 'Evento Contaminado', '2026-06-15 10:00:00', 'reunion', 2, 2, 2)
        ");

        $events = $this->repo->listByTenant('2026-06-01 00:00:00', '2026-06-30 23:59:59', $user);
        $this->assertCount(1, $events);
        $this->assertNull($events[0]['persona_dni']);
        $this->assertNull($events[0]['persona_nombre']);
        $this->assertNull($events[0]['gestion_desc']);
        $this->assertNull($events[0]['usuario_nombre']);
    }

    public function test_non_admin_list_only_sees_own_events_and_cross_tenant_find_delete_blocked(): void
    {
        $admin = $this->actAsTenant1Admin();
        $this->repo->create(['titulo' => 'Evento Admin', 'fecha_hora' => '2026-06-10 09:00:00', 'usuario_id' => 1, 'persona_id' => 1]);
        $this->repo->create(['titulo' => 'Evento Operador', 'fecha_hora' => '2026-06-11 09:00:00', 'usuario_id' => 3, 'persona_id' => 1]);

        // Seed Tenant 2 event
        $this->pdo->exec("INSERT INTO agenda_eventos (id, organizacion_id, titulo, fecha_hora, usuario_id) VALUES (99, 2, 'Org2 Event', '2026-06-12 09:00:00', 2)");

        // Tenant 1 cannot find or delete Tenant 2's event
        $this->assertNull($this->repo->findById(99));
        $this->assertFalse($this->repo->deleteById(99));

        // Non-admin user (id 3) only sees their own event
        $operador = ['id' => 3, 'organizacion_id' => 1, 'rol_id' => 3, 'rol_nombre' => 'Operador'];
        TenantContext::setCurrentUser($operador);
        $visible = $this->repo->listByTenant('2026-06-01 00:00:00', '2026-06-30 23:59:59', $operador);
        $this->assertCount(1, $visible);
        $this->assertSame('Evento Operador', $visible[0]['titulo']);
    }
}
