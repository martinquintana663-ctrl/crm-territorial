<?php

namespace App\Modules\Tenant\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use Exception;

class UserRepository extends BaseRepository {
    protected string $table = 'usuarios';
    protected bool $isTenantTable = true;

    /**
     * Resolve the acting user's live authoritative role and status from DB (never trust stale session).
     * Fails closed if actor is missing, inactive, or outside the active tenant.
     *
     * @return array{id: int, organizacion_id: int, rol_id: int, estado: string}
     */
    private function resolveFreshActor(int $tenantId): array {
        $sessionUser = TenantContext::getCurrentUser();
        $actorId = (int)($sessionUser['id'] ?? 0);
        if ($actorId <= 0) {
            throw new \DomainException('No tenés permisos para realizar esta operación.');
        }

        $stmt = $this->db->prepare("SELECT id, organizacion_id, rol_id, estado FROM usuarios WHERE id = ?");
        $stmt->execute([$actorId]);
        $actor = $stmt->fetch(\PDO::FETCH_ASSOC);

        if (!$actor || ($actor['estado'] ?? '') !== 'activo') {
            throw new \DomainException('No tenés permisos para realizar esta operación.');
        }

        $actorRolId = (int)$actor['rol_id'];
        if ($actorRolId !== 1 && (int)$actor['organizacion_id'] !== $tenantId) {
            throw new \DomainException('No tenés permisos para realizar esta operación.');
        }

        return [
            'id' => (int)$actor['id'],
            'organizacion_id' => (int)$actor['organizacion_id'],
            'rol_id' => $actorRolId,
            'estado' => (string)$actor['estado'],
        ];
    }

    /**
     * Verify the actor is authorized to assign $targetRoleId within $tenantId (SEC-HIGH-09).
     */
    private function assertCanAssignRole(int $targetRoleId, int $tenantId, array $actor): void {
        if ($targetRoleId <= 0) {
            throw new \InvalidArgumentException('El rol seleccionado es inválido.');
        }

        if ($targetRoleId === 1) {
            throw new \DomainException('No está autorizado a asignar el rol de SuperAdmin.');
        }

        $actorIsAdminOrSuper = in_array($actor['rol_id'], [1, 2], true);

        if ($targetRoleId === 2 && !$actorIsAdminOrSuper) {
            throw new \DomainException('Solo un Administrador puede asignar el rol de Administrador.');
        }

        $stmtCheckRole = $this->db->prepare("SELECT organizacion_id FROM roles WHERE id = ?");
        $stmtCheckRole->execute([$targetRoleId]);
        $roleOrg = $stmtCheckRole->fetch(\PDO::FETCH_ASSOC);
        if ($roleOrg === false) {
            throw new \InvalidArgumentException('El rol seleccionado no existe.');
        }
        if ($roleOrg['organizacion_id'] !== null && (int)$roleOrg['organizacion_id'] !== $tenantId) {
            throw new \DomainException('El rol seleccionado no pertenece a su organización.');
        }

        if (!$actorIsAdminOrSuper) {
            $actorPerms = $this->findPermissionsByRoleId($actor['rol_id']);
            $targetPerms = $this->findPermissionsByRoleId($targetRoleId);
            if (!empty(array_diff($targetPerms, $actorPerms))) {
                throw new \DomainException('No podés asignar un rol con permisos superiores a los tuyos.');
            }
        }
    }

    /**
     * Verify the actor is authorized to manage (edit/deactivate/reset password) the target user (SEC-HIGH-09).
     */
    private function assertCanManageTargetUser(array $targetUser, array $actor): void {
        $targetRolId = (int)$targetUser['rol_id'];

        if ($targetRolId === 1) {
            throw new \DomainException('No podés modificar un usuario SuperAdmin.');
        }

        $actorIsAdminOrSuper = in_array($actor['rol_id'], [1, 2], true);

        if ($targetRolId === 2 && !$actorIsAdminOrSuper) {
            throw new \DomainException('Solo un Administrador puede gestionar cuentas de Administrador.');
        }

        if (!$actorIsAdminOrSuper) {
            $actorPerms = $this->findPermissionsByRoleId($actor['rol_id']);
            $targetPerms = $this->findPermissionsByRoleId($targetRolId);
            if (!empty(array_diff($targetPerms, $actorPerms))) {
                throw new \DomainException('No podés gestionar usuarios con permisos superiores a los tuyos.');
            }
        }
    }

    /**
     * Fetch a non-SuperAdmin target user belonging to $tenantId.
     *
     * @return array{id: int, rol_id: int}
     */
    private function requireManagedTargetUser(int $id, int $tenantId): array {
        $stmt = $this->db->prepare("SELECT id, rol_id FROM usuarios WHERE id = ? AND organizacion_id = ? AND rol_id != 1");
        $stmt->execute([$id, $tenantId]);
        $target = $stmt->fetch(\PDO::FETCH_ASSOC);
        if (!$target) {
            throw new \DomainException('El usuario no existe, es administrador del sistema o no pertenece a la organización.');
        }
        return ['id' => (int)$target['id'], 'rol_id' => (int)$target['rol_id']];
    }

    /**
     * Verify optional sede_id belongs to $tenantId.
     */
    private function resolveValidatedSedeId(array $data, int $tenantId): ?int {
        if (empty($data['sede_id'])) {
            return null;
        }
        $sedeId = (int)$data['sede_id'];
        if ($sedeId <= 0) {
            throw new \InvalidArgumentException('La sede seleccionada es inválida.');
        }
        $stmtCheckSede = $this->db->prepare("SELECT organizacion_id FROM sedes WHERE id = ?");
        $stmtCheckSede->execute([$sedeId]);
        $sedeOrg = $stmtCheckSede->fetchColumn();
        if ($sedeOrg === false || (int)$sedeOrg !== $tenantId) {
            throw new \DomainException('La sede seleccionada no pertenece a su organización.');
        }
        return $sedeId;
    }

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
                u.session_version,
                r.nombre AS rol_nombre, 
                o.nombre AS organizacion_nombre, 
                o.estado AS organizacion_estado,
                o.plan_id AS plan_id,
                s.nombre AS sede_nombre
            FROM usuarios u
            INNER JOIN roles r ON u.rol_id = r.id
            LEFT JOIN organizaciones o ON u.organizacion_id = o.id
            LEFT JOIN sedes s ON u.sede_id = s.id AND s.organizacion_id = u.organizacion_id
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
            LEFT JOIN sedes s ON u.sede_id = s.id AND s.organizacion_id = u.organizacion_id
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
        $actor = $this->resolveFreshActor($tenantId);

        // 1. Verify role exists, belongs to org, and actor has privilege to assign it
        $targetRoleId = (int)($data['rol_id'] ?? 0);
        $this->assertCanAssignRole($targetRoleId, $tenantId, $actor);

        // 2. Verify email is unique
        $stmtCheckEmail = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE email = ?");
        $stmtCheckEmail->execute([$data['email']]);
        if ((int)$stmtCheckEmail->fetchColumn() > 0) {
            throw new \InvalidArgumentException("Ya existe un usuario con este correo electrónico.");
        }

        // 3. Verify username (usuario) is unique
        $stmtCheckUsername = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE usuario = ?");
        $stmtCheckUsername->execute([$data['usuario']]);
        if ((int)$stmtCheckUsername->fetchColumn() > 0) {
            throw new \InvalidArgumentException("Ya existe un usuario con este nombre de usuario.");
        }

        // 4. If sede_id is provided, verify it belongs to this organization
        $sedeId = $this->resolveValidatedSedeId($data, $tenantId);

        $passwordHash = password_hash($data['password'], PASSWORD_BCRYPT);

        $stmt = $this->db->prepare("
            INSERT INTO usuarios (organizacion_id, sede_id, rol_id, nombre, apellido, usuario, email, password_hash, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'activo')
        ");
        $stmt->execute([
            $tenantId,
            $sedeId,
            $targetRoleId,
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
        $actor = $this->resolveFreshActor($tenantId);

        // Prevent self-deactivation
        if ($actor['id'] === $id) {
            throw new \DomainException("No podés desactivar tu propio usuario de sesión activa.");
        }

        $target = $this->requireManagedTargetUser($id, $tenantId);
        $this->assertCanManageTargetUser($target, $actor);

        if (!in_array($estado, ['activo', 'inactivo'], true)) {
            throw new \InvalidArgumentException("Estado de usuario inválido.");
        }

        $stmt = $this->db->prepare("UPDATE usuarios SET estado = ?, session_version = session_version + 1 WHERE id = ? AND organizacion_id = ? AND rol_id = ? AND rol_id != 1");
        $stmt->execute([$estado, $id, $tenantId, $target['rol_id']]);
        return $stmt->rowCount() > 0;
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
            LEFT JOIN sedes s ON u.sede_id = s.id AND s.organizacion_id = u.organizacion_id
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
        $actor = $this->resolveFreshActor($tenantId);

        // 1. Verify target user exists, belongs to org, and actor can manage them
        $target = $this->requireManagedTargetUser($id, $tenantId);
        $this->assertCanManageTargetUser($target, $actor);

        $newRoleId = (int)($data['rol_id'] ?? 0);

        // 2. Prohibit self-role change (prevents self-promotion)
        if ($actor['id'] === $id && $newRoleId !== $target['rol_id']) {
            throw new \DomainException('No podés cambiar tu propio rol.');
        }

        // 3. Verify actor can assign the target role
        $this->assertCanAssignRole($newRoleId, $tenantId, $actor);

        // 4. Verify email is unique (excluding this user)
        $stmtEmail = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE email = ? AND id != ?");
        $stmtEmail->execute([$data['email'], $id]);
        if ((int)$stmtEmail->fetchColumn() > 0) {
            throw new \InvalidArgumentException("Ya existe otro usuario con este correo electrónico.");
        }

        // 5. Verify username is unique (excluding this user)
        $stmtUser = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE usuario = ? AND id != ?");
        $stmtUser->execute([$data['usuario'], $id]);
        if ((int)$stmtUser->fetchColumn() > 0) {
            throw new \InvalidArgumentException("Ya existe otro usuario con este nombre de usuario.");
        }

        // 6. Verify optional sede_id belongs to this organization
        $sedeId = $this->resolveValidatedSedeId($data, $tenantId);

        // 7. Build UPDATE with TOCTOU guard on verified target rol_id
        $passwordSql = "";
        $params = [
            $data['nombre'],
            $data['apellido'],
            $data['usuario'],
            $data['email'],
            $newRoleId,
            $sedeId
        ];

        $shouldBumpSession = ($newRoleId !== $target['rol_id']) || !empty($data['password']);
        if (!empty($data['password'])) {
            $passwordSql = ", password_hash = ?, debe_cambiar_password = 1";
            $params[] = password_hash($data['password'], PASSWORD_BCRYPT);
        }
        $sessionVersionSql = $shouldBumpSession ? ", session_version = session_version + 1" : "";

        $params[] = $id;
        $params[] = $tenantId;
        $params[] = $target['rol_id'];

        $stmt = $this->db->prepare("
            UPDATE usuarios 
            SET nombre = ?, apellido = ?, usuario = ?, email = ?, rol_id = ?, sede_id = ? {$passwordSql} {$sessionVersionSql}
            WHERE id = ? AND organizacion_id = ? AND rol_id = ? AND rol_id != 1
        ");
        return $stmt->execute($params);
    }

    /**
     * Reset/Renew user password by Admin. Sets debe_cambiar_password = 1.
     */
    public function restablecerPassword(int $id, string $nuevaPassword): bool {
        $tenantId = $this->enforceTenantContext();
        $actor = $this->resolveFreshActor($tenantId);

        $target = $this->requireManagedTargetUser($id, $tenantId);
        $this->assertCanManageTargetUser($target, $actor);

        $hash = password_hash($nuevaPassword, PASSWORD_BCRYPT);
        $stmt = $this->db->prepare("
            UPDATE usuarios 
            SET password_hash = ?, debe_cambiar_password = 1, session_version = session_version + 1
            WHERE id = ? AND organizacion_id = ? AND rol_id = ? AND rol_id != 1
        ");
        $stmt->execute([$hash, $id, $tenantId, $target['rol_id']]);
        return $stmt->rowCount() > 0;
    }

    /**
     * Fetch password hash for an active user by ID (works for tenant users and SuperAdmin).
     */
    public function findActivePasswordHashById(int $id): ?string {
        $stmt = $this->db->prepare("SELECT password_hash FROM usuarios WHERE id = ? AND estado = 'activo'");
        $stmt->execute([$id]);
        $hash = $stmt->fetchColumn();
        return is_string($hash) && $hash !== '' ? $hash : null;
    }

    /**
     * Change user's own password. Increments session_version to revoke all other sessions
     * and returns the new session_version (or null on failure).
     */
    public function cambiarPropiaPassword(int $id, string $nuevaPassword): ?int {
        $hash = password_hash($nuevaPassword, PASSWORD_BCRYPT);
        $stmt = $this->db->prepare("
            UPDATE usuarios 
            SET password_hash = ?, debe_cambiar_password = 0, session_version = session_version + 1
            WHERE id = ? AND estado = 'activo'
        ");
        $stmt->execute([$hash, $id]);
        if ($stmt->rowCount() <= 0) {
            return null;
        }
        $stmtVer = $this->db->prepare("SELECT session_version FROM usuarios WHERE id = ? LIMIT 1");
        $stmtVer->execute([$id]);
        $ver = $stmtVer->fetchColumn();
        return $ver !== false ? (int)$ver : null;
    }
}
