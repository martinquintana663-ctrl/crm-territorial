<?php

namespace App\Modules\Agenda\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;

class EventRepository extends BaseRepository {
    protected string $table = 'agenda_eventos';

    private function requirePositiveTenantId(): int {
        $tenantId = $this->enforceTenantContext();
        if ($tenantId <= 0) {
            throw new \DomainException('El evento no existe o no tiene acceso.');
        }
        return $tenantId;
    }

    private function parseOptionalPositiveInt(array $data, string $key): ?int {
        if (!array_key_exists($key, $data) || $data[$key] === null || $data[$key] === '') {
            return null;
        }
        $raw = $data[$key];
        if (is_bool($raw) || is_array($raw) || is_object($raw)) {
            throw new \InvalidArgumentException("Parámetro inválido: {$key}.");
        }
        $val = filter_var($raw, FILTER_VALIDATE_INT);
        if ($val === false || $val <= 0) {
            throw new \InvalidArgumentException("Parámetro inválido: {$key}.");
        }
        return $val;
    }

    /**
     * Validate optional foreign keys belong to the active organization.
     *
     * @return array{gestion_id: ?int, persona_id: ?int, usuario_id: ?int}
     */
    private function resolveAndValidateForeignKeys(array $data, int $tenantId): array {
        $gestionId = $this->parseOptionalPositiveInt($data, 'gestion_id');
        $personaId = $this->parseOptionalPositiveInt($data, 'persona_id');
        $usuarioId = $this->parseOptionalPositiveInt($data, 'usuario_id');

        if ($gestionId !== null) {
            $stmt = $this->db->prepare("SELECT id FROM gestiones WHERE id = ? AND organizacion_id = ?");
            $stmt->execute([$gestionId, $tenantId]);
            if (!$stmt->fetchColumn()) {
                throw new \DomainException('La gestión especificada no existe o no pertenece a la organización.');
            }
        }

        if ($personaId !== null) {
            $stmt = $this->db->prepare("SELECT id FROM personas WHERE id = ? AND organizacion_id = ?");
            $stmt->execute([$personaId, $tenantId]);
            if (!$stmt->fetchColumn()) {
                throw new \DomainException('La persona especificada no existe o no pertenece a la organización.');
            }
        }

        if ($usuarioId !== null) {
            $currentUser = TenantContext::getCurrentUser();
            $isActingSuperAdmin = $currentUser !== null
                && ((int)($currentUser['rol_id'] ?? 0) === 1 || TenantContext::isSuperAdmin())
                && $usuarioId === (int)($currentUser['id'] ?? 0);

            if (!$isActingSuperAdmin) {
                $stmt = $this->db->prepare("SELECT id FROM usuarios WHERE id = ? AND organizacion_id = ?");
                $stmt->execute([$usuarioId, $tenantId]);
                if (!$stmt->fetchColumn()) {
                    throw new \DomainException('El usuario especificado no existe o no pertenece a la organización.');
                }
            }
        }

        return [
            'gestion_id' => $gestionId,
            'persona_id' => $personaId,
            'usuario_id' => $usuarioId,
        ];
    }

    /**
     * Always scope findById to the active organization (never bypasses tenant filter).
     */
    public function findById(int $id): ?array {
        $tenantId = $this->requirePositiveTenantId();
        $stmt = $this->db->prepare("SELECT * FROM agenda_eventos WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$id, $tenantId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /**
     * Always scope deleteById to the active organization and return true only if a row was deleted.
     */
    public function deleteById(int $id): bool {
        $tenantId = $this->requirePositiveTenantId();
        $stmt = $this->db->prepare("DELETE FROM agenda_eventos WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$id, $tenantId]);
        return $stmt->rowCount() > 0;
    }

    /**
     * Lists events for the current tenant in the specified date range.
     */
    public function listByTenant(string $start, string $end, array $currentUser): array {
        $tenantId = $this->requirePositiveTenantId();

        $sql = "
            SELECT e.*, g.descripcion as gestion_desc, 
                   COALESCE(p_dir.nombre, p_ind.nombre) as persona_nombre, 
                   COALESCE(p_dir.apellido, p_ind.apellido) as persona_apellido, 
                   COALESCE(p_dir.dni, p_ind.dni) as persona_dni,
                   u.nombre as usuario_nombre, u.apellido as usuario_apellido
            FROM agenda_eventos e
            LEFT JOIN gestiones g ON e.gestion_id = g.id AND g.organizacion_id = e.organizacion_id
            LEFT JOIN personas p_dir ON e.persona_id = p_dir.id AND p_dir.organizacion_id = e.organizacion_id
            LEFT JOIN personas p_ind ON g.persona_id = p_ind.id AND p_ind.organizacion_id = e.organizacion_id
            LEFT JOIN usuarios u ON e.usuario_id = u.id AND (u.organizacion_id = e.organizacion_id OR u.rol_id = 1)
            WHERE e.organizacion_id = ? AND e.fecha_hora >= ? AND e.fecha_hora <= ?
        ";
        $params = [$tenantId, $start, $end];

        // Restringir si no es SuperAdmin (1) o Administrador (2)
        if (!in_array((int)($currentUser['rol_id'] ?? 0), [1, 2], true)) {
            $sql .= " AND e.usuario_id = ?";
            $params[] = (int)($currentUser['id'] ?? 0);
        }

        $sql .= " ORDER BY e.fecha_hora ASC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Creates a new event after validating all optional foreign keys belong to the tenant.
     */
    public function create(array $data): bool {
        $tenantId = $this->requirePositiveTenantId();
        $fks = $this->resolveAndValidateForeignKeys($data, $tenantId);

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
            $fks['gestion_id'],
            $fks['persona_id'],
            $fks['usuario_id']
        ]);
    }

    /**
     * Updates an existing event after verifying tenant ownership and optional foreign keys.
     */
    public function update(int $id, array $data): bool {
        $tenantId = $this->requirePositiveTenantId();

        $existing = $this->findById($id);
        if (!$existing) {
            throw new \DomainException('El evento no existe o no tiene acceso.');
        }

        $fks = $this->resolveAndValidateForeignKeys($data, $tenantId);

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
            $fks['gestion_id'],
            $fks['persona_id'],
            $fks['usuario_id'],
            $id,
            $tenantId
        ]);
    }
}
