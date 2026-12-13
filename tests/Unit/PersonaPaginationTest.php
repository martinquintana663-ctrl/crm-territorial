<?php

namespace Tests\Unit;

use App\Modules\Social\Infrastructure\PersonaRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

class PersonaPaginationTest extends TestCase
{
    private PDO $pdo;
    private PersonaRepository $repo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        $this->pdo->sqliteCreateFunction('CONCAT', function (...$args): ?string {
            foreach ($args as $arg) {
                if ($arg === null) {
                    return null;
                }
            }
            return implode('', $args);
        });

        $this->pdo->exec("
            CREATE TABLE barrios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                localidad TEXT
            );
            CREATE TABLE personas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                dni TEXT NOT NULL,
                dni_normalizado TEXT,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL,
                telefono TEXT,
                fecha_nacimiento TEXT,
                sexo TEXT NOT NULL,
                observaciones TEXT,
                escuela_votacion TEXT,
                mesa_votacion TEXT,
                circuito_votacion TEXT,
                es_puntero INTEGER DEFAULT 0,
                puntero_id INTEGER,
                origen TEXT DEFAULT 'sistema',
                estado_padron TEXT DEFAULT 'manual'
            );
            CREATE TABLE domicilios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                persona_id INTEGER NOT NULL,
                calle TEXT,
                numero TEXT,
                barrio_id INTEGER,
                localidad TEXT,
                latitud REAL,
                longitud REAL,
                origen TEXT DEFAULT 'sistema',
                editado_manual INTEGER DEFAULT 0
            );
        ");

        $stmt = $this->pdo->prepare("
            INSERT INTO personas (organizacion_id, dni, dni_normalizado, nombre, apellido, sexo)
            VALUES (?, ?, ?, ?, ?, 'M')
        ");

        for ($i = 1; $i <= 25; $i++) {
            $dni = str_pad((string)(30000000 + $i), 8, '0', STR_PAD_LEFT);
            $stmt->execute([1, $dni, $dni, "Nombre{$i}", "Apellido{$i}"]);
        }

        // Different tenant rows should never leak into pagination or totals
        for ($i = 1; $i <= 5; $i++) {
            $dni = str_pad((string)(40000000 + $i), 8, '0', STR_PAD_LEFT);
            $stmt->execute([2, $dni, $dni, "Otro{$i}", "Tenant{$i}"]);
        }

        $this->repo = new PersonaRepository($this->pdo);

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

    public function test_list_paginated_returns_pages_and_clamps_limits(): void
    {
        $page1 = $this->repo->listPaginated([], 1, 3); // below min 10 -> clamped to 10
        $this->assertCount(10, $page1['data']);
        $this->assertSame(10, $page1['pagination']['limit']);
        $this->assertSame(25, $page1['pagination']['total']);
        $this->assertSame(3, $page1['pagination']['total_pages']);
        $this->assertSame(1, $page1['pagination']['page']);

        $page3 = $this->repo->listPaginated([], 3, 10);
        $this->assertCount(5, $page3['data']);
        $this->assertSame(3, $page3['pagination']['page']);

        $clampedMax = $this->repo->listPaginated([], 1, 500); // above max 100 -> clamped to 100
        $this->assertSame(100, $clampedMax['pagination']['limit']);
        $this->assertCount(25, $clampedMax['data']);

        $outOfRangePage = $this->repo->listPaginated([], 99, 10);
        $this->assertSame(3, $outOfRangePage['pagination']['page']);
        $this->assertCount(5, $outOfRangePage['data']);
    }

    public function test_list_paginated_filters_by_search_and_updates_total(): void
    {
        $res = $this->repo->listPaginated(['search' => '30000015'], 1, 10);
        $this->assertCount(1, $res['data']);
        $this->assertSame(1, $res['pagination']['total']);
        $this->assertSame('30000015', $res['data'][0]['dni']);
    }

    public function test_list_simple_supports_search_and_limit(): void
    {
        $limited = $this->repo->listSimple(null, 5);
        $this->assertCount(5, $limited);

        $filtered = $this->repo->listSimple('Apellido2', 5);
        $this->assertLessThanOrEqual(5, count($filtered));
        $this->assertNotEmpty($filtered);
        foreach ($filtered as $row) {
            $this->assertStringContainsString('Apellido2', $row['apellido']);
        }
    }

    public function test_list_paginated_orders_alphabetically_a_to_z(): void
    {
        $this->pdo->exec("DELETE FROM personas");
        $stmt = $this->pdo->prepare("
            INSERT INTO personas (organizacion_id, dni, dni_normalizado, nombre, apellido, sexo)
            VALUES (1, ?, ?, ?, ?, 'M')
        ");
        $stmt->execute(['31000001', '31000001', 'Zoe', 'Zapata']);
        $stmt->execute(['31000002', '31000002', 'Carlos', 'Alvarez']);
        $stmt->execute(['31000003', '31000003', 'Ana', 'Alvarez']);
        $stmt->execute(['31000004', '31000004', 'Bruno', 'Mendez']);

        $res = $this->repo->listPaginated([], 1, 10);
        $ordered = array_map(
            static fn (array $p): string => $p['apellido'] . ', ' . $p['nombre'],
            $res['data']
        );

        $this->assertSame([
            'Alvarez, Ana',
            'Alvarez, Carlos',
            'Mendez, Bruno',
            'Zapata, Zoe',
        ], $ordered);
    }

    public function test_list_paginated_filters_by_age_range_accurately(): void
    {
        $this->pdo->exec("DELETE FROM personas");
        $today = new \DateTimeImmutable('today');

        $stmt = $this->pdo->prepare("
            INSERT INTO personas (organizacion_id, dni, dni_normalizado, nombre, apellido, fecha_nacimiento, sexo)
            VALUES (1, ?, ?, ?, ?, ?, 'M')
        ");

        // 17 years + 364 days -> menor
        $stmt->execute(['32000001', '32000001', 'Menor', 'Uno', $today->modify('-18 years +1 day')->format('Y-m-d')]);
        // Turns 18 today -> electoral
        $stmt->execute(['32000002', '32000002', 'Dieciocho', 'Dos', $today->modify('-18 years')->format('Y-m-d')]);
        // 60 years + 364 days -> electoral
        $stmt->execute(['32000003', '32000003', 'Sesenta', 'Tres', $today->modify('-61 years +1 day')->format('Y-m-d')]);
        // Turns 61 today -> mayor
        $stmt->execute(['32000004', '32000004', 'SesentaYUno', 'Cuatro', $today->modify('-61 years')->format('Y-m-d')]);
        // NULL fecha_nacimiento -> excluded from all age filters
        $stmt->execute(['32000005', '32000005', 'SinFecha', 'Cinco', null]);

        $menores = $this->repo->listPaginated(['rango_edad' => 'menor'], 1, 10);
        $this->assertSame(['32000001'], array_column($menores['data'], 'dni'));

        $electoral = $this->repo->listPaginated(['rango_edad' => 'electoral'], 1, 10);
        $this->assertSame(['32000002', '32000003'], array_column($electoral['data'], 'dni'));

        $mayores = $this->repo->listPaginated(['rango_edad' => 'mayor'], 1, 10);
        $this->assertSame(['32000004'], array_column($mayores['data'], 'dni'));
    }
}
