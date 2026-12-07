<?php

namespace App\Shared\Infrastructure\Database;

use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use Exception;

abstract class BaseRepository {
    protected PDO $db;
    protected string $table;
    protected bool $isTenantTable = true;

    public function __construct(?PDO $db = null) {
        $this->db = $db ?? PDOConnection::getConnection();
    }

    /**
     * Enforces that the current tenant context is set, returning the active organization ID.
     */
    protected function enforceTenantContext(): int {
        $tenantId = TenantContext::getTenantId();
        if ($tenantId === null && !TenantContext::isSuperAdmin()) {
            throw new Exception("Security violation: Tenant context is missing for this operation.");
        }
        return $tenantId ?? 0;
    }

    /**
     * Find a record by its primary ID, with automatic tenant validation.
     */
    public function findById(int $id): ?array {
        if ($this->isTenantTable && !TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("SELECT * FROM {$this->table} WHERE id = ? AND organizacion_id = ?");
            $stmt->execute([$id, $tenantId]);
        } else {
            $stmt = $this->db->prepare("SELECT * FROM {$this->table} WHERE id = ?");
            $stmt->execute([$id]);
        }
        return $stmt->fetch() ?: null;
    }

    /**
     * Get all records for the current tenant or globally if not a tenant table.
     */
    public function all(): array {
        if ($this->isTenantTable && !TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("SELECT * FROM {$this->table} WHERE organizacion_id = ?");
            $stmt->execute([$tenantId]);
        } else {
            $stmt = $this->db->prepare("SELECT * FROM {$this->table}");
            $stmt->execute();
        }
        return $stmt->fetchAll();
    }

    /**
     * Delete a record by its primary ID, with automatic tenant validation.
     */
    public function deleteById(int $id): bool {
        if ($this->isTenantTable && !TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("DELETE FROM {$this->table} WHERE id = ? AND organizacion_id = ?");
            return $stmt->execute([$id, $tenantId]);
        } else {
            $stmt = $this->db->prepare("DELETE FROM {$this->table} WHERE id = ?");
            return $stmt->execute([$id]);
        }
    }
}
