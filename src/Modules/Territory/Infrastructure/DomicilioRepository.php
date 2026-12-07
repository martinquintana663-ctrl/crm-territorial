<?php

namespace App\Modules\Territory\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use Exception;

class DomicilioRepository extends BaseRepository {
    protected string $table = 'domicilios';
    
    // We set this to false because the 'domicilios' table does not have an 'organizacion_id' column directly.
    // Instead, tenant validation is enforced via the associated 'persona_id' and its organization
    // in all overridden BaseRepository methods (findById, all, deleteById) as well as create/listAllWithBarrio.
    protected bool $isTenantTable = false;

    /**
     * Find a domicilio by ID, enforcing tenant isolation via personas.organizacion_id.
     */
    public function findById(int $id): ?array {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                SELECT d.*
                FROM domicilios d
                INNER JOIN personas p ON d.persona_id = p.id
                WHERE d.id = ? AND p.organizacion_id = ?
                LIMIT 1
            ");
            $stmt->execute([$id, $tenantId]);
        } else {
            $stmt = $this->db->prepare("SELECT * FROM domicilios WHERE id = ? LIMIT 1");
            $stmt->execute([$id]);
        }
        return $stmt->fetch() ?: null;
    }

    /**
     * Get all domicilios for the current tenant via personas.organizacion_id.
     */
    public function all(): array {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                SELECT d.*
                FROM domicilios d
                INNER JOIN personas p ON d.persona_id = p.id
                WHERE p.organizacion_id = ?
            ");
            $stmt->execute([$tenantId]);
        } else {
            $stmt = $this->db->prepare("SELECT * FROM domicilios");
            $stmt->execute();
        }
        return $stmt->fetchAll();
    }

    /**
     * Delete a domicilio by ID, enforcing tenant isolation via personas.organizacion_id.
     */
    public function deleteById(int $id): bool {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                DELETE FROM domicilios
                WHERE id = ?
                  AND EXISTS (
                      SELECT 1 FROM personas p
                      WHERE p.id = domicilios.persona_id
                        AND p.organizacion_id = ?
                  )
            ");
            $stmt->execute([$id, $tenantId]);
            return $stmt->rowCount() > 0;
        }

        $stmt = $this->db->prepare("DELETE FROM domicilios WHERE id = ?");
        $stmt->execute([$id]);
        return $stmt->rowCount() > 0;
    }

    /**
     * Create a new Domicilio associated with a Persona.
     * Enforces that the persona belongs to the active tenant.
     */
    public function create(array $data): int {
        $tenantId = $this->enforceTenantContext();
        $personaId = (int)$data['persona_id'];

        // Validate that the persona belongs to the current tenant
        $stmtCheck = $this->db->prepare("SELECT organizacion_id FROM personas WHERE id = ?");
        $stmtCheck->execute([$personaId]);
        $personaOrgId = $stmtCheck->fetchColumn();

        if ($personaOrgId === false) {
            throw new \DomainException("La persona especificada no existe.");
        }

        if ((int)$personaOrgId !== $tenantId && !TenantContext::isSuperAdmin()) {
            throw new \DomainException("Violación de seguridad: La persona no pertenece a su organización.");
        }

        $stmt = $this->db->prepare("
            INSERT INTO domicilios (persona_id, calle, numero, barrio_id, localidad, latitud, longitud, origen, editado_manual) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $personaId,
            $data['calle'],
            $data['numero'] ?? null,
            $data['barrio_id'],
            $data['localidad'],
            $data['latitud'] ?? null,
            $data['longitud'] ?? null,
            $data['origen'] ?? 'sistema',
            isset($data['editado_manual']) ? (int)$data['editado_manual'] : 1
        ]);
        return (int)$this->db->lastInsertId();
    }

    /**
     * List all domicilios for the current tenant joined with global barrio info.
     */
    public function listAllWithBarrio(): array {
        if (!TenantContext::isSuperAdmin()) {
            $tenantId = $this->enforceTenantContext();
            $stmt = $this->db->prepare("
                SELECT d.*, b.nombre AS barrio_nombre, b.localidad AS barrio_localidad
                FROM domicilios d
                INNER JOIN barrios b ON d.barrio_id = b.id
                INNER JOIN personas p ON d.persona_id = p.id
                WHERE p.organizacion_id = ?
                ORDER BY d.id DESC
            ");
            $stmt->execute([$tenantId]);
        } else {
            $stmt = $this->db->prepare("
                SELECT d.*, b.nombre AS barrio_nombre, b.localidad AS barrio_localidad
                FROM domicilios d
                INNER JOIN barrios b ON d.barrio_id = b.id
                ORDER BY d.id DESC
            ");
            $stmt->execute();
        }
        return $stmt->fetchAll();
    }
}
