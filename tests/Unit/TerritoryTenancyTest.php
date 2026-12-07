<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Modules\Territory\Infrastructure\BarrioRepository;
use App\Modules\Territory\Infrastructure\DomicilioRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Tenant isolation tests for DomicilioRepository and BarrioRepository (SEC-MED-01).
 */
class TerritoryTenancyTest extends TestCase
{
    private PDO $pdo;
    private DomicilioRepository $domicilioRepo;
    private BarrioRepository $barrioRepo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        $this->pdo->exec("
            CREATE TABLE barrios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER DEFAULT NULL,
                nombre TEXT NOT NULL,
                localidad TEXT NOT NULL
            );
            CREATE TABLE personas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL
            );
            CREATE TABLE domicilios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                persona_id INTEGER NOT NULL,
                calle TEXT NOT NULL,
                numero TEXT,
                barrio_id INTEGER NOT NULL,
                localidad TEXT NOT NULL,
                latitud REAL,
                longitud REAL,
                origen TEXT DEFAULT 'sistema',
                editado_manual INTEGER DEFAULT 1
            );
        ");

        $this->pdo->exec("
            INSERT INTO barrios (id, organizacion_id, nombre, localidad) VALUES
                (1, NULL, 'Centro', 'Esperanza'),
                (2, 1, 'Barrio Org 1', 'Esperanza'),
                (3, 2, 'Barrio Org 2', 'Esperanza');
            INSERT INTO personas (id, organizacion_id, nombre) VALUES
                (10, 1, 'Juan Org 1'),
                (20, 2, 'Maria Org 2');
            INSERT INTO domicilios (id, persona_id, calle, numero, barrio_id, localidad) VALUES
                (100, 10, 'Mitre', '123', 1, 'Esperanza'),
                (200, 20, 'Belgrano', '456', 1, 'Esperanza');
        ");

        $this->domicilioRepo = new DomicilioRepository($this->pdo);
        $this->barrioRepo = new BarrioRepository($this->pdo);
    }

    protected function tearDown(): void
    {
        TenantContext::setCurrentUser(null);
    }

    public function test_domicilio_repository_isolates_find_all_and_delete_by_tenant(): void
    {
        TenantContext::setCurrentUser(['id' => 2, 'rol_id' => 2, 'rol_nombre' => 'Administrador', 'organizacion_id' => 1]);

        $this->assertNotNull($this->domicilioRepo->findById(100));
        $this->assertNull($this->domicilioRepo->findById(200));

        $all = $this->domicilioRepo->all();
        $this->assertCount(1, $all);
        $this->assertSame(100, (int) $all[0]['id']);

        // Cross-tenant delete must fail and leave Org 2's row intact
        $this->assertFalse($this->domicilioRepo->deleteById(200));
        $stillThere = $this->pdo->query("SELECT COUNT(*) FROM domicilios WHERE id = 200")->fetchColumn();
        $this->assertSame(1, (int) $stillThere);

        // Own-tenant delete succeeds
        $this->assertTrue($this->domicilioRepo->deleteById(100));
    }

    public function test_barrio_repository_scopes_reads_and_writes_to_tenant_and_global(): void
    {
        TenantContext::setCurrentUser(['id' => 2, 'rol_id' => 2, 'rol_nombre' => 'Administrador', 'organizacion_id' => 1]);

        $visible = $this->barrioRepo->all();
        $ids = array_map(static fn ($r) => (int) $r['id'], $visible);
        $this->assertSame([2, 1], $ids); // Ordered by nombre ASC: 'Barrio Org 1', 'Centro'
        $this->assertNull($this->barrioRepo->findById(3));

        // Creating a barrio as tenant 1 assigns organizacion_id = 1
        $newId = $this->barrioRepo->create('Norte Org 1', 'Esperanza');
        $orgId = $this->pdo->query("SELECT organizacion_id FROM barrios WHERE id = $newId")->fetchColumn();
        $this->assertSame(1, (int) $orgId);

        // Tenant cannot delete global barrio (id=1)
        $this->expectException(\DomainException::class);
        $this->barrioRepo->deleteById(1);
    }
}
