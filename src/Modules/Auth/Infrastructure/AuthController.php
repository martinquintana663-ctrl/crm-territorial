<?php

namespace App\Modules\Auth\Infrastructure;

use App\Modules\Tenant\Infrastructure\UserRepository;
use App\Shared\Infrastructure\Config\Config;
use App\Shared\Infrastructure\Database\PDOConnection;
use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Security\CsrfGuard;
use App\Shared\Infrastructure\Security\ModuleCatalog;
use App\Shared\Infrastructure\Security\ProxyTrust;
use App\Shared\Infrastructure\Security\RateLimiter;
use App\Shared\Infrastructure\Security\SessionGuard;

class AuthController {
    private UserRepository $userRepository;

    public function __construct() {
        $this->userRepository = new UserRepository();
    }

    /**
     * Authenticate user, start session, and log the action.
     */
    public function login(): void {
        $email = trim((string)($_POST['email'] ?? ''));
        $password = (string)($_POST['password'] ?? '');

        if (empty($email) || empty($password)) {
            $this->sendJson(['success' => false, 'error' => 'Email y contraseña son obligatorios.'], 400);
            return;
        }

        $clientIp = ProxyTrust::resolveClientIp(
            $_SERVER,
            ProxyTrust::parseTrustedProxies((string) Config::get('TRUSTED_PROXIES', ''))
        );
        $normalizedEmail = mb_strtolower($email, 'UTF-8');

        $rateLimiter = new RateLimiter();
        $ipEmailLimit = $rateLimiter->hit('login_ip_email', $clientIp . '|' . $normalizedEmail, 10, 300);
        if (!$ipEmailLimit['allowed']) {
            header('Retry-After: ' . $ipEmailLimit['retryAfter']);
            $this->sendJson(['success' => false, 'error' => 'Demasiados intentos de inicio de sesión. Intentá nuevamente más tarde.'], 429);
            return;
        }

        $ipLimit = $rateLimiter->hit('login_ip', $clientIp, 40, 300);
        if (!$ipLimit['allowed']) {
            header('Retry-After: ' . $ipLimit['retryAfter']);
            $this->sendJson(['success' => false, 'error' => 'Demasiados intentos de inicio de sesión. Intentá nuevamente más tarde.'], 429);
            return;
        }

        $user = $this->userRepository->findByEmail($email);

        if (!$user) {
            AuditLogger::log('login', "Intento fallido de login: usuario inexistente ($email)");
            $this->sendJson(['success' => false, 'error' => 'Credenciales inválidas.'], 401);
            return;
        }

        if ($user['estado'] !== 'activo') {
            AuditLogger::log('login', "Intento fallido de login: usuario inactivo ($email)");
            $this->sendJson(['success' => false, 'error' => 'Tu usuario se encuentra inactivo.'], 403);
            return;
        }

        if ((int)$user['rol_id'] !== 1 && $user['organizacion_estado'] !== 'activo') {
            AuditLogger::log('login', "Intento fallido de login: organización inactiva ($email)");
            $this->sendJson(['success' => false, 'error' => 'La organización asociada está suspendida.'], 403);
            return;
        }

        if (!password_verify($password, $user['password_hash'])) {
            AuditLogger::log('login', "Intento fallido de login: contraseña incorrecta ($email)");
            $this->sendJson(['success' => false, 'error' => 'Credenciales inválidas.'], 401);
            return;
        }

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
        $csrfToken = CsrfGuard::rotateToken($_SESSION);

        $modulosHabilitados = (int)$user['rol_id'] === 1
            ? ModuleCatalog::ALL_MODULES
            : ModuleCatalog::fetchLiveModules(PDOConnection::getConnection(), (int)$user['organizacion_id']);

        // Session Setup
        $_SESSION['user'] = [
            'id' => $user['id'],
            'organizacion_id' => $user['organizacion_id'],
            'rol_id' => $user['rol_id'],
            'sede_id' => $user['sede_id'] !== null ? (int)$user['sede_id'] : null,
            'nombre' => $user['nombre'],
            'apellido' => $user['apellido'],
            'email' => $user['email'],
            'rol_nombre' => $user['rol_nombre'],
            'organizacion_nombre' => $user['organizacion_nombre'],
            'sede_nombre' => $user['sede_nombre'],
            'debe_cambiar_password' => (int)$user['debe_cambiar_password'],
            'plan_id' => (int)($user['plan_id'] ?? 1),
            'modulos_habilitados' => $modulosHabilitados,
            'permisos' => $user['permisos'],
            'session_version' => (int)($user['session_version'] ?? 1),
        ];

        // Load into request-scoped TenantContext
        TenantContext::setCurrentUser($_SESSION['user']);

        AuditLogger::log('login', "Inicio de sesión exitoso");

        $this->sendJson([
            'success' => true,
            'csrf_token' => $csrfToken,
            'user' => [
                'id' => $user['id'],
                'nombre' => $user['nombre'],
                'apellido' => $user['apellido'],
                'email' => $user['email'],
                'rol' => $user['rol_nombre'],
                'rol_id' => (int)$user['rol_id'],
                'sede_id' => $user['sede_id'] !== null ? (int)$user['sede_id'] : null,
                'organizacion' => $user['organizacion_nombre'],
                'sede' => $user['sede_nombre'],
                'debe_cambiar_password' => (int)$user['debe_cambiar_password'],
                'plan_id' => (int)($user['plan_id'] ?? 1),
                'modulos_habilitados' => $modulosHabilitados,
                'permisos' => $user['permisos']
            ]
        ]);
    }

    /**
     * Clear active session, log, and respond.
     */
    public function logout(): void {
        if (TenantContext::getCurrentUser() !== null) {
            AuditLogger::log('login', "Cierre de sesión voluntario");
        }

        SessionGuard::destroySession();

        $this->sendJson(['success' => true]);
    }

    /**
     * Get currently logged-in user profile.
     */
    public function me(): void {
        $currentUser = TenantContext::getCurrentUser();

        if (!$currentUser) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado.'], 401);
            return;
        }

        $csrfToken = CsrfGuard::getOrCreateToken($_SESSION);
        $liveModules = (int)$currentUser['rol_id'] === 1
            ? ModuleCatalog::ALL_MODULES
            : ModuleCatalog::fetchLiveModules(PDOConnection::getConnection(), (int)($currentUser['organizacion_id'] ?? 0));

        if (isset($_SESSION['user'])) {
            $_SESSION['user']['modulos_habilitados'] = $liveModules;
        }

        $this->sendJson([
            'success' => true,
            'csrf_token' => $csrfToken,
            'user' => [
                'id' => $currentUser['id'],
                'nombre' => $currentUser['nombre'],
                'apellido' => $currentUser['apellido'],
                'email' => $currentUser['email'],
                'rol' => $currentUser['rol_nombre'],
                'rol_id' => (int)$currentUser['rol_id'],
                'sede_id' => $currentUser['sede_id'] !== null ? (int)$currentUser['sede_id'] : null,
                'organizacion' => $currentUser['organizacion_nombre'],
                'sede' => $currentUser['sede_nombre'],
                'debe_cambiar_password' => (int)$currentUser['debe_cambiar_password'],
                'plan_id' => (int)($currentUser['plan_id'] ?? 1),
                'modulos_habilitados' => $liveModules,
                'permisos' => $currentUser['permisos']
            ]
        ]);
    }

    /**
     * Change logged-in user password.
     */
    public function changePassword(): void {
        $currentUser = TenantContext::getCurrentUser();
        if (!$currentUser) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado.'], 401);
            return;
        }

        $currentPassword = (string)($_POST['current_password'] ?? '');
        $password = (string)($_POST['password'] ?? '');

        if ($currentPassword === '') {
            $this->sendJson(['success' => false, 'error' => 'Debés ingresar tu contraseña actual.'], 400);
            return;
        }

        if (mb_strlen($password, 'UTF-8') < 10) {
            $this->sendJson(['success' => false, 'error' => 'La nueva contraseña debe tener al menos 10 caracteres.'], 400);
            return;
        }

        try {
            $storedHash = $this->userRepository->findActivePasswordHashById((int)$currentUser['id']);
            if ($storedHash === null || !password_verify($currentPassword, $storedHash)) {
                AuditLogger::log('modificacion', "Intento fallido de cambio de contraseña: contraseña actual incorrecta o usuario inactivo");
                $this->sendJson(['success' => false, 'error' => 'La contraseña actual es incorrecta.'], 403);
                return;
            }

            if (password_verify($password, $storedHash)) {
                $this->sendJson(['success' => false, 'error' => 'La nueva contraseña debe ser diferente a la actual.'], 400);
                return;
            }

            $newSessionVersion = $this->userRepository->cambiarPropiaPassword((int)$currentUser['id'], $password);
            if ($newSessionVersion !== null) {
                // Update session state, rotate session ID and CSRF token (revokes other devices)
                $_SESSION['user']['debe_cambiar_password'] = 0;
                $_SESSION['user']['session_version'] = $newSessionVersion;
                if (session_status() === PHP_SESSION_ACTIVE) {
                    session_regenerate_id(true);
                }
                $csrfToken = CsrfGuard::rotateToken($_SESSION);
                TenantContext::setCurrentUser($_SESSION['user']);

                AuditLogger::log('modificacion', "Contraseña cambiada por el propio usuario");
                $this->sendJson([
                    'success' => true,
                    'csrf_token' => $csrfToken,
                    'message' => 'Contraseña cambiada con éxito.'
                ]);
            } else {
                $this->sendJson(['success' => false, 'error' => 'No se pudo cambiar la contraseña.'], 500);
            }
        } catch (\Throwable $e) {
            error_log('[AuthController] ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
            $errorMsg = Config::isDebug() ? $e->getMessage() : 'Ocurrió un error interno del servidor.';
            $this->sendJson(['success' => false, 'error' => $errorMsg], 500);
        }
    }

    /**
     * Send structured JSON response.
     */
    private function sendJson(array $data, int $statusCode = 200): void {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }
}
