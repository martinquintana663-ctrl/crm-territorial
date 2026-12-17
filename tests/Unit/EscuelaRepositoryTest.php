<?php

namespace Tests\Unit;

use App\Modules\Territory\Infrastructure\EscuelaRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

class EscuelaRepositoryTest extends TestCase
{
    private PDO $pdo;
    private EscuelaRepository $repo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        $this->pdo->exec("
            CREATE TABLE escuelas_votacion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                direccion TEXT,
                localidad TEXT NOT NULL,
                latitud REAL,
                longitud REAL,
                activa INTEGER NOT NULL DEFAULT 1,
                UNIQUE (organizacion_id, nombre, localidad)
            );
        ");

        $this->repo = new EscuelaRepository($this->pdo);

        TenantContext::setCurrentUser([
            'id' => 1,
            'organizacion_id' => 1,
            'rol_id' => 2,
            'rol_nombre' => 'Administrador',
        ]);
    }

    protected function tearDown(): void
    {
        TenantContext::setCurrentUser(null);
    }

    public function test_crud_and_coordinate_updates_for_active_tenant(): void
    {
        $id = $this->repo->create([
            'nombre' => 'Escuela Mitre',
            'direccion' => 'San Martin 100',
            'localidad' => 'Tucuman',
            'latitud' => '-26.824100',
            'longitud' => '-65.222200',
            'activa' => 1,
        ]);

        $found = $this->repo->findById($id);
        $this->assertNotNull($found);
        $this->assertSame('Escuela Mitre', $found['nombre']);
        $this->assertEqualsWithDelta(-26.8241, (float)$found['latitud'], 0.00001);
        $this->assertEqualsWithDelta(-65.2222, (float)$found['longitud'], 0.00001);

        $this->repo->update($id, [
            'nombre' => 'Escuela Mitre',
            'direccion' => 'San Martin 120',
            'localidad' => 'Tucuman',
            'latitud' => '-26.830000',
            'longitud' => '-65.210000',
            'activa' => 0,
        ]);

        $updated = $this->repo->findById($id);
        $this->assertSame('San Martin 120', $updated['direccion']);
        $this->assertEqualsWithDelta(-26.83, (float)$updated['latitud'], 0.00001);
        $this->assertSame(0, (int)$updated['activa']);

        $this->assertTrue($this->repo->delete($id));
        $this->assertNull($this->repo->findById($id));
    }

    public function test_rejects_partial_or_out_of_range_coordinates(): void
    {
        try {
            $this->repo->create([
                'nombre' => 'Escuela Sin Lng',
                'localidad' => 'Tucuman',
                'latitud' => '-26.82',
                'longitud' => '',
            ]);
            $this->fail('Expected InvalidArgumentException for partial coordinates');
        } catch (\InvalidArgumentException $e) {
            $this->assertStringContainsString('latitud', strtolower($e->getMessage()));
        }

        $this->expectException(\InvalidArgumentException::class);
        $this->repo->create([
            'nombre' => 'Escuela Fuera Rango',
            'localidad' => 'Tucuman',
            'latitud' => '95.0',
            'longitud' => '-65.2',
        ]);
    }

    public function test_enforces_tenant_isolation_and_uniqueness(): void
    {
        $idOrg1 = $this->repo->create([
            'nombre' => 'Escuela Central',
            'localidad' => 'Alberdi',
            'latitud' => '-27.5861',
            'longitud' => '-65.6200',
        ]);

        // Duplicate in same tenant rejected
        try {
            $this->repo->create([
                'nombre' => 'Escuela Central',
                'localidad' => 'Alberdi',
            ]);
            $this->fail('Expected DomainException on duplicate school');
        } catch (\DomainException $e) {
            $this->assertStringContainsString('Ya existe', $e->getMessage());
        }

        // Switch to tenant 2: cannot see, edit, or delete tenant 1 school
        TenantContext::setCurrentUser([
            'id' => 2,
            'organizacion_id' => 2,
            'rol_id' => 2,
            'rol_nombre' => 'Administrador',
        ]);

        $this->assertSame([], $this->repo->listAll());
        $this->assertNull($this->repo->findById($idOrg1));
        $this->assertFalse($this->repo->delete($idOrg1));

        $this->expectException(\DomainException::class);
        $this->repo->update($idOrg1, [
            'nombre' => 'Hackeada',
            'localidad' => 'Alberdi',
        ]);
    }
}
