<?php

namespace Tests\Unit;

use App\Modules\Campanas\Infrastructure\CampanaRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Multi-tenant IDOR & PII isolation tests for CampanaRepository (SEC-HIGH-03).
 */
class CampanaRepositoryTest extends TestCase
{
    private PDO $pdo;
    private CampanaRepository $repo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->sqliteCreateFunction('CONCAT', static fn (...$args): string => implode('', $args));

        $this->createSchema();
        $this->seedTenants();
        $this->repo = new CampanaRepository($this->pdo);
    }

    protected function tearDown(): void
    {
        TenantContext::setCurrentUser(null);
    }

    private function createSchema(): void
    {
        $this->pdo->exec("
            CREATE TABLE usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL,
                email TEXT NOT NULL,
                estado TEXT DEFAULT 'activo'
            );
            CREATE TABLE barrios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL
            );
            CREATE TABLE personas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL,
                dni TEXT,
                telefono TEXT,
                fecha_nacimiento TEXT,
                circuito_votacion TEXT,
                escuela_votacion TEXT,
                estado_padron TEXT DEFAULT 'activo'
            );
            CREATE TABLE domicilios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                persona_id INTEGER NOT NULL,
                barrio_id INTEGER NOT NULL,
                calle TEXT,
                numero TEXT
            );
            CREATE TABLE campanas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                descripcion TEXT,
                estado TEXT DEFAULT 'planificacion',
                fecha_inicio TEXT,
                fecha_fin TEXT,
                usuario_id INTEGER NOT NULL,
                campana_padre_id INTEGER,
                color_id TEXT,
                observaciones TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE campanas_objetivos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                campana_id INTEGER NOT NULL,
                tipo TEXT NOT NULL,
                nombre TEXT NOT NULL,
                meta_numerica INTEGER DEFAULT 0,
                avance_numerico INTEGER DEFAULT 0,
                fecha_limite TEXT,
                usuario_id INTEGER,
                estado TEXT DEFAULT 'pendiente'
            );
            CREATE TABLE campanas_segmentos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                campana_id INTEGER NOT NULL,
                filtro_tipo TEXT NOT NULL,
                campo TEXT NOT NULL,
                valor TEXT NOT NULL
            );
            CREATE TABLE campanas_equipos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                campana_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                rol_campana TEXT NOT NULL
            );
            CREATE TABLE campanas_actividades (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                campana_id INTEGER NOT NULL,
                tipo TEXT NOT NULL,
                fecha TEXT NOT NULL,
                hora TEXT,
                lugar TEXT,
                usuario_id INTEGER NOT NULL,
                descripcion TEXT,
                resultado TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE campanas_contactos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                campana_id INTEGER NOT NULL,
                persona_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                medio TEXT NOT NULL,
                resultado TEXT NOT NULL,
                voto_comprometido TEXT DEFAULT 'indeciso',
                observacion TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
        ");
    }

    private function seedTenants(): void
    {
        // Tenant 1: user 1, persona 1, campaign 1
        // Tenant 2: user 2, persona 2 (sensitive PII), campaign 2 (with objective 1)
        $this->pdo->exec("
            INSERT INTO barrios (id, nombre) VALUES (1, 'Centro');
            INSERT INTO usuarios (id, organizacion_id, nombre, apellido, email) VALUES
                (1, 1, 'Ana', 'Uno', 'ana@org1.test'),
                (2, 2, 'Beto', 'Dos', 'beto@org2.test');
            INSERT INTO personas (id, organizacion_id, nombre, apellido, dni, telefono) VALUES
                (1, 1, 'Vecino', 'Org1', '11111111', '111-111'),
                (2, 2, 'Secreto', 'Org2', '22222222', '222-222');
            INSERT INTO domicilios (id, persona_id, barrio_id, calle, numero) VALUES
                (1, 1, 1, 'Calle Uno', '100'),
                (2, 2, 1, 'Calle Dos', '200');
            INSERT INTO campanas (id, organizacion_id, nombre, estado, usuario_id) VALUES
                (1, 1, 'Campaña Org 1', 'activa', 1),
                (2, 2, 'Campaña Privada Org 2', 'activa', 2);
            INSERT INTO campanas_objetivos (id, campana_id, tipo, nombre, meta_numerica, usuario_id) VALUES
                (1, 2, 'contactos', 'Objetivo Secreto Org 2', 500, 2);
            INSERT INTO campanas_contactos (id, campana_id, persona_id, usuario_id, medio, resultado) VALUES
                (1, 2, 2, 2, 'puerta', 'positivo');
        ");
    }

    private function actAsTenant1(): void
    {
        TenantContext::setCurrentUser([
            'id' => 1,
            'organizacion_id' => 1,
            'rol_nombre' => 'Administrador',
        ]);
    }

    public function test_actualizar_blocks_cross_tenant_campaign_without_wiping_children(): void
    {
        $this->actAsTenant1();

        try {
            $this->repo->actualizar(2, [
                'nombre' => 'Hacked',
                'usuario_id' => 1,
                'objetivos' => [],
                'segmentos' => [],
                'equipos' => [],
            ]);
            $this->fail('Expected DomainException on cross-tenant actualizar');
        } catch (\DomainException $e) {
            $this->assertSame('Recurso no encontrado.', $e->getMessage());
        }

        // Verify Tenant 2's objective was NOT deleted
        $count = (int) $this->pdo->query('SELECT COUNT(*) FROM campanas_objetivos WHERE campana_id = 2')->fetchColumn();
        $this->assertSame(1, $count);
    }

    public function test_dashboard_and_comparativa_block_cross_tenant_pii_leak(): void
    {
        $this->actAsTenant1();

        try {
            $this->repo->obtenerMétricasDashboard(2);
            $this->fail('Expected DomainException on cross-tenant dashboard');
        } catch (\DomainException $e) {
            $this->assertSame('Recurso no encontrado.', $e->getMessage());
        }

        $this->expectException(\DomainException::class);
        $this->repo->obtenerComparativa(1, 2);
    }

    public function test_registrar_actividad_and_contacto_block_cross_tenant_campaign_and_fks(): void
    {
        $this->actAsTenant1();

        // Cross-tenant campaign in actividad
        try {
            $this->repo->registrarActividad(2, ['tipo' => 'timbreo', 'fecha' => '2026-06-01', 'usuario_id' => 1]);
            $this->fail('Expected DomainException for cross-tenant campaign in registrarActividad');
        } catch (\DomainException $e) {
            $this->assertSame('Recurso no encontrado.', $e->getMessage());
        }

        // Cross-tenant persona_id in own campaign
        try {
            $this->repo->registrarContacto(1, [
                'persona_id' => 2,
                'usuario_id' => 1,
                'medio' => 'telefono',
                'resultado' => 'ok',
            ]);
            $this->fail('Expected DomainException for cross-tenant persona_id in registrarContacto');
        } catch (\DomainException $e) {
            $this->assertSame('Recurso no encontrado.', $e->getMessage());
        }

        // Cross-tenant usuario_id in own campaign
        $this->expectException(\DomainException::class);
        $this->repo->registrarContacto(1, [
            'persona_id' => 1,
            'usuario_id' => 2,
            'medio' => 'telefono',
            'resultado' => 'ok',
        ]);
    }

    public function test_objective_crud_and_campaign_delete_block_cross_tenant(): void
    {
        $this->actAsTenant1();

        foreach ([
            fn () => $this->repo->agregarObjetivo(2, ['tipo' => 'contactos', 'nombre' => 'X']),
            fn () => $this->repo->actualizarObjetivo(2, 1, ['tipo' => 'contactos', 'nombre' => 'X']),
            fn () => $this->repo->eliminarObjetivo(2, 1),
        ] as $call) {
            try {
                $call();
                $this->fail('Expected DomainException on cross-tenant objective operation');
            } catch (\DomainException $e) {
                $this->assertSame('Recurso no encontrado.', $e->getMessage());
            }
        }

        // Cross-tenant campaign delete must return false and preserve row
        $this->assertFalse($this->repo->eliminar(2));
        $exists = (int) $this->pdo->query('SELECT COUNT(*) FROM campanas WHERE id = 2')->fetchColumn();
        $this->assertSame(1, $exists);
    }

    public function test_same_tenant_operations_work_end_to_end(): void
    {
        $this->actAsTenant1();

        $objId = $this->repo->agregarObjetivo(1, [
            'tipo' => 'contactos',
            'nombre' => 'Meta Centro',
            'meta_numerica' => 100,
            'responsable_id' => 1,
        ]);
        $this->assertGreaterThan(0, $objId);
        $this->assertTrue($this->repo->actualizarObjetivo(1, $objId, [
            'tipo' => 'contactos',
            'nombre' => 'Meta Centro Actualizada',
            'meta_numerica' => 150,
            'responsable_id' => 1,
        ]));

        $actId = $this->repo->registrarActividad(1, ['tipo' => 'reunion', 'fecha' => '2026-06-10', 'usuario_id' => 1]);
        $contId = $this->repo->registrarContacto(1, [
            'persona_id' => 1,
            'usuario_id' => 1,
            'medio' => 'puerta',
            'resultado' => 'positivo',
            'voto_comprometido' => 'seguro',
        ]);
        $this->assertGreaterThan(0, $actId);
        $this->assertGreaterThan(0, $contId);

        $metrics = $this->repo->obtenerMétricasDashboard(1);
        $this->assertSame(1, $metrics['total_contactos']);
        $this->assertSame('11111111', $metrics['contactos_recientes'][0]['dni']);

        $this->assertTrue($this->repo->eliminarObjetivo(1, $objId));
    }
}
