<?php

declare(strict_types=1);

namespace App\Shared\Infrastructure\Security;

/**
 * Live session validation and revocation guard (SEC-MED-02).
 *
 * Checks live user status, organization status (exempting SuperAdmin rol_id = 1),
 * and session_version on every authenticated request via a single PK-indexed lookup.
 */
class SessionGuard
{
    /**
     * Routes where a revoked/stale session should be silently destroyed
     * rather than aborting the request with 401 (allows re-login, logout, public surveys).
     *
     * @var list<string>
     */
    public const SILENT_CLEANUP_ACTIONS = [
        'App\Modules\Auth\Infrastructure\AuthController::login',
        'App\Modules\Auth\Infrastructure\AuthController::logout',
        'App\Modules\Encuestas\Infrastructure\EncuestaController::obtenerPublico',
        'App\Modules\Encuestas\Infrastructure\EncuestaController::responderPublico',
    ];

    public static function isSilentCleanupAction(string $actionKey): bool
    {
        return in_array($actionKey, self::SILENT_CLEANUP_ACTIONS, true);
    }

    /**
     * Validate a session user payload against live DB state.
     *
     * @param \PDO $db
     * @param array<string, mixed> $sessionUser
     * @return array{valid: bool, reason: ?string}
     */
    public static function validateLiveSession(\PDO $db, array $sessionUser): array
    {
        $userId = (int) ($sessionUser['id'] ?? 0);
        $sessionVersion = isset($sessionUser['session_version']) ? (int) $sessionUser['session_version'] : 0;

        if ($userId <= 0 || $sessionVersion <= 0) {
            return ['valid' => false, 'reason' => 'missing_session_metadata'];
        }

        $stmt = $db->prepare("
            SELECT
                u.estado AS usuario_estado,
                u.rol_id AS usuario_rol_id,
                u.session_version AS usuario_session_version,
                o.estado AS organizacion_estado
            FROM usuarios u
            LEFT JOIN organizaciones o ON o.id = u.organizacion_id
            WHERE u.id = ?
            LIMIT 1
        ");
        $stmt->execute([$userId]);
        $row = $stmt->fetch(\PDO::FETCH_ASSOC);

        if (!is_array($row)) {
            return ['valid' => false, 'reason' => 'user_not_found'];
        }

        if (($row['usuario_estado'] ?? '') !== 'activo') {
            return ['valid' => false, 'reason' => 'user_inactive'];
        }

        $isSuperAdmin = (int) ($row['usuario_rol_id'] ?? 0) === 1;
        if (!$isSuperAdmin && ($row['organizacion_estado'] ?? '') !== 'activo') {
            return ['valid' => false, 'reason' => 'organization_inactive'];
        }

        if ((int) ($row['usuario_session_version'] ?? 0) !== $sessionVersion) {
            return ['valid' => false, 'reason' => 'session_version_mismatch'];
        }

        return ['valid' => true, 'reason' => null];
    }

    /**
     * Destroy active PHP session, expire session cookie (preserving SameSite), and clear TenantContext.
     */
    public static function destroySession(): void
    {
        $_SESSION = [];

        if (ini_get('session.use_cookies') && !headers_sent()) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'] ?? '/',
                'domain' => $params['domain'] ?? '',
                'secure' => (bool) ($params['secure'] ?? false),
                'httponly' => (bool) ($params['httponly'] ?? true),
                'samesite' => !empty($params['samesite']) ? $params['samesite'] : 'Lax',
            ]);
        }

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }

        TenantContext::setCurrentUser(null);
    }
}
