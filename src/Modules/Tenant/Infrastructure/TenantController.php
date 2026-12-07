<?php

namespace App\Modules\Tenant\Infrastructure;

use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Security\ErrorResponder;
use Exception;

class TenantController {
    private UserRepository $userRepository;
    private RolesRepository $rolesRepository;

    public function __construct() {
        $this->userRepository = new UserRepository();
        $this->rolesRepository = new RolesRepository();
    }

    /**
     * Enforce authentication, return current user.
     */
    private function enforceAuth(): array {
        $user = TenantContext::getCurrentUser();
        if (!$user) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado.'], 401);
            exit;
        }
        return $user;
    }

    /**
     * List all users of the organization.
     */
    public function listarUsuarios(): void {
        $this->enforceAuth();

        try {
            $users = $this->userRepository->listarTodos();
            $this->sendJson(['success' => true, 'data' => $users]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Create a new user in the organization.
     */
    public function crearUsuario(): void {
        $this->enforceAuth();

        $nombre = trim($_POST['nombre'] ?? '');
        $apellido = trim($_POST['apellido'] ?? '');
        $email = trim($_POST['email'] ?? '');
        $usuario = trim($_POST['usuario'] ?? '');
        $password = $_POST['password'] ?? '';
        $rolId = (int)($_POST['rol_id'] ?? 0);
        $sedeId = isset($_POST['sede_id']) && $_POST['sede_id'] !== '' ? (int)$_POST['sede_id'] : null;

        if (empty($nombre) || empty($apellido) || empty($email) || empty($password) || $rolId <= 0) {
            $this->sendJson(['success' => false, 'error' => 'Nombre, Apellido, Email, Contraseña y Rol son obligatorios.'], 400);
            return;
        }

        if (empty($usuario)) {
            // Auto-generate username from email handle if empty
            $parts = explode('@', $email);
            $usuario = $parts[0];
        }

        try {
            $userId = $this->userRepository->crear([
                'nombre' => $nombre,
                'apellido' => $apellido,
                'email' => $email,
                'usuario' => $usuario,
                'password' => $password,
                'rol_id' => $rolId,
                'sede_id' => $sedeId
            ]);

            AuditLogger::log('alta', "Creado usuario de organización ID $userId: $nombre $apellido ($email)");

            $this->sendJson([
                'success' => true,
                'message' => 'Usuario registrado exitosamente.',
                'data' => [
                    'id' => $userId,
                    'nombre' => $nombre,
                    'apellido' => $apellido,
                    'email' => $email,
                    'usuario' => $usuario
                ]
            ], 201);
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 403);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Toggle status (activo/inactivo) of a user.
     */
    public function toggleEstadoUsuario(int $id): void {
        $this->enforceAuth();

        $estado = trim($_POST['estado'] ?? '');

        if (empty($estado) || !in_array($estado, ['activo', 'inactivo'])) {
            $this->sendJson(['success' => false, 'error' => 'El estado es inválido u obligatorio.'], 400);
            return;
        }

        try {
            $success = $this->userRepository->actualizarEstado($id, $estado);
            if ($success) {
                AuditLogger::log('modificacion', "Modificado estado de usuario ID $id a $estado");
                $this->sendJson([
                    'success' => true,
                    'message' => 'Estado de usuario actualizado correctamente.'
                ]);
            } else {
                $this->sendJson(['success' => false, 'error' => 'No se pudo actualizar el estado del usuario.'], 500);
            }
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 403);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Get details of a single user.
     */
    public function obtenerUsuario(int $id): void {
        $this->enforceAuth();

        try {
            $user = $this->userRepository->obtenerPorId($id);
            if (!$user) {
                $this->sendJson(['success' => false, 'error' => 'Usuario no encontrado.'], 404);
                return;
            }
            $this->sendJson(['success' => true, 'data' => $user]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Update user details (name, email, role, etc.).
     */
    public function actualizarUsuario(int $id): void {
        $this->enforceAuth();

        $nombre = trim($_POST['nombre'] ?? '');
        $apellido = trim($_POST['apellido'] ?? '');
        $email = trim($_POST['email'] ?? '');
        $usuario = trim($_POST['usuario'] ?? '');
        $password = $_POST['password'] ?? '';
        $rolId = (int)($_POST['rol_id'] ?? 0);
        $sedeId = isset($_POST['sede_id']) && $_POST['sede_id'] !== '' ? (int)$_POST['sede_id'] : null;

        if (empty($nombre) || empty($apellido) || empty($email) || empty($usuario) || $rolId <= 0) {
            $this->sendJson(['success' => false, 'error' => 'Nombre, Apellido, Email, Usuario y Rol son obligatorios.'], 400);
            return;
        }

        try {
            $success = $this->userRepository->actualizarUsuario($id, [
                'nombre' => $nombre,
                'apellido' => $apellido,
                'email' => $email,
                'usuario' => $usuario,
                'password' => $password,
                'rol_id' => $rolId,
                'sede_id' => $sedeId
            ]);

            if ($success) {
                AuditLogger::log('modificacion', "Actualizado usuario ID $id: $nombre $apellido ($email)");
                $this->sendJson(['success' => true, 'message' => 'Usuario actualizado con éxito.']);
            } else {
                $this->sendJson(['success' => false, 'error' => 'No se pudo actualizar el usuario.'], 500);
            }
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 403);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Reset user password by administrator.
     */
    public function resetPassword(int $id): void {
        $this->enforceAuth();

        $password = $_POST['password'] ?? '';

        if (empty($password) || strlen($password) < 6) {
            $this->sendJson(['success' => false, 'error' => 'La contraseña debe tener al menos 6 caracteres.'], 400);
            return;
        }

        try {
            $success = $this->userRepository->restablecerPassword($id, $password);
            if ($success) {
                AuditLogger::log('modificacion', "Contraseña restablecida para usuario ID $id");
                $this->sendJson(['success' => true, 'message' => 'Contraseña restablecida con éxito.']);
            } else {
                $this->sendJson(['success' => false, 'error' => 'No se pudo restablecer la contraseña.'], 500);
            }
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 403);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * List all available roles for the organization.
     */
    public function listarRoles(): void {
        $currentUser = $this->enforceAuth();
        $tenantId = (int)$currentUser['organizacion_id'];

        try {
            $roles = $this->rolesRepository->listarRoles($tenantId);
            $this->sendJson(['success' => true, 'data' => $roles]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * List all system permissions.
     */
    public function listarPermisos(): void {
        $this->enforceAuth();

        try {
            $permissions = $this->rolesRepository->listarPermisos();
            $this->sendJson(['success' => true, 'data' => $permissions]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * List all sedes of the active organization.
     */
    public function listarSedes(): void {
        $currentUser = $this->enforceAuth();
        $tenantId = (int)$currentUser['organizacion_id'];

        try {
            $db = \App\Shared\Infrastructure\Database\PDOConnection::getConnection();
            $stmt = $db->prepare("SELECT id, nombre, direccion, telefono FROM sedes WHERE organizacion_id = ? ORDER BY nombre ASC");
            $stmt->execute([$tenantId]);
            $sedes = $stmt->fetchAll() ?: [];
            $this->sendJson(['success' => true, 'data' => $sedes]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Get a specific role with its permissions map.
     */
    public function obtenerRol(int $id): void {
        $currentUser = $this->enforceAuth();
        $tenantId = (int)$currentUser['organizacion_id'];

        try {
            $role = $this->rolesRepository->obtenerRolConPermisos($id, $tenantId);
            if (!$role) {
                $this->sendJson(['success' => false, 'error' => 'Rol no encontrado.'], 404);
                return;
            }
            $this->sendJson(['success' => true, 'data' => $role]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Create a new custom role.
     */
    public function crearRol(): void {
        $currentUser = $this->enforceAuth();
        $tenantId = (int)$currentUser['organizacion_id'];

        $nombre = trim($_POST['nombre'] ?? '');
        $descripcion = trim($_POST['descripcion'] ?? '');
        $permisosIds = $_POST['permisos'] ?? []; // Array of permission IDs

        if (empty($nombre)) {
            $this->sendJson(['success' => false, 'error' => 'El nombre del rol es obligatorio.'], 400);
            return;
        }

        try {
            $roleId = $this->rolesRepository->crearRol($nombre, $descripcion, $permisosIds, $tenantId);
            AuditLogger::log('alta', "Creado nuevo rol personalizado ID $roleId: $nombre");
            
            $this->sendJson([
                'success' => true, 
                'message' => 'Rol creado con éxito.',
                'data' => ['id' => $roleId, 'nombre' => $nombre]
            ], 201);
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 403);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Update a custom role.
     */
    public function actualizarRol(int $id): void {
        $currentUser = $this->enforceAuth();
        $tenantId = (int)$currentUser['organizacion_id'];

        $nombre = trim($_POST['nombre'] ?? '');
        $descripcion = trim($_POST['descripcion'] ?? '');
        $permisosIds = $_POST['permisos'] ?? [];

        if (empty($nombre)) {
            $this->sendJson(['success' => false, 'error' => 'El nombre del rol es obligatorio.'], 400);
            return;
        }

        try {
            $this->rolesRepository->actualizarRol($id, $nombre, $descripcion, $permisosIds, $tenantId);
            AuditLogger::log('modificacion', "Actualizado rol personalizado ID $id: $nombre");
            
            $this->sendJson(['success' => true, 'message' => 'Rol actualizado con éxito.']);
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 403);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Delete a custom role.
     */
    public function eliminarRol(int $id): void {
        $currentUser = $this->enforceAuth();
        $tenantId = (int)$currentUser['organizacion_id'];

        try {
            $this->rolesRepository->eliminarRol($id, $tenantId);
            AuditLogger::log('eliminacion', "Eliminado rol personalizado ID $id");
            
            $this->sendJson(['success' => true, 'message' => 'Rol eliminado con éxito.']);
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 403);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
        }
    }

    /**
     * Count how many users in the organization have the given role.
     * Used by the smart role-cloning flow in the frontend.
     */
    public function contarMiembrosRol(int $id): void {
        $currentUser = $this->enforceAuth();
        $tenantId = (int)$currentUser['organizacion_id'];

        try {
            $db = \App\Shared\Infrastructure\Database\PDOConnection::getConnection();
            $stmt = $db->prepare("
                SELECT COUNT(*) AS total FROM usuarios 
                WHERE rol_id = ? AND organizacion_id = ? AND estado = 'activo'
            ");
            $stmt->execute([$id, $tenantId]);
            $row = $stmt->fetch();
            $this->sendJson(['success' => true, 'data' => ['count' => (int)($row['total'] ?? 0)]]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TenantController'), 500);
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
