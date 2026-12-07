<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Shared\Infrastructure\Security\SessionGuard;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Live session validation & revocation tests (SEC-MED-02).
 */
class SessionGuardTest extends TestCase
{
    private PDO $pdo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        $this->pdo->exec("
            CREATE TABLE organizaciones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                estado TEXT NOT NULL DEFAULT 'activo'
            );
            CREATE TABLE usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER,
                rol_id INTEGER NOT NULL,
                estado TEXT NOT NULL DEFAULT 'activo',
                session_version INTEGER NOT NULL DEFAULT 1
            );
            INSERT INTO organizaciones (id, estado) VALUES
                (1, 'activo'),
                (2, 'suspendido');
            INSERT INTO usuarios (id, organizacion_id, rol_id, estado, session_version) VALUES
                (1, 2, 1, 'activo', 3),
                (2, 1, 2, 'activo', 2),
                (3, 1, 4, 'inactivo', 1),
                (4, 2, 2, 'activo', 1);
        ");
    }

    public function test_valid_active_user_and_org_passes(): void
    {
        $res = SessionGuard::validateLiveSession($this->pdo, ['id' => 2, 'session_version' => 2]);
        $this->assertTrue($res['valid']);
        $this->assertNull($res['reason']);
    }

    public function test_superadmin_is_exempt_from_suspended_organization(): void
    {
        $res = SessionGuard::validateLiveSession($this->pdo, ['id' => 1, 'session_version' => 3]);
        $this->assertTrue($res['valid']);
    }

    public function test_session_version_mismatch_revokes_session(): void
    {
        $res = SessionGuard::validateLiveSession($this->pdo, ['id' => 2, 'session_version' => 1]);
        $this->assertFalse($res['valid']);
        $this->assertSame('session_version_mismatch', $res['reason']);
    }

    public function test_inactive_user_is_revoked(): void
    {
        $res = SessionGuard::validateLiveSession($this->pdo, ['id' => 3, 'session_version' => 1]);
        $this->assertFalse($res['valid']);
        $this->assertSame('user_inactive', $res['reason']);
    }

    public function test_suspended_organization_revokes_non_superadmin(): void
    {
        $res = SessionGuard::validateLiveSession($this->pdo, ['id' => 4, 'session_version' => 1]);
        $this->assertFalse($res['valid']);
        $this->assertSame('organization_inactive', $res['reason']);
    }

    public function test_missing_session_version_metadata_fails_closed(): void
    {
        $res = SessionGuard::validateLiveSession($this->pdo, ['id' => 2]);
        $this->assertFalse($res['valid']);
        $this->assertSame('missing_session_metadata', $res['reason']);
    }
}
