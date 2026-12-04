<?php

namespace App\Modules\Tenant\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use Exception;

class UserRepository extends BaseRepository {
    protected string $table = 'usuarios';
    protected bool $isTenantTable = true;

    public function findByEmail(string $email): ?array {
        $stmt = $this->db->prepare("
            SELECT 
                u.id, 
                u.organizacion_id, 
                u.sede_id, 
                u.rol_id, 
                u.nombre, 
                u.apellido, 
                u.email, 
                u.password_hash, 
                u.debe_cambiar_password,
                u.estado, 
                r.nombre AS rol_nombre, 
                o.nombre AS organizacion_nombre, 
                o.estado AS organizacion_estado,
                o.plan_id AS plan_id,
                s.nombre AS sede_nombre
            FROM usuarios u
            INNER JOIN roles r ON u.rol_id = r.id
            INNER JOIN organizaciones o ON u.organizacion_id = o.id
            LEFT JOIN sedes s ON u.sede_id = s.id
            WHERE u.email = ?
        ");
        $stmt->execute([$email]);
        $user = $stmt->fetch() ?: null;
        if ($user) {
            $user['permisos'] = $this->findPermissionsByRoleId((int)$user['rol_id']);
        }
        return $user;
    }

    /**
     * List all users for the current organization.
     */
    public function listarTodos(): array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT 
                u.id, 
                u.nombre, 
                u.apellido, 
                u.email, 
                u.usuario,
                u.estado, 
                u.created_at,
                u.rol_id,
                r.nombre AS rol_nombre,
                s.nombre AS sede_nombre
            FROM usuarios u
            INNER JOIN roles r ON u.rol_id = r.id
            LEFT JOIN sedes s ON u.sede_id = s.id
            WHERE u.organizacion_id = ? AND u.rol_id != 1
            ORDER BY u.apellido ASC, u.nombre ASC
        ");
        $stmt->execute([$tenantId]);
        return $stmt->fetchAll();
    }

    /**
     * Create a new user for the active organization.
     */
    public function crear(array $data): int {
        $tenantId = $this->enforceTenantContext();

        // 1. Verify role exists and belongs to the organization, and is NOT SuperAdmin
        if ((int)$data['rol_id'] === 1) {
            throw new Exception("No está autorizado a asignar el rol de SuperAdmin.");
        }
        $stmtCheckRole = $this->db->prepare("SELECT organizacion_id FROM roles WHERE id = ?");
        $stmtCheckRole->execute([$data['rol_id']]);
        $roleOrg = $stmtCheckRole->fetch();
        if ($roleOrg === false) {
            throw new Exception("El rol seleccionado no existe.");
        }
        if ($roleOrg['organizacion_id'] !== null && (int)$roleOrg['organizacion_id'] !== $tenantId) {
            throw new Exception("El rol seleccionado no pertenece a su organización.");
        }

        // 2. Verify email is unique (across organization / global for now as per DDL)
        $stmtCheckEmail = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE email = ?");
        $stmtCheckEmail->execute([$data['email']]);
        if ((int)$stmtCheckEmail->fetchColumn() > 0) {
            throw new Exception("Ya existe un usuario con este correo electrónico.");
        }

        // 3. Verify username (usuario) is unique
        $stmtCheckUsername = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE usuario = ?");
        $stmtCheckUsername->execute([$data['usuario']]);
        if ((int)$stmtCheckUsername->fetchColumn() > 0) {
            throw new Exception("Ya existe un usuario con este nombre de usuario.");
        }

        // 4. If sede_id is provided, verify it belongs to this organization
        if (!empty($data['sede_id'])) {
            $stmtCheckSede = $this->db->prepare("SELECT organizacion_id FROM sedes WHERE id = ?");
            $stmtCheckSede->execute([$data['sede_id']]);
            $sedeOrg = $stmtCheckSede->fetchColumn();
            if ($sedeOrg === false || (int)$sedeOrg !== $tenantId) {
                throw new Exception("La sede seleccionada no pertenece a su organización.");
            }
        }

        $passwordHash = password_hash($data['password'], PASSWORD_BCRYPT);
        $sedeId = !empty($data['sede_id']) ? (int)$data['sede_id'] : null;

        $stmt = $this->db->prepare("
            INSERT INTO usuarios (organizacion_id, sede_id, rol_id, nombre, apellido, usuario, email, password_hash, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'activo')
        ");
        $stmt->execute([
            $tenantId,
            $sedeId,
            $data['rol_id'],
            $data['nombre'],
            $data['apellido'],
            $data['usuario'],
            $data['email'],
            $passwordHash
        ]);

        return (int)$this->db->lastInsertId();
    }

    /**
     * Toggle status (activo/inactivo) of a user.
     */
    public function actualizarEstado(int $id, string $estado): bool {
        $tenantId = $this->enforceTenantContext();

        // Prevent self-deactivation
        $currentUser = \App\Shared\Infrastructure\Security\TenantContext::getCurrentUser();
        if ($currentUser && (int)$currentUser['id'] === $id) {
            throw new Exception("No podés desactivar tu propio usuario de sesión activa.");
        }

        // Verify user exists, belongs to the organization, and is NOT a SuperAdmin
        $stmtCheck = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE id = ? AND organizacion_id = ? AND rol_id != 1");
        $stmtCheck->execute([$id, $tenantId]);
        if ((int)$stmtCheck->fetchColumn() === 0) {
            throw new Exception("El usuario no existe, es administrador del sistema o no pertenece a la organización.");
        }

        if (!in_array($estado, ['activo', 'inactivo'])) {
            throw new Exception("Estado de usuario inválido.");
        }

        $stmt = $this->db->prepare("UPDATE usuarios SET estado = ? WHERE id = ? AND organizacion_id = ? AND rol_id != 1");
        return $stmt->execute([$estado, $id, $tenantId]);
    }

    /**
     * Find permissions associated with a role ID. Special case for SuperAdmin (rol_id = 1).
     */
    public function findPermissionsByRoleId(int $rolId): array {
        if ($rolId === 1) {
            $stmt = $this->db->prepare("SELECT nombre FROM permisos");
            $stmt->execute();
            return $stmt->fetchAll(\PDO::FETCH_COLUMN) ?: [];
        }
        $stmt = $this->db->prepare("
            SELECT p.nombre 
            FROM permisos p
            INNER JOIN rol_permiso rp ON p.id = rp.permiso_id
            WHERE rp.rol_id = ?
        ");
        $stmt->execute([$rolId]);
        return $stmt->fetchAll(\PDO::FETCH_COLUMN) ?: [];
    }

    /**
     * Get user details by ID for the active organization.
     */
    public function obtenerPorId(int $id): ?array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT 
                u.id, 
                u.organizacion_id, 
                u.sede_id, 
                u.rol_id, 
                u.nombre, 
                u.apellido, 
                u.usuario,
                u.email, 
                u.estado, 
                r.nombre AS rol_nombre, 
                s.nombre AS sede_nombre
            FROM usuarios u
            INNER JOIN roles r ON u.rol_id = r.id
            LEFT JOIN sedes s ON u.sede_id = s.id
            WHERE u.id = ? AND u.organizacion_id = ? AND u.rol_id != 1
        ");
        $stmt->execute([$id, $tenantId]);
        return $stmt->fetch() ?: null;
    }

    /**
     * Update user details and optionally their password.
     */
    public function actualizarUsuario(int $id, array $data): bool {
        $tenantId = $this->enforceTenantContext();

        // 1. Verify user exists, belongs to organization, and is NOT a SuperAdmin
        $stmtCheck = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE id = ? AND organizacion_id = ? AND rol_id != 1");
        $stmtCheck->execute([$id, $tenantId]);
        if ((int)$stmtCheck->fetchColumn() === 0) {
            throw new Exception("El usuario no existe, es administrador del sistema o no pertenece a la organización.");
        }

        // 2. Verify email is unique (excluding this user)
        $stmtEmail = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE email = ? AND id != ?");
        $stmtEmail->execute([$data['email'], $id]);
        if ((int)$stmtEmail->fetchColumn() > 0) {
            throw new Exception("Ya existe otro usuario con este correo electrónico.");
        }

        // 3. Verify username is unique (excluding this user)
        $stmtUser = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE usuario = ? AND id != ?");
        $stmtUser->execute([$data['usuario'], $id]);
        if ((int)$stmtUser->fetchColumn() > 0) {
            throw new Exception("Ya existe otro usuario con este nombre de usuario.");
        }

        // 4. Verify role belongs to this organization (or is global NULL), and is NOT SuperAdmin
        if ((int)$data['rol_id'] === 1) {
            throw new Exception("No está autorizado a asignar el rol de SuperAdmin.");
        }
        $stmtCheckRole = $this->db->prepare("SELECT organizacion_id FROM roles WHERE id = ?");
        $stmtCheckRole->execute([$data['rol_id']]);
        $roleOrg = $stmtCheckRole->fetch();
        if ($roleOrg === false) {
            throw new Exception("El rol seleccionado no existe.");
        }
        if ($roleOrg['organizacion_id'] !== null && (int)$roleOrg['organizacion_id'] !== $tenantId) {
            throw new Exception("El rol seleccionado no pertenece a tu organización.");
        }

        // 5. If password is provided, hash it and set debe_cambiar_password = 1
        $passwordSql = "";
        $params = [
            $data['nombre'],
            $data['apellido'],
            $data['usuario'],
            $data['email'],
            $data['rol_id'],
            !empty($data['sede_id']) ? (int)$data['sede_id'] : null
        ];

        if (!empty($data['password'])) {
            $passwordSql = ", password_hash = ?, debe_cambiar_password = 1";
            $params[] = password_hash($data['password'], PASSWORD_BCRYPT);
        }

        $params[] = $id;
        $params[] = $tenantId;

        $stmt = $this->db->prepare("
            UPDATE usuarios 
            SET nombre = ?, apellido = ?, usuario = ?, email = ?, rol_id = ?, sede_id = ? {$passwordSql}
            WHERE id = ? AND organizacion_id = ? AND rol_id != 1
        ");
        return $stmt->execute($params);
    }

    /**
     * Reset/Renew user password by Admin. Seta debe_cambiar_password = 1.
     */
    public function restablecerPassword(int $id, string $nuevaPassword): bool {
        $tenantId = $this->enforceTenantContext();
        
        $stmtCheck = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE id = ? AND organizacion_id = ? AND rol_id != 1");
        $stmtCheck->execute([$id, $tenantId]);
        if ((int)$stmtCheck->fetchColumn() === 0) {
            throw new Exception("El usuario no existe, es administrador del sistema o no pertenece a la organización.");
        }

        $hash = password_hash($nuevaPassword, PASSWORD_BCRYPT);
        $stmt = $this->db->prepare("
            UPDATE usuarios 
            SET password_hash = ?, debe_cambiar_password = 1 
            WHERE id = ? AND organizacion_id = ? AND rol_id != 1
        ");
        return $stmt->execute([$hash, $id, $tenantId]);
    }

    /**
     * Change user's own password during forced redirection. Sets debe_cambiar_password = 0.
     */
    public function cambiarPropiaPassword(int $id, string $nuevaPassword): bool {
        $hash = password_hash($nuevaPassword, PASSWORD_BCRYPT);
        $stmt = $this->db->prepare("
            UPDATE usuarios 
            SET password_hash = ?, debe_cambiar_password = 0 
            WHERE id = ?
        ");
        return $stmt->execute([$hash, $id]);
    }
}
