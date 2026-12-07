<?php

namespace App\Modules\Social\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use Exception;

class FamiliaRepository extends BaseRepository {
    protected string $table = 'familias';
    protected bool $isTenantTable = true;

    /**
     * Create a new family group for the tenant.
     */
    public function createFamily(string $nombreFamilia): int {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            INSERT INTO familias (organizacion_id, nombre_familia) 
            VALUES (?, ?)
        ");
        $stmt->execute([$tenantId, $nombreFamilia]);
        return (int)$this->db->lastInsertId();
    }

    /**
     * List all families of the tenant.
     */
    public function listAll(): array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT * FROM familias 
            WHERE organizacion_id = ? 
            ORDER BY nombre_familia ASC
        ");
        $stmt->execute([$tenantId]);
        return $stmt->fetchAll();
    }

    /**
     * Find family by ID and validate tenant.
     */
    public function findById(int $id): ?array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT * FROM familias 
            WHERE id = ? AND organizacion_id = ? 
            LIMIT 1
        ");
        $stmt->execute([$id, $tenantId]);
        return $stmt->fetch() ?: null;
    }

    /**
     * Get all members of a family.
     */
    public function findMembers(int $familiaId): array {
        $tenantId = $this->enforceTenantContext();
        
        // Ensure family belongs to tenant
        $familia = $this->findById($familiaId);
        if (!$familia) {
            return [];
        }

        $stmt = $this->db->prepare("
            SELECT fp.id AS relacion_id, fp.parentesco, p.id AS persona_id, p.nombre, p.apellido, p.dni
            FROM familia_persona fp
            INNER JOIN personas p ON fp.persona_id = p.id
            WHERE fp.familia_id = ? AND p.organizacion_id = ?
            ORDER BY fp.id ASC
        ");
        $stmt->execute([$familiaId, $tenantId]);
        return $stmt->fetchAll();
    }

    /**
     * Add a member to a family group, validating tenancy constraints.
     */
    public function addMember(int $familiaId, int $personaId, string $parentesco): bool {
        $tenantId = $this->enforceTenantContext();

        // 1. Ensure family belongs to tenant
        $familia = $this->findById($familiaId);
        if (!$familia) {
            throw new \DomainException("El grupo familiar no existe o no tiene acceso.");
        }

        // 2. Ensure persona belongs to tenant
        $stmtPers = $this->db->prepare("SELECT organizacion_id FROM personas WHERE id = ?");
        $stmtPers->execute([$personaId]);
        $persOrg = $stmtPers->fetchColumn();
        if ($persOrg === false || (int)$persOrg !== $tenantId) {
            throw new \DomainException("La persona seleccionada no existe o no tiene acceso.");
        }

        // 3. Check if relationship already exists
        $stmtCheck = $this->db->prepare("
            SELECT COUNT(*) FROM familia_persona 
            WHERE familia_id = ? AND persona_id = ?
        ");
        $stmtCheck->execute([$familiaId, $personaId]);
        if ((int)$stmtCheck->fetchColumn() > 0) {
            throw new \DomainException("Esta persona ya está registrada en este grupo familiar.");
        }

        // 4. Check if persona is already in another family (business rule: 1 family per person)
        $stmtCheckOther = $this->db->prepare("
            SELECT COUNT(*) FROM familia_persona WHERE persona_id = ?
        ");
        $stmtCheckOther->execute([$personaId]);
        if ((int)$stmtCheckOther->fetchColumn() > 0) {
            throw new \DomainException("La persona ya pertenece a otro grupo familiar.");
        }

        // 5. Insert relationship
        $stmt = $this->db->prepare("
            INSERT INTO familia_persona (familia_id, persona_id, parentesco) 
            VALUES (?, ?, ?)
        ");
        return $stmt->execute([$familiaId, $personaId, $parentesco]);
    }

    /**
     * Remove a member from a family.
     */
    public function removeMember(int $familiaId, int $personaId): bool {
        $tenantId = $this->enforceTenantContext();

        // Ensure family belongs to tenant
        $familia = $this->findById($familiaId);
        if (!$familia) {
            throw new \DomainException("Acceso denegado o grupo familiar inexistente.");
        }

        // Ensure persona belongs to tenant
        $stmtPers = $this->db->prepare("SELECT organizacion_id FROM personas WHERE id = ?");
        $stmtPers->execute([$personaId]);
        $persOrg = $stmtPers->fetchColumn();
        if ($persOrg === false || (int)$persOrg !== $tenantId) {
            throw new \DomainException("Acceso denegado o persona inexistente.");
        }

        $stmt = $this->db->prepare("
            DELETE FROM familia_persona 
            WHERE familia_id = ? AND persona_id = ?
        ");
        return $stmt->execute([$familiaId, $personaId]);
    }

    /**
     * Find family associated with a persona.
     */
    public function findByPersona(int $personaId): ?array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT f.*, fp.parentesco
            FROM familias f
            INNER JOIN familia_persona fp ON f.id = fp.familia_id
            INNER JOIN personas p ON fp.persona_id = p.id
            WHERE fp.persona_id = ? AND p.organizacion_id = ?
            LIMIT 1
        ");
        $stmt->execute([$personaId, $tenantId]);
        return $stmt->fetch() ?: null;
    }
}
