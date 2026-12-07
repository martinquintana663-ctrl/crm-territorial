<?php

namespace App\Modules\Territory\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use Exception;

class DomicilioRepository extends BaseRepository {
    protected string $table = 'domicilios';
    
    // We set this to false because the 'domicilios' table does not have an 'organizacion_id' column directly.
    // Instead, tenant validation is enforced via the associated 'persona_id' and its organization.
    protected bool $isTenantTable = false;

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
