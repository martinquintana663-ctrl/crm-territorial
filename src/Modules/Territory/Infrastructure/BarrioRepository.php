<?php

namespace App\Modules\Territory\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;

class BarrioRepository extends BaseRepository {
    protected string $table = 'barrios';
    protected bool $isTenantTable = false;

    /**
     * Search for barrios matching name visible to the current tenant
     * (global barrios with organizacion_id IS NULL + tenant-owned barrios).
     */
    public function searchByName(string $query): array {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                SELECT id, nombre, localidad
                FROM barrios
                WHERE nombre LIKE ?
                  AND (organizacion_id IS NULL OR organizacion_id = ?)
                ORDER BY nombre ASC
                LIMIT 10
            ");
            $stmt->execute(['%' . $query . '%', $tenantId]);
            return $stmt->fetchAll();
        }

        $stmt = $this->db->prepare("
            SELECT id, nombre, localidad
            FROM barrios
            WHERE nombre LIKE ?
            ORDER BY nombre ASC
            LIMIT 10
        ");
        $stmt->execute(['%' . $query . '%']);
        return $stmt->fetchAll();
    }

    /**
     * List all barrios visible to the current tenant.
     */
    public function all(): array {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                SELECT id, nombre, localidad, organizacion_id
                FROM barrios
                WHERE organizacion_id IS NULL OR organizacion_id = ?
                ORDER BY nombre ASC
            ");
            $stmt->execute([$tenantId]);
            return $stmt->fetchAll();
        }

        $stmt = $this->db->prepare("
            SELECT id, nombre, localidad, organizacion_id
            FROM barrios
            ORDER BY nombre ASC
        ");
        $stmt->execute();
        return $stmt->fetchAll();
    }

    /**
     * Find a barrio by ID visible to the current tenant.
     */
    public function findById(int $id): ?array {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                SELECT * FROM barrios
                WHERE id = ?
                  AND (organizacion_id IS NULL OR organizacion_id = ?)
                LIMIT 1
            ");
            $stmt->execute([$id, $tenantId]);
            return $stmt->fetch() ?: null;
        }

        $stmt = $this->db->prepare("SELECT * FROM barrios WHERE id = ? LIMIT 1");
        $stmt->execute([$id]);
        return $stmt->fetch() ?: null;
    }

    /**
     * Find a single barrio by exact name and locality (case insensitive) within tenant/global scope.
     */
    public function findByNameAndLocalidad(string $nombre, string $localidad): ?array {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                SELECT * FROM barrios
                WHERE LOWER(nombre) = LOWER(?) AND LOWER(localidad) = LOWER(?)
                  AND (organizacion_id IS NULL OR organizacion_id = ?)
                LIMIT 1
            ");
            $stmt->execute([$nombre, $localidad, $tenantId]);
            return $stmt->fetch() ?: null;
        }

        $stmt = $this->db->prepare("
            SELECT * FROM barrios
            WHERE LOWER(nombre) = LOWER(?) AND LOWER(localidad) = LOWER(?)
            LIMIT 1
        ");
        $stmt->execute([$nombre, $localidad]);
        return $stmt->fetch() ?: null;
    }

    /**
     * Create a new barrio scoped to the active tenant (or global if SuperAdmin without tenant).
     */
    public function create(string $nombre, string $localidad): int {
        $orgId = TenantContext::isSuperAdmin() ? null : $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            INSERT INTO barrios (organizacion_id, nombre, localidad)
            VALUES (?, ?, ?)
        ");
        $stmt->execute([$orgId, $nombre, $localidad]);
        return (int)$this->db->lastInsertId();
    }

    /**
     * Prevent non-SuperAdmin deletion of global barrios; tenants may only delete their own.
     */
    public function deleteById(int $id): bool {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                DELETE FROM barrios
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmt->execute([$id, $tenantId]);
            if ($stmt->rowCount() === 0) {
                throw new \DomainException('No tenés permisos para eliminar un barrio global o de otra organización.');
            }
            return true;
        }

        $stmt = $this->db->prepare("DELETE FROM barrios WHERE id = ?");
        $stmt->execute([$id]);
        return $stmt->rowCount() > 0;
    }
}
