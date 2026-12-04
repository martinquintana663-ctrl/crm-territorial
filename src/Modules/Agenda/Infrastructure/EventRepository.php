<?php

namespace App\Modules\Agenda\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use PDO;

class EventRepository extends BaseRepository {
    protected string $table = 'agenda_eventos';

    /**
     * Lists events for the current tenant in the specified date range.
     */
    public function listByTenant(string $start, string $end, array $currentUser): array {
        $tenantId = $this->enforceTenantContext();
        
        $sql = "
            SELECT e.*, g.descripcion as gestion_desc, 
                   COALESCE(p_dir.nombre, p_ind.nombre) as persona_nombre, 
                   COALESCE(p_dir.apellido, p_ind.apellido) as persona_apellido, 
                   COALESCE(p_dir.dni, p_ind.dni) as persona_dni,
                   u.nombre as usuario_nombre, u.apellido as usuario_apellido
            FROM agenda_eventos e
            LEFT JOIN gestiones g ON e.gestion_id = g.id
            LEFT JOIN personas p_dir ON e.persona_id = p_dir.id
            LEFT JOIN personas p_ind ON g.persona_id = p_ind.id
            LEFT JOIN usuarios u ON e.usuario_id = u.id
            WHERE e.organizacion_id = ? AND e.fecha_hora >= ? AND e.fecha_hora <= ?
        ";
        $params = [$tenantId, $start, $end];

        // Restringir si no es SuperAdmin (1) o Administrador (2)
        if (!in_array((int)$currentUser['rol_id'], [1, 2])) {
            $sql .= " AND e.usuario_id = ?";
            $params[] = $currentUser['id'];
        }

        $sql .= " ORDER BY e.fecha_hora ASC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Creates a new event.
     */
    public function create(array $data): bool {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            INSERT INTO agenda_eventos (organizacion_id, titulo, descripcion, fecha_hora, tipo, gestion_id, persona_id, usuario_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ");
        return $stmt->execute([
            $tenantId,
            $data['titulo'],
            !empty($data['descripcion']) ? $data['descripcion'] : null,
            $data['fecha_hora'],
            $data['tipo'] ?? 'reunion',
            !empty($data['gestion_id']) ? (int)$data['gestion_id'] : null,
            !empty($data['persona_id']) ? (int)$data['persona_id'] : null,
            !empty($data['usuario_id']) ? (int)$data['usuario_id'] : null
        ]);
    }

    /**
     * Updates an existing event.
     */
    public function update(int $id, array $data): bool {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            UPDATE agenda_eventos 
            SET titulo = ?, descripcion = ?, fecha_hora = ?, tipo = ?, gestion_id = ?, persona_id = ?, usuario_id = ?
            WHERE id = ? AND organizacion_id = ?
        ");
        return $stmt->execute([
            $data['titulo'],
            !empty($data['descripcion']) ? $data['descripcion'] : null,
            $data['fecha_hora'],
            $data['tipo'] ?? 'reunion',
            !empty($data['gestion_id']) ? (int)$data['gestion_id'] : null,
            !empty($data['persona_id']) ? (int)$data['persona_id'] : null,
            !empty($data['usuario_id']) ? (int)$data['usuario_id'] : null,
            $id,
            $tenantId
        ]);
    }
}
