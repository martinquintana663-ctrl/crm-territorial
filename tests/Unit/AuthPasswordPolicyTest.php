<?php

namespace Tests\Unit;

use App\Modules\Tenant\Infrastructure\UserRepository;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Auth password policy & active-user enforcement tests for UserRepository (SEC-MED-03).
 */
class AuthPasswordPolicyTest extends TestCase
{
    private PDO $pdo;
    private UserRepository $repo;
    private string $superAdminHash;
    private string $activeUserHash;
    private string $inactiveUserHash;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        $this->pdo->exec("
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

        $this->superAdminHash = password_hash('SuperSecret123!', PASSWORD_BCRYPT);
        $this->activeUserHash = password_hash('ActivePass123!', PASSWORD_BCRYPT);
        $this->inactiveUserHash = password_hash('InactivePass123!', PASSWORD_BCRYPT);

        $stmt = $this->pdo->prepare("
            INSERT INTO usuarios (id, organizacion_id, sede_id, rol_id, nombre, apellido, usuario, email, password_hash, debe_cambiar_password, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([1, 1, 1, 1, 'Root', 'SA', 'superadmin', 'sa@crm.test', $this->superAdminHash, 1, 'activo']);
        $stmt->execute([2, 1, 1, 2, 'Active', 'User', 'active1', 'active1@org1.test', $this->activeUserHash, 1, 'activo']);
        $stmt->execute([3, 1, 1, 2, 'Inactive', 'User', 'inactive1', 'inactive1@org1.test', $this->inactiveUserHash, 1, 'inactivo']);

        $this->repo = new UserRepository($this->pdo);
    }

    public function test_find_active_password_hash_by_id_returns_hash_for_active_tenant_user(): void
    {
        $hash = $this->repo->findActivePasswordHashById(2);

        $this->assertSame($this->activeUserHash, $hash);
        $this->assertTrue(password_verify('ActivePass123!', $hash));
    }

    public function test_find_active_password_hash_by_id_returns_hash_for_active_superadmin(): void
    {
        $hash = $this->repo->findActivePasswordHashById(1);

        $this->assertSame($this->superAdminHash, $hash);
        $this->assertTrue(password_verify('SuperSecret123!', $hash));
    }

    public function test_find_active_password_hash_by_id_returns_null_for_inactive_or_missing_user(): void
    {
        $this->assertNull($this->repo->findActivePasswordHashById(3));
        $this->assertNull($this->repo->findActivePasswordHashById(999));
    }

    public function test_cambiar_propia_password_updates_active_user_and_clears_flag(): void
    {
        $newSessionVersion = $this->repo->cambiarPropiaPassword(2, 'NewStrongPassword2026!');

        $this->assertSame(2, $newSessionVersion);

        $row = $this->pdo->query("SELECT password_hash, debe_cambiar_password, session_version FROM usuarios WHERE id = 2")->fetch(PDO::FETCH_ASSOC);
        $this->assertSame(0, (int)$row['debe_cambiar_password']);
        $this->assertSame(2, (int)$row['session_version']);
        $this->assertTrue(password_verify('NewStrongPassword2026!', $row['password_hash']));
        $this->assertFalse(password_verify('ActivePass123!', $row['password_hash']));
    }

    public function test_cambiar_propia_password_rejects_inactive_user_without_modifying_row(): void
    {
        $newSessionVersion = $this->repo->cambiarPropiaPassword(3, 'NewStrongPassword2026!');

        $this->assertNull($newSessionVersion);

        $row = $this->pdo->query("SELECT password_hash, debe_cambiar_password, session_version FROM usuarios WHERE id = 3")->fetch(PDO::FETCH_ASSOC);
        $this->assertSame(1, (int)$row['debe_cambiar_password']);
        $this->assertSame(1, (int)$row['session_version']);
        $this->assertSame($this->inactiveUserHash, $row['password_hash']);
    }
}
