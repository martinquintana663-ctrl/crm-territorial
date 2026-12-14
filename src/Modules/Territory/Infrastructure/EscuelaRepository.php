<?php

namespace App\Modules\Territory\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;

class EscuelaRepository extends BaseRepository {
    protected string $table = 'escuelas_votacion';
    protected bool $isTenantTable = true;

    /**
     * List all schools (active and inactive, with or without coordinates) for the active tenant.
     *
     * @return array<int, array<string, mixed>>
     */
    public function listAll(?string $search = null): array {
        $tenantId = $this->enforceTenantContext();
        $params = [$tenantId];
        $where = "WHERE organizacion_id = ?";

        if ($search !== null && trim($search) !== '') {
            $term = '%' . trim($search) . '%';
            $where .= " AND (nombre LIKE ? OR direccion LIKE ? OR localidad LIKE ?)";
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
        }

        $stmt = $this->db->prepare("
            SELECT id, nombre, direccion, localidad, latitud, longitud, activa
            FROM escuelas_votacion
            $where
            ORDER BY nombre ASC, localidad ASC
        ");
        $stmt->execute($params);
        return $stmt->fetchAll(\PDO::FETCH_ASSOC);
    }

    /**
     * Find a single school belonging to the active tenant.
     *
     * @return array<string, mixed>|null
     */
    public function findById(int $id): ?array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT id, nombre, direccion, localidad, latitud, longitud, activa
            FROM escuelas_votacion
            WHERE id = ? AND organizacion_id = ?
            LIMIT 1
        ");
        $stmt->execute([$id, $tenantId]);
        $row = $stmt->fetch(\PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /**
     * Validate and normalize school payload.
     *
     * @return array{nombre: string, direccion: ?string, localidad: string, latitud: ?float, longitud: ?float, activa: int}
     */
    private function validatePayload(array $data): array {
        $nombre = trim((string)($data['nombre'] ?? ''));
        $localidad = trim((string)($data['localidad'] ?? ''));
        $direccion = trim((string)($data['direccion'] ?? ''));

        if ($nombre === '') {
            throw new \InvalidArgumentException('El nombre de la escuela es obligatorio.');
        }
        if (mb_strlen($nombre, 'UTF-8') > 255) {
            throw new \InvalidArgumentException('El nombre de la escuela no puede superar los 255 caracteres.');
        }
        if ($localidad === '') {
            throw new \InvalidArgumentException('La localidad es obligatoria.');
        }
        if (mb_strlen($localidad, 'UTF-8') > 100) {
            throw new \InvalidArgumentException('La localidad no puede superar los 100 caracteres.');
        }
        if (mb_strlen($direccion, 'UTF-8') > 255) {
            throw new \InvalidArgumentException('La dirección no puede superar los 255 caracteres.');
        }

        $rawLat = $data['latitud'] ?? null;
        $rawLng = $data['longitud'] ?? null;
        $hasLat = $rawLat !== null && trim((string)$rawLat) !== '';
        $hasLng = $rawLng !== null && trim((string)$rawLng) !== '';

        if ($hasLat !== $hasLng) {
            throw new \InvalidArgumentException('Debe ingresar tanto la latitud como la longitud (o dejar ambas vacías).');
        }

        $latitud = null;
        $longitud = null;
        if ($hasLat && $hasLng) {
            if (!is_numeric($rawLat) || !is_numeric($rawLng)) {
                throw new \InvalidArgumentException('Las coordenadas de latitud y longitud deben ser numéricas.');
            }
            $latitud = (float)$rawLat;
            $longitud = (float)$rawLng;
            if ($latitud < -90 || $latitud > 90) {
                throw new \InvalidArgumentException('La latitud debe estar entre -90 y 90.');
            }
            if ($longitud < -180 || $longitud > 180) {
                throw new \InvalidArgumentException('La longitud debe estar entre -180 y 180.');
            }
        }

        $activa = isset($data['activa']) ? ((int)$data['activa'] ? 1 : 0) : 1;

        return [
            'nombre' => $nombre,
            'direccion' => $direccion !== '' ? $direccion : null,
            'localidad' => $localidad,
            'latitud' => $latitud,
            'longitud' => $longitud,
            'activa' => $activa,
        ];
    }

    private function assertUnique(int $tenantId, string $nombre, string $localidad, ?int $excludeId = null): void {
        $sql = "SELECT COUNT(*) FROM escuelas_votacion WHERE organizacion_id = ? AND nombre = ? AND localidad = ?";
        $params = [$tenantId, $nombre, $localidad];
        if ($excludeId !== null) {
            $sql .= " AND id <> ?";
            $params[] = $excludeId;
        }
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        if ((int)$stmt->fetchColumn() > 0) {
            throw new \DomainException('Ya existe una escuela con ese nombre en esa localidad.');
        }
    }

    /**
     * Create a new school for the active tenant.
     */
    public function create(array $data): int {
        $tenantId = $this->enforceTenantContext();
        $clean = $this->validatePayload($data);
        $this->assertUnique($tenantId, $clean['nombre'], $clean['localidad']);

        $stmt = $this->db->prepare("
            INSERT INTO escuelas_votacion (organizacion_id, nombre, direccion, localidad, latitud, longitud, activa)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $tenantId,
            $clean['nombre'],
            $clean['direccion'],
            $clean['localidad'],
            $clean['latitud'],
            $clean['longitud'],
            $clean['activa'],
        ]);

        return (int)$this->db->lastInsertId();
    }

    /**
     * Update an existing school belonging to the active tenant.
     */
    public function update(int $id, array $data): bool {
        $tenantId = $this->enforceTenantContext();
        $existing = $this->findById($id);
        if (!$existing) {
            throw new \DomainException('La escuela no existe o no pertenece a su organización.');
        }

        $clean = $this->validatePayload($data);
        $this->assertUnique($tenantId, $clean['nombre'], $clean['localidad'], $id);

        $stmt = $this->db->prepare("
            UPDATE escuelas_votacion
            SET nombre = ?, direccion = ?, localidad = ?, latitud = ?, longitud = ?, activa = ?
            WHERE id = ? AND organizacion_id = ?
        ");
        return $stmt->execute([
            $clean['nombre'],
            $clean['direccion'],
            $clean['localidad'],
            $clean['latitud'],
            $clean['longitud'],
            $clean['activa'],
            $id,
            $tenantId,
        ]);
    }

    /**
     * Delete a school belonging to the active tenant.
     */
    public function delete(int $id): bool {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("DELETE FROM escuelas_votacion WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$id, $tenantId]);
        return $stmt->rowCount() > 0;
    }
}
