<?php

namespace Tests\Unit;

use App\Modules\Tenant\Infrastructure\UserRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Privilege escalation & tenant isolation tests for UserRepository (SEC-HIGH-09).
 */
class UserRepositoryTest extends TestCase
{
    private PDO $pdo;
    private UserRepository $repo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        $this->pdo->exec("
            CREATE TABLE permisos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL
            );
            CREATE TABLE roles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER,
                nombre TEXT NOT NULL
            );
            CREATE TABLE rol_permiso (
                rol_id INTEGER NOT NULL,
                permiso_id INTEGER NOT NULL
            );
            CREATE TABLE sedes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL
            );
            CREATE TABLE usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                sede_id INTEGER,
                rol_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL,
                usuario TEXT NOT NULL,
                email TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                debe_cambiar_password INTEGER DEFAULT 0,
                estado TEXT DEFAULT 'activo',
                session_version INTEGER DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
        ");

        $this->pdo->exec("
            INSERT INTO permisos (id, nombre) VALUES
                (1, 'usuarios.crear'),
                (2, 'personas.ver'),
                (3, 'gestiones.crear');
            INSERT INTO roles (id, organizacion_id, nombre) VALUES
                (1, NULL, 'SuperAdmin'),
                (2, NULL, 'Administrador'),
                (3, 1, 'OperadorUsuarios'),
                (4, 1, 'SoloPersonas'),
                (5, 1, 'OperadorGestiones'),
                (6, 1, 'SinPermisos'),
                (7, 2, 'RolOtroTenant');
            INSERT INTO rol_permiso (rol_id, permiso_id) VALUES
                (2, 1), (2, 2), (2, 3),
                (3, 1), (3, 2),
                (4, 2),
                (5, 3);
            INSERT INTO sedes (id, organizacion_id, nombre) VALUES
                (1, 1, 'Sede Org 1'),
                (2, 2, 'Sede Org 2');
            INSERT INTO usuarios (id, organizacion_id, sede_id, rol_id, nombre, apellido, usuario, email, password_hash, estado) VALUES
                (1, 1, 1, 1, 'Root', 'SA', 'superadmin', 'sa@crm.test', 'hash', 'activo'),
                (2, 1, 1, 2, 'Admin', 'Org1', 'admin1', 'admin1@org1.test', 'hash', 'activo'),
                (3, 1, 1, 3, 'Custom', 'User', 'custom1', 'custom1@org1.test', 'hash', 'activo'),
                (4, 1, 1, 4, 'Basic', 'User', 'basic1', 'basic1@org1.test', 'hash', 'activo'),
                (5, 1, 1, 5, 'Disjoint', 'User', 'disjoint1', 'disjoint1@org1.test', 'hash', 'activo');
        ");

        $this->repo = new UserRepository($this->pdo);
    }

    protected function tearDown(): void
    {
        TenantContext::setCurrentUser(null);
    }

    public function test_custom_role_cannot_create_admin_or_disjoint_role_user(): void
    {
        TenantContext::setCurrentUser(['id' => 3, 'organizacion_id' => 1, 'rol_id' => 3, 'rol_nombre' => 'OperadorUsuarios']);

        // Cannot create Administrador (rol_id = 2)
        try {
            $this->repo->crear([
                'nombre' => 'Esc', 'apellido' => 'Admin', 'usuario' => 'esc1',
                'email' => 'esc1@org1.test', 'password' => 'secret123', 'rol_id' => 2,
            ]);
            $this->fail('Expected DomainException when custom role assigns rol_id=2');
        } catch (\DomainException $e) {
            $this->assertStringContainsString('Administrador', $e->getMessage());
        }

        // Cannot create user with disjoint permission (rol_id = 5 has gestiones.crear)
        $this->expectException(\DomainException::class);
        $this->repo->crear([
            'nombre' => 'Esc', 'apellido' => 'Disjoint', 'usuario' => 'esc2',
            'email' => 'esc2@org1.test', 'password' => 'secret123', 'rol_id' => 5,
        ]);
    }

    public function test_custom_role_cannot_self_promote_or_manage_admin_or_disjoint_user(): void
    {
        TenantContext::setCurrentUser(['id' => 3, 'organizacion_id' => 1, 'rol_id' => 3, 'rol_nombre' => 'OperadorUsuarios']);

        // Cannot self-change own rol_id
        try {
            $this->repo->actualizarUsuario(3, [
                'nombre' => 'Custom', 'apellido' => 'User', 'usuario' => 'custom1',
                'email' => 'custom1@org1.test', 'rol_id' => 4,
            ]);
            $this->fail('Expected DomainException on self-role change');
        } catch (\DomainException $e) {
            $this->assertStringContainsString('propio rol', $e->getMessage());
        }

        // Cannot deactivate or reset password of Admin (id 2)
        foreach ([
            fn () => $this->repo->actualizarEstado(2, 'inactivo'),
            fn () => $this->repo->restablecerPassword(2, 'hacked123'),
            fn () => $this->repo->actualizarEstado(5, 'inactivo'), // disjoint perms
        ] as $call) {
            try {
                $call();
                $this->fail('Expected DomainException managing higher/disjoint user');
            } catch (\DomainException $e) {
                $this->assertNotEmpty($e->getMessage());
            }
        }
    }

    public function test_stale_session_admin_role_is_blocked_against_live_db_role(): void
    {
        // Session claims rol_id=2 (Administrador), but live DB shows user 3 is rol_id=3!
        TenantContext::setCurrentUser(['id' => 3, 'organizacion_id' => 1, 'rol_id' => 2, 'rol_nombre' => 'Administrador']);

        $this->expectException(\DomainException::class);
        $this->repo->crear([
            'nombre' => 'Stale', 'apellido' => 'Bypass', 'usuario' => 'stale1',
            'email' => 'stale1@org1.test', 'password' => 'secret123', 'rol_id' => 2,
        ]);
    }

    public function test_missing_actor_fails_closed_even_for_zero_permission_role(): void
    {
        TenantContext::setTenantId(1); // No currentUser set!

        $this->expectException(\DomainException::class);
        $this->repo->crear([
            'nombre' => 'Ghost', 'apellido' => 'User', 'usuario' => 'ghost1',
            'email' => 'ghost1@org1.test', 'password' => 'secret123', 'rol_id' => 6,
        ]);
    }

    public function test_admin_can_manage_admin_and_subset_roles_and_rejects_cross_tenant_sede(): void
    {
        TenantContext::setCurrentUser(['id' => 2, 'organizacion_id' => 1, 'rol_id' => 2, 'rol_nombre' => 'Administrador']);

        $newId = $this->repo->crear([
            'nombre' => 'New', 'apellido' => 'Admin', 'usuario' => 'admin2',
            'email' => 'admin2@org1.test', 'password' => 'secret123', 'rol_id' => 2, 'sede_id' => 1,
        ]);
        $this->assertGreaterThan(0, $newId);
        $this->assertTrue($this->repo->actualizarEstado($newId, 'inactivo'));

        // Cross-tenant sede_id rejected in actualizarUsuario
        $this->expectException(\DomainException::class);
        $this->repo->actualizarUsuario(4, [
            'nombre' => 'Basic', 'apellido' => 'User', 'usuario' => 'basic1',
            'email' => 'basic1@org1.test', 'rol_id' => 4, 'sede_id' => 2,
        ]);
    }
}
