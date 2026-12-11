<?php

namespace App\Modules\Tenant\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use Exception;

class RolesRepository extends BaseRepository {
    protected string $table = 'roles';
    protected bool $isTenantTable = false; // Custom handling for NULL tenant (global roles)

    /**
     * List all roles available for this organization:
     * - Global system roles (organizacion_id IS NULL)
     * - Custom roles (organizacion_id = tenantId)
     */
    public function listarRoles(int $tenantId): array {
        $stmt = $this->db->prepare("
            SELECT id, nombre, descripcion, organizacion_id 
            FROM roles 
            WHERE (organizacion_id = ? OR (organizacion_id IS NULL AND id != 1))
            ORDER BY organizacion_id ASC, nombre ASC
        ");
        $stmt->execute([$tenantId]);
        return $stmt->fetchAll();
    }

    /**
     * List all system permissions.
     */
    public function listarPermisos(): array {
        $stmt = $this->db->prepare("SELECT id, nombre, descripcion, categoria FROM permisos ORDER BY categoria, nombre");
        $stmt->execute();
        return $stmt->fetchAll();
    }

    /**
     * Get a role with its associated permission IDs.
     */
    public function obtenerRolConPermisos(int $id, int $tenantId): ?array {
        $stmt = $this->db->prepare("
            SELECT id, nombre, descripcion, organizacion_id 
            FROM roles 
            WHERE id = ? AND (organizacion_id = ? OR (organizacion_id IS NULL AND id != 1))
        ");
        $stmt->execute([$id, $tenantId]);
        $role = $stmt->fetch();

        if (!$role) {
            return null;
        }

        $stmtPerms = $this->db->prepare("SELECT permiso_id FROM rol_permiso WHERE rol_id = ?");
        $stmtPerms->execute([$id]);
        $role['permisos'] = $stmtPerms->fetchAll(\PDO::FETCH_COLUMN) ?: [];

        return $role;
    }

    /**
     * Create a new custom role for the active organization.
     */
    public function crearRol(string $nombre, string $descripcion, array $permisoIds, int $tenantId): int {
        try {
            $this->db->beginTransaction();

            // Verify unique name within organization / global
            $stmtCheck = $this->db->prepare("
                SELECT COUNT(*) FROM roles 
                WHERE nombre = ? AND (organizacion_id = ? OR organizacion_id IS NULL)
            ");
            $stmtCheck->execute([$nombre, $tenantId]);
            if ((int)$stmtCheck->fetchColumn() > 0) {
                throw new \InvalidArgumentException("Ya existe un rol con el nombre '$nombre' en su organización.");
            }

            // Insert role
            $stmt = $this->db->prepare("
                INSERT INTO roles (nombre, descripcion, organizacion_id) 
                VALUES (?, ?, ?)
            ");
            $stmt->execute([$nombre, $descripcion, $tenantId]);
            $roleId = (int)$this->db->lastInsertId();

            // Insert permissions
            if (!empty($permisoIds)) {
                $stmtPerm = $this->db->prepare("INSERT INTO rol_permiso (rol_id, permiso_id) VALUES (?, ?)");
                foreach ($permisoIds as $permId) {
                    $stmtPerm->execute([$roleId, (int)$permId]);
                }
            }

            $this->db->commit();
            return $roleId;
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Update an existing custom role for the active organization.
     */
    public function actualizarRol(int $id, string $nombre, string $descripcion, array $permisoIds, int $tenantId): bool {
        try {
            $this->db->beginTransaction();

            // Verify role exists and is custom (belongs to tenant)
            $stmtCheck = $this->db->prepare("SELECT organizacion_id FROM roles WHERE id = ?");
            $stmtCheck->execute([$id]);
            $roleOrg = $stmtCheck->fetch();
            
            if ($roleOrg === false) {
                throw new \DomainException("El rol no existe.");
            }
            if ($roleOrg['organizacion_id'] === null) {
                throw new \DomainException("No se pueden modificar los roles globales del sistema.");
            }
            if ((int)$roleOrg['organizacion_id'] !== $tenantId) {
                throw new \DomainException("No tenés permiso para editar este rol.");
            }

            // Verify name unique (excluding itself)
            $stmtCheckName = $this->db->prepare("
                SELECT COUNT(*) FROM roles 
                WHERE nombre = ? AND id != ? AND (organizacion_id = ? OR organizacion_id IS NULL)
            ");
            $stmtCheckName->execute([$nombre, $id, $tenantId]);
            if ((int)$stmtCheckName->fetchColumn() > 0) {
                throw new \InvalidArgumentException("Ya existe otro rol con el nombre '$nombre'.");
            }

            // Update role
            $stmt = $this->db->prepare("
                UPDATE roles 
                SET nombre = ?, descripcion = ? 
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmt->execute([$nombre, $descripcion, $id, $tenantId]);

            // Sync permissions (delete old, insert new)
            $stmtDel = $this->db->prepare("DELETE FROM rol_permiso WHERE rol_id = ?");
            $stmtDel->execute([$id]);

            if (!empty($permisoIds)) {
                $stmtPerm = $this->db->prepare("INSERT INTO rol_permiso (rol_id, permiso_id) VALUES (?, ?)");
                foreach ($permisoIds as $permId) {
                    $stmtPerm->execute([$id, (int)$permId]);
                }
            }

            // Revoke active sessions of users holding this custom role so updated permissions apply immediately
            $stmtRevoke = $this->db->prepare("
                UPDATE usuarios
                SET session_version = session_version + 1
                WHERE rol_id = ? AND organizacion_id = ?
            ");
            $stmtRevoke->execute([$id, $tenantId]);

            $this->db->commit();
            return true;
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Delete a custom role.
     */
    public function eliminarRol(int $id, int $tenantId): bool {
        // Verify role exists and is custom
        $stmtCheck = $this->db->prepare("SELECT organizacion_id FROM roles WHERE id = ?");
        $stmtCheck->execute([$id]);
        $roleOrg = $stmtCheck->fetch();
        
        if ($roleOrg === false) {
            throw new \DomainException("El rol no existe.");
        }
        if ($roleOrg['organizacion_id'] === null) {
            throw new \DomainException("No se pueden eliminar los roles globales del sistema.");
        }
        if ((int)$roleOrg['organizacion_id'] !== $tenantId) {
            throw new \DomainException("No tenés permiso para eliminar este rol.");
        }

        // Verify no user is assigned to this role
        $stmtCheckUsers = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE rol_id = ?");
        $stmtCheckUsers->execute([$id]);
        if ((int)$stmtCheckUsers->fetchColumn() > 0) {
            throw new \DomainException("No se puede eliminar el rol porque tiene usuarios asignados.");
        }

        $stmt = $this->db->prepare("DELETE FROM roles WHERE id = ? AND organizacion_id = ?");
        return $stmt->execute([$id, $tenantId]);
    }
}
