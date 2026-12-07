<?php

namespace Tests\Unit;

use App\Modules\Social\Infrastructure\GestionRepository;
use App\Modules\Social\Infrastructure\PersonaRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Cross-tenant isolation tests for PersonaRepository and GestionRepository (SEC-HIGH-06).
 */
class SocialTenantIsolationTest extends TestCase
{
    private PDO $pdo;
    private PersonaRepository $personaRepo;
    private GestionRepository $gestionRepo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        // Register MySQL-compatible helper functions used by repository SQL queries
        $this->pdo->sqliteCreateFunction('CONCAT', function (...$args): ?string {
            foreach ($args as $arg) {
                if ($arg === null) {
                    return null;
                }
            }
            return implode('', $args);
        });
        $this->pdo->sqliteCreateFunction('NOW', static fn (): string => '2026-01-01 12:00:00');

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
            CREATE TABLE usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL
            );
            CREATE TABLE tipos_gestion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER,
                nombre TEXT NOT NULL,
                plantilla_nota_pedido TEXT
            );
            CREATE TABLE estados_gestion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL
            );
            CREATE TABLE gestiones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                persona_id INTEGER NOT NULL,
                tipo_gestion_id INTEGER NOT NULL,
                estado_id INTEGER NOT NULL,
                usuario_id INTEGER,
                descripcion TEXT NOT NULL,
                fecha_gestion TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT
            );
            CREATE TABLE notas_gestion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                gestion_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                nota TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE archivos_gestion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                gestion_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                nombre_original TEXT NOT NULL,
                ruta_almacenamiento TEXT NOT NULL,
                tamanio INTEGER NOT NULL,
                tipo_mime TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
        ");

        $this->pdo->exec("
            INSERT INTO barrios (id, nombre, localidad) VALUES (1, 'Centro', 'Tucuman');

            INSERT INTO usuarios (id, organizacion_id, nombre, apellido) VALUES
                (1, 1, 'Operador', 'Org1'),
                (2, 2, 'Secreto', 'Org2');

            INSERT INTO personas (id, organizacion_id, dni, dni_normalizado, nombre, apellido, sexo, es_puntero, puntero_id) VALUES
                (1, 1, '10000001', '10000001', 'Puntero', 'OrgUno', 'M', 1, NULL),
                (2, 1, '10000002', '10000002', 'Ciudadano', 'OrgUno', 'F', 0, NULL),
                (3, 2, '20000001', '20000001', 'Puntero', 'OrgDos', 'M', 1, NULL),
                (4, 2, '20000002', '20000002', 'Ciudadano', 'OrgDos', 'F', 0, NULL);

            INSERT INTO estados_gestion (id, nombre) VALUES
                (1, 'Pendiente'),
                (2, 'Resuelta');

            INSERT INTO tipos_gestion (id, organizacion_id, nombre) VALUES
                (1, NULL, 'Global Bolson'),
                (2, 1, 'Tipo OrgUno'),
                (3, 2, 'Tipo Secreto OrgDos');

            INSERT INTO gestiones (id, organizacion_id, persona_id, tipo_gestion_id, estado_id, usuario_id, descripcion, fecha_gestion) VALUES
                (1, 1, 2, 2, 1, 1, 'Gestion Org 1', '2026-01-01 10:00:00'),
                (2, 2, 4, 3, 1, 2, 'Gestion Org 2', '2026-01-01 11:00:00');
        ");

        $this->personaRepo = new PersonaRepository($this->pdo);
        $this->gestionRepo = new GestionRepository($this->pdo);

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

    public function test_persona_create_rejects_cross_tenant_puntero_id(): void
    {
        $this->expectException(\DomainException::class);

        $this->personaRepo->create([
            'dni' => '30111222',
            'nombre' => 'Ana',
            'apellido' => 'Perez',
            'sexo' => 'F',
            'puntero_id' => 3, // Puntero belonging to Org 2
        ]);
    }

    public function test_persona_update_rejects_cross_tenant_and_self_puntero_id(): void
    {
        // Cross-tenant puntero_id must throw DomainException
        try {
            $this->personaRepo->update(2, [
                'dni' => '10000002',
                'nombre' => 'Ciudadano',
                'apellido' => 'OrgUno',
                'sexo' => 'F',
                'puntero_id' => 3, // Org 2 puntero
            ]);
            $this->fail('Expected DomainException for cross-tenant puntero_id on update.');
        } catch (\DomainException $e) {
            $this->assertStringContainsString('puntero', strtolower($e->getMessage()));
        }

        // Self-reference must throw DomainException
        try {
            $this->personaRepo->update(1, [
                'dni' => '10000001',
                'nombre' => 'Puntero',
                'apellido' => 'OrgUno',
                'sexo' => 'M',
                'es_puntero' => 1,
                'puntero_id' => 1,
            ]);
            $this->fail('Expected DomainException for self-referencing puntero_id on update.');
        } catch (\DomainException $e) {
            $this->assertStringContainsString('propio puntero', strtolower($e->getMessage()));
        }

        // Same-tenant valid puntero_id succeeds
        $ok = $this->personaRepo->update(2, [
            'dni' => '10000002',
            'nombre' => 'Ciudadano',
            'apellido' => 'OrgUno',
            'sexo' => 'F',
            'puntero_id' => 1,
        ]);
        $this->assertTrue($ok);
    }

    public function test_persona_left_join_never_leaks_cross_tenant_puntero_name(): void
    {
        // Simulate legacy/corrupt row in Org 1 pointing to Org 2 puntero (id=3)
        $this->pdo->exec("UPDATE personas SET puntero_id = 3 WHERE id = 2 AND organizacion_id = 1");

        $row = $this->personaRepo->findByIdWithDomicilio(2);
        $this->assertNotNull($row);
        $this->assertNull($row['puntero_nombre_completo']);

        $list = $this->personaRepo->listAll();
        $found = null;
        foreach ($list as $item) {
            if ((int)$item['id'] === 2) {
                $found = $item;
                break;
            }
        }
        $this->assertNotNull($found);
        $this->assertNull($found['puntero_nombre_completo']);
    }

    public function test_persona_list_all_tipo_gestion_pendiente_ignores_cross_tenant_gestiones(): void
    {
        // Corrupt cross-tenant gestion row pointing to Org 1 persona (id=2) under Org 2
        $this->pdo->exec("
            INSERT INTO gestiones (organizacion_id, persona_id, tipo_gestion_id, estado_id, usuario_id, descripcion, fecha_gestion)
            VALUES (2, 2, 3, 1, 2, 'Cross-tenant gestion', '2026-01-02 10:00:00')
        ");

        $filtered = $this->personaRepo->listAll(['tipo_gestion_pendiente_id' => 3]);
        $this->assertSame([], $filtered);
    }

    public function test_gestion_crear_rejects_cross_tenant_tipo_gestion_id(): void
    {
        // Global tipo_gestion (id=1) is allowed
        $this->assertTrue($this->gestionRepo->crear(2, 1, 'Asistencia global', 1));

        // Same-tenant tipo_gestion (id=2) is allowed
        $this->assertTrue($this->gestionRepo->crear(2, 2, 'Asistencia local', 1));

        // Cross-tenant tipo_gestion (id=3 belongs to Org 2) must be rejected
        $this->expectException(\Exception::class);
        $this->gestionRepo->crear(2, 3, 'Intento cross-tenant', 1);
    }

    public function test_gestion_belongs_to_tenant_and_registrar_archivo_reject_cross_tenant_gestion(): void
    {
        $this->assertTrue($this->gestionRepo->belongsToTenant(1));
        $this->assertFalse($this->gestionRepo->belongsToTenant(2));

        // Same-tenant gestion file registration succeeds
        $archivoId = $this->gestionRepo->registrarArchivo(1, 1, 'doc.pdf', '1/gestiones/doc.pdf', 1024, 'application/pdf');
        $this->assertGreaterThan(0, $archivoId);

        // Cross-tenant gestion (id=2 belongs to Org 2) must throw DomainException
        $this->expectException(\DomainException::class);
        $this->gestionRepo->registrarArchivo(2, 1, 'evil.pdf', '1/gestiones/evil.pdf', 1024, 'application/pdf');
    }

    public function test_gestion_queries_do_not_leak_cross_tenant_users_via_joins(): void
    {
        // Simulate a gestion in Org 1 referencing a user from Org 2 (id=2)
        $this->pdo->exec("UPDATE gestiones SET usuario_id = 2 WHERE id = 1 AND organizacion_id = 1");

        $byPersona = $this->gestionRepo->listarPorPersona(2);
        $this->assertCount(1, $byPersona);
        $this->assertNull($byPersona[0]['usuario_nombre']);

        $all = $this->gestionRepo->listarTodas();
        $this->assertCount(1, $all);
        $this->assertNull($all[0]['usuario_nombre']);

        $detalle = $this->gestionRepo->obtenerDetalle(1);
        $this->assertNull($detalle['gestion']['usuario_nombre']);
    }
}
