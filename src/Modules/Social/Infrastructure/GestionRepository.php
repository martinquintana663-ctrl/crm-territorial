<?php

namespace App\Modules\Social\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use Exception;

class GestionRepository extends BaseRepository {
    protected string $table = 'gestiones';
    protected bool $isTenantTable = true;

    /**
     * List all assistance requests (gestiones) for a specific citizen under organization context.
     */
    public function listarPorPersona(int $personaId): array {
        $tenantId = $this->enforceTenantContext();

        // Verify the persona belongs to this organization
        $stmtCheck = $this->db->prepare("SELECT organizacion_id FROM personas WHERE id = ?");
        $stmtCheck->execute([$personaId]);
        $orgId = $stmtCheck->fetchColumn();

        if ($orgId === false || (int)$orgId !== $tenantId) {
            return [];
        }

        $stmt = $this->db->prepare("
            SELECT 
                g.id, 
                g.tipo_gestion_id, 
                g.estado_id, 
                g.descripcion, 
                g.fecha_gestion,
                tg.nombre AS tipo_nombre,
                eg.nombre AS estado_nombre,
                CONCAT(u.nombre, ' ', u.apellido) AS usuario_nombre
            FROM gestiones g
            INNER JOIN tipos_gestion tg ON g.tipo_gestion_id = tg.id AND (tg.organizacion_id IS NULL OR tg.organizacion_id = g.organizacion_id)
            INNER JOIN estados_gestion eg ON g.estado_id = eg.id
            LEFT JOIN usuarios u ON g.usuario_id = u.id AND u.organizacion_id = g.organizacion_id
            WHERE g.persona_id = ? AND g.organizacion_id = ?
            ORDER BY g.fecha_gestion DESC
        ");
        $stmt->execute([$personaId, $tenantId]);
        return $stmt->fetchAll();
    }

    /**
     * Create a new assistance request (gestión).
     */
    public function crear(int $personaId, int $tipoGestionId, string $descripcion, int $usuarioId): bool {
        $tenantId = $this->enforceTenantContext();

        // 1. Verify persona belongs to this organization
        $stmtCheck = $this->db->prepare("SELECT organizacion_id FROM personas WHERE id = ?");
        $stmtCheck->execute([$personaId]);
        $orgId = $stmtCheck->fetchColumn();

        if ($orgId === false || (int)$orgId !== $tenantId) {
            throw new \DomainException("La persona seleccionada no pertenece a la organización.");
        }

        // 2. Validate tipo_gestion exists and is global or belongs to this organization
        $stmtCheckType = $this->db->prepare("SELECT COUNT(*) FROM tipos_gestion WHERE id = ? AND (organizacion_id IS NULL OR organizacion_id = ?)");
        $stmtCheckType->execute([$tipoGestionId, $tenantId]);
        if ((int)$stmtCheckType->fetchColumn() === 0) {
            throw new \InvalidArgumentException("El tipo de gestión seleccionado no existe o no pertenece a la organización.");
        }

        // 3. Insert new request (default state: 1 = 'Pendiente')
        $stmt = $this->db->prepare("
            INSERT INTO gestiones (organizacion_id, persona_id, tipo_gestion_id, estado_id, usuario_id, descripcion, fecha_gestion)
            VALUES (?, ?, ?, 1, ?, ?, NOW())
        ");
        return $stmt->execute([
            $tenantId,
            $personaId,
            $tipoGestionId,
            $usuarioId,
            $descripcion
        ]);
    }

    /**
     * List all assistance requests (gestiones) for the current organization.
     */
    public function listarTodas(): array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT 
                g.id, 
                g.persona_id,
                g.tipo_gestion_id, 
                g.estado_id, 
                g.descripcion, 
                g.fecha_gestion,
                p.nombre AS persona_nombre,
                p.apellido AS persona_apellido,
                p.dni AS persona_dni,
                p.telefono AS persona_telefono,
                tg.nombre AS tipo_nombre,
                eg.nombre AS estado_nombre,
                CONCAT(u.nombre, ' ', u.apellido) AS usuario_nombre
            FROM gestiones g
            INNER JOIN personas p ON g.persona_id = p.id AND p.organizacion_id = g.organizacion_id
            INNER JOIN tipos_gestion tg ON g.tipo_gestion_id = tg.id AND (tg.organizacion_id IS NULL OR tg.organizacion_id = g.organizacion_id)
            INNER JOIN estados_gestion eg ON g.estado_id = eg.id
            LEFT JOIN usuarios u ON g.usuario_id = u.id AND u.organizacion_id = g.organizacion_id
            WHERE g.organizacion_id = ?
            ORDER BY g.fecha_gestion DESC
        ");
        $stmt->execute([$tenantId]);
        return $stmt->fetchAll();
    }

    /**
     * Update the state of an assistance request (gestión).
     */
    public function actualizarEstado(int $id, int $estadoId): bool {
        $tenantId = $this->enforceTenantContext();

        // Verify the gestion belongs to this organization
        $stmtCheck = $this->db->prepare("SELECT COUNT(*) FROM gestiones WHERE id = ? AND organizacion_id = ?");
        $stmtCheck->execute([$id, $tenantId]);
        if ((int)$stmtCheck->fetchColumn() === 0) {
            throw new \DomainException("La gestión seleccionada no existe o no pertenece a la organización.");
        }

        // Verify state exists
        $stmtCheckState = $this->db->prepare("SELECT COUNT(*) FROM estados_gestion WHERE id = ?");
        $stmtCheckState->execute([$estadoId]);
        if ((int)$stmtCheckState->fetchColumn() === 0) {
            throw new \InvalidArgumentException("El estado de gestión seleccionado no existe.");
        }

        $stmt = $this->db->prepare("UPDATE gestiones SET estado_id = ?, updated_at = NOW() WHERE id = ? AND organizacion_id = ?");
        return $stmt->execute([$estadoId, $id, $tenantId]);
    }

    /**
     * Get detailed information for a specific gestion, including notes and files.
     */
    public function obtenerDetalle(int $id): array {
        $tenantId = $this->enforceTenantContext();

        // 1. Get Gestion Info
        $stmt = $this->db->prepare("
            SELECT 
                g.id, 
                g.persona_id,
                g.tipo_gestion_id, 
                g.estado_id, 
                g.descripcion, 
                g.fecha_gestion,
                g.created_at,
                p.nombre AS persona_nombre,
                p.apellido AS persona_apellido,
                p.dni AS persona_dni,
                p.telefono AS persona_telefono,
                tg.nombre AS tipo_nombre,
                tg.plantilla_nota_pedido,
                eg.nombre AS estado_nombre,
                CONCAT(u.nombre, ' ', u.apellido) AS usuario_nombre
            FROM gestiones g
            INNER JOIN personas p ON g.persona_id = p.id AND p.organizacion_id = g.organizacion_id
            INNER JOIN tipos_gestion tg ON g.tipo_gestion_id = tg.id AND (tg.organizacion_id IS NULL OR tg.organizacion_id = g.organizacion_id)
            INNER JOIN estados_gestion eg ON g.estado_id = eg.id
            LEFT JOIN usuarios u ON g.usuario_id = u.id AND u.organizacion_id = g.organizacion_id
            WHERE g.id = ? AND g.organizacion_id = ?
        ");
        $stmt->execute([$id, $tenantId]);
        $gestion = $stmt->fetch();

        if (!$gestion) {
            throw new \DomainException("La gestión seleccionada no existe o no pertenece a la organización.");
        }

        // 2. Get Notes
        $stmtNotas = $this->db->prepare("
            SELECT n.id, n.nota, n.created_at, CONCAT(u.nombre, ' ', u.apellido) AS usuario_nombre
            FROM notas_gestion n
            INNER JOIN usuarios u ON n.usuario_id = u.id AND u.organizacion_id = n.organizacion_id
            WHERE n.gestion_id = ? AND n.organizacion_id = ?
            ORDER BY n.created_at DESC
        ");
        $stmtNotas->execute([$id, $tenantId]);
        $notas = $stmtNotas->fetchAll();

        // 3. Get Files
        $stmtArchivos = $this->db->prepare("
            SELECT id, nombre_original, tamanio, tipo_mime, created_at
            FROM archivos_gestion
            WHERE gestion_id = ? AND organizacion_id = ?
            ORDER BY created_at DESC
        ");
        $stmtArchivos->execute([$id, $tenantId]);
        $archivos = $stmtArchivos->fetchAll();

        return [
            'gestion' => $gestion,
            'notas' => $notas,
            'archivos' => $archivos
        ];
    }

    /**
     * Create a note for a gestion.
     */
    public function crearNota(int $gestionId, int $usuarioId, string $nota): bool {
        $tenantId = $this->enforceTenantContext();

        // Verify the gestion belongs to this organization
        $stmtCheck = $this->db->prepare("SELECT COUNT(*) FROM gestiones WHERE id = ? AND organizacion_id = ?");
        $stmtCheck->execute([$gestionId, $tenantId]);
        if ((int)$stmtCheck->fetchColumn() === 0) {
            throw new \DomainException("La gestión seleccionada no existe o no pertenece a la organización.");
        }

        $stmt = $this->db->prepare("
            INSERT INTO notas_gestion (organizacion_id, gestion_id, usuario_id, nota)
            VALUES (?, ?, ?, ?)
        ");
        return $stmt->execute([$tenantId, $gestionId, $usuarioId, $nota]);
    }

    /**
     * Check whether a gestion exists and belongs to the active organization.
     */
    public function belongsToTenant(int $gestionId): bool {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("SELECT COUNT(*) FROM gestiones WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$gestionId, $tenantId]);
        return (int)$stmt->fetchColumn() > 0;
    }

    /**
     * Register a file for a gestion.
     */
    public function registrarArchivo(int $gestionId, int $usuarioId, string $nombreOriginal, string $ruta, int $tamanio, string $tipoMime): int {
        $tenantId = $this->enforceTenantContext();

        if (!$this->belongsToTenant($gestionId)) {
            throw new \DomainException("La gestión seleccionada no existe o no pertenece a la organización.");
        }

        $stmt = $this->db->prepare("
            INSERT INTO archivos_gestion (organizacion_id, gestion_id, usuario_id, nombre_original, ruta_almacenamiento, tamanio, tipo_mime)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([$tenantId, $gestionId, $usuarioId, $nombreOriginal, $ruta, $tamanio, $tipoMime]);
        
        return (int)$this->db->lastInsertId();
    }

    /**
     * Get a file record.
     */
    public function obtenerArchivo(int $archivoId): ?array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("SELECT * FROM archivos_gestion WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$archivoId, $tenantId]);
        $result = $stmt->fetch();
        return $result ?: null;
    }
}

