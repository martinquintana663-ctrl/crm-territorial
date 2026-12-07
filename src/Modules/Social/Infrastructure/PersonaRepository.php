<?php

namespace App\Modules\Social\Infrastructure;

use App\Modules\Social\Application\PadronHelper;
use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;

class PersonaRepository extends BaseRepository {
    protected string $table = 'personas';
    protected bool $isTenantTable = true;

    /**
     * Get simple list of all personas for the current tenant.
     */
    public function listSimple(): array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT id, nombre, apellido, dni 
            FROM personas 
            WHERE organizacion_id = ? 
            ORDER BY apellido ASC, nombre ASC
        ");
        $stmt->execute([$tenantId]);
        return $stmt->fetchAll();
    }

    /**
     * List all personas matching filters for the tenant.
     */
    public function listAll(array $filters = []): array {
        $tenantId = $this->enforceTenantContext();
        $params = [$tenantId];
        $where = "WHERE p.organizacion_id = ?";

        if (!empty($filters['search'])) {
            $cleanSearch = trim(preg_replace('/[,.]+/', ' ', $filters['search']));
            $cleanSearch = preg_replace('/\s+/', ' ', $cleanSearch);
            $words = array_filter(explode(' ', $cleanSearch));

            foreach ($words as $word) {
                $searchParam = '%' . $word . '%';
                $where .= " AND (p.nombre LIKE ? OR p.apellido LIKE ? OR p.dni LIKE ?)";
                $params[] = $searchParam;
                $params[] = $searchParam;
                $params[] = $searchParam;
            }
        }

        if (!empty($filters['barrio_id'])) {
            $where .= " AND d.barrio_id = ?";
            $params[] = (int)$filters['barrio_id'];
        }

        if (isset($filters['puntero_id']) && $filters['puntero_id'] !== '') {
            $where .= " AND p.puntero_id = ?";
            $params[] = (int)$filters['puntero_id'];
        }

        if (isset($filters['es_puntero']) && $filters['es_puntero'] !== '') {
            $where .= " AND p.es_puntero = ?";
            $params[] = (int)$filters['es_puntero'];
        }

        if (!empty($filters['circuito_votacion'])) {
            $where .= " AND p.circuito_votacion = ?";
            $params[] = trim($filters['circuito_votacion']);
        }

        if (!empty($filters['rango_edad'])) {
            if ($filters['rango_edad'] === 'menor') {
                $where .= " AND TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) < 18";
            } elseif ($filters['rango_edad'] === 'electoral') {
                $where .= " AND TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) BETWEEN 18 AND 60";
            } elseif ($filters['rango_edad'] === 'mayor') {
                $where .= " AND TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) > 60";
            }
        }

        if (!empty($filters['tipo_gestion_pendiente_id'])) {
            $where .= " AND EXISTS (SELECT 1 FROM gestiones g WHERE g.persona_id = p.id AND g.organizacion_id = p.organizacion_id AND g.estado_id = 1 AND g.tipo_gestion_id = ?)";
            $params[] = (int)$filters['tipo_gestion_pendiente_id'];
        }

        if (!empty($filters['estado_padron'])) {
            if ($filters['estado_padron'] === 'vigentes') {
                $where .= " AND p.estado_padron <> 'baja_padron'";
            } elseif (in_array($filters['estado_padron'], ['activo', 'baja_padron', 'manual'], true)) {
                $where .= " AND p.estado_padron = ?";
                $params[] = $filters['estado_padron'];
            }
        }

        $sql = "
            SELECT p.*, d.calle, d.numero, d.localidad, d.origen AS domicilio_origen, d.editado_manual AS domicilio_editado_manual,
                   b.nombre AS barrio_nombre,
                   CONCAT(r.apellido, ', ', r.nombre) AS puntero_nombre_completo
            FROM personas p
            LEFT JOIN domicilios d ON d.persona_id = p.id
            LEFT JOIN barrios b ON d.barrio_id = b.id
            LEFT JOIN personas r ON p.puntero_id = r.id AND r.organizacion_id = p.organizacion_id
            $where
            ORDER BY p.id DESC
        ";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    /**
     * Find persona by ID, joining domicile and barrio info.
     */
    public function findByIdWithDomicilio(int $id): ?array {
        $tenantId = $this->enforceTenantContext();
        
        $stmt = $this->db->prepare("
            SELECT p.*, d.id AS domicilio_id, d.calle, d.numero, d.barrio_id, d.localidad, d.latitud, d.longitud,
                   d.origen AS domicilio_origen, d.editado_manual AS domicilio_editado_manual,
                   b.nombre AS barrio_nombre,
                   CONCAT(r.apellido, ', ', r.nombre) AS puntero_nombre_completo
            FROM personas p
            LEFT JOIN domicilios d ON d.persona_id = p.id
            LEFT JOIN barrios b ON d.barrio_id = b.id
            LEFT JOIN personas r ON p.puntero_id = r.id AND r.organizacion_id = p.organizacion_id
            WHERE p.id = ? AND p.organizacion_id = ?
            LIMIT 1
        ");
        $stmt->execute([$id, $tenantId]);
        return $stmt->fetch() ?: null;
    }

    /**
     * Check if a DNI is already registered inside this organization.
     */
    public function existsDniInOrg(string $dni, int $orgId, ?int $excludeId = null): bool {
        $normalized = PadronHelper::normalizeDni($dni);
        if ($normalized !== '') {
            $sql = "SELECT COUNT(*) FROM personas WHERE (dni = ? OR dni_normalizado = ?) AND organizacion_id = ?";
            $params = [$dni, $normalized, $orgId];
        } else {
            $sql = "SELECT COUNT(*) FROM personas WHERE dni = ? AND organizacion_id = ?";
            $params = [$dni, $orgId];
        }

        if ($excludeId !== null) {
            $sql .= " AND id <> ?";
            $params[] = $excludeId;
        }

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return (int)$stmt->fetchColumn() > 0;
    }

    /**
     * Validate that an optional puntero_id belongs to the active tenant, is marked as puntero,
     * and does not self-reference the persona being updated.
     */
    private function validatePunteroId(?int $punteroId, int $tenantId, ?int $selfId = null): ?int {
        if ($punteroId === null) {
            return null;
        }
        if ($punteroId <= 0) {
            throw new \DomainException("El puntero político seleccionado es inválido.");
        }
        if ($selfId !== null && $punteroId === $selfId) {
            throw new \DomainException("Una persona no puede ser su propio puntero político.");
        }

        $stmt = $this->db->prepare("
            SELECT id FROM personas
            WHERE id = ? AND organizacion_id = ? AND es_puntero = 1
            LIMIT 1
        ");
        $stmt->execute([$punteroId, $tenantId]);
        if ($stmt->fetchColumn() === false) {
            throw new \DomainException("El puntero político seleccionado no existe, no es puntero o no pertenece a su organización.");
        }

        return $punteroId;
    }

    /**
     * Insert a new persona.
     */
    public function create(array $data): int {
        $tenantId = $this->enforceTenantContext();
        
        if ($this->existsDniInOrg($data['dni'], $tenantId)) {
            throw new \Exception("Ya existe una persona registrada con ese DNI en su organización.");
        }

        $rawPunteroId = isset($data['puntero_id']) && $data['puntero_id'] !== '' ? (int)$data['puntero_id'] : null;
        $punteroId = $this->validatePunteroId($rawPunteroId, $tenantId);

        $dniNormalizado = PadronHelper::normalizeDni($data['dni']);

        $stmt = $this->db->prepare("
            INSERT INTO personas (organizacion_id, dni, dni_normalizado, nombre, apellido, telefono, fecha_nacimiento, sexo, observaciones, escuela_votacion, mesa_votacion, circuito_votacion, es_puntero, puntero_id, origen, estado_padron) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sistema', 'manual')
        ");
        $stmt->execute([
            $tenantId,
            $data['dni'],
            $dniNormalizado !== '' ? $dniNormalizado : null,
            $data['nombre'],
            $data['apellido'],
            $data['telefono'] ?? null,
            $data['fecha_nacimiento'] ?? null,
            $data['sexo'],
            $data['observaciones'] ?? null,
            $data['escuela_votacion'] ?? null,
            $data['mesa_votacion'] ?? null,
            $data['circuito_votacion'] ?? null,
            $data['es_puntero'] ?? 0,
            $punteroId
        ]);
        return (int)$this->db->lastInsertId();
    }

    /**
     * Update an existing persona.
     */
    public function update(int $id, array $data): bool {
        $tenantId = $this->enforceTenantContext();
        $rawPunteroId = isset($data['puntero_id']) && $data['puntero_id'] !== '' ? (int)$data['puntero_id'] : null;
        $punteroId = $this->validatePunteroId($rawPunteroId, $tenantId, $id);
        $dniNormalizado = PadronHelper::normalizeDni($data['dni']);

        $stmt = $this->db->prepare("
            UPDATE personas 
            SET dni = ?, dni_normalizado = ?, nombre = ?, apellido = ?, telefono = ?, fecha_nacimiento = ?, sexo = ?, observaciones = ?, escuela_votacion = ?, mesa_votacion = ?, circuito_votacion = ?, es_puntero = ?, puntero_id = ? 
            WHERE id = ? AND organizacion_id = ?
        ");
        return $stmt->execute([
            $data['dni'],
            $dniNormalizado !== '' ? $dniNormalizado : null,
            $data['nombre'],
            $data['apellido'],
            $data['telefono'] ?? null,
            $data['fecha_nacimiento'] ?? null,
            $data['sexo'],
            $data['observaciones'] ?? null,
            $data['escuela_votacion'] ?? null,
            $data['mesa_votacion'] ?? null,
            $data['circuito_votacion'] ?? null,
            $data['es_puntero'] ?? 0,
            $punteroId,
            $id,
            $tenantId
        ]);
    }

    /**
     * Delete a persona.
     */
    public function delete(int $id): bool {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("DELETE FROM personas WHERE id = ? AND organizacion_id = ?");
        return $stmt->execute([$id, $tenantId]);
    }

    /**
     * Get list of all political leaders (punteros) for the current tenant.
     */
    public function listPunteros(): array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT p.id, p.nombre, p.apellido, p.dni, p.telefono,
                   (SELECT COUNT(*) FROM personas v WHERE v.puntero_id = p.id AND v.organizacion_id = ? AND v.estado_padron <> 'baja_padron') AS total_votantes
            FROM personas p 
            WHERE p.organizacion_id = ? AND p.es_puntero = 1 AND p.estado_padron <> 'baja_padron'
            ORDER BY p.apellido ASC, p.nombre ASC
        ");
        $stmt->execute([$tenantId, $tenantId]);
        return $stmt->fetchAll();
    }
}
