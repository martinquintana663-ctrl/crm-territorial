<?php

namespace App\Modules\Territory\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;

class BarrioRepository extends BaseRepository {
    protected string $table = 'barrios';
    protected bool $isTenantTable = false;

    /**
     * Search for barrios matching name.
     */
    public function searchByName(string $query): array {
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
     * Find a single barrio by exact name and locality (case insensitive).
     */
    public function findByNameAndLocalidad(string $nombre, string $localidad): ?array {
        $stmt = $this->db->prepare("
            SELECT * FROM barrios 
            WHERE LOWER(nombre) = LOWER(?) AND LOWER(localidad) = LOWER(?) 
            LIMIT 1
        ");
        $stmt->execute([$nombre, $localidad]);
        return $stmt->fetch() ?: null;
    }

    /**
     * Create a new global barrio and return its ID.
     */
    public function create(string $nombre, string $localidad): int {
        $stmt = $this->db->prepare("
            INSERT INTO barrios (nombre, localidad) 
            VALUES (?, ?)
        ");
        $stmt->execute([$nombre, $localidad]);
        return (int)$this->db->lastInsertId();
    }
}
