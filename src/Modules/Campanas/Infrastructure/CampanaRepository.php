<?php

namespace App\Modules\Campanas\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;

class CampanaRepository extends BaseRepository {
    protected string $table = 'campanas';
    protected bool $isTenantTable = true;

    /**
     * Require a valid positive tenant ID (fail-closed if tenant context is missing or 0).
     */
    private function requireTenantId(): int {
        $tenantId = $this->enforceTenantContext();
        if ($tenantId <= 0) {
            throw new \DomainException('Recurso no encontrado.');
        }
        return $tenantId;
    }

    /**
     * Verify that a campaign exists and belongs to the active organization.
     */
    private function assertCampanaOwnership(int $campanaId, int $tenantId, bool $forUpdate = false): void {
        if ($campanaId <= 0) {
            throw new \DomainException('Recurso no encontrado.');
        }

        $lockClause = ($forUpdate && $this->db->getAttribute(\PDO::ATTR_DRIVER_NAME) !== 'sqlite')
            ? ' FOR UPDATE'
            : '';

        $stmt = $this->db->prepare("SELECT id FROM campanas WHERE id = ? AND organizacion_id = ?{$lockClause}");
        $stmt->execute([$campanaId, $tenantId]);
        if (!$stmt->fetchColumn()) {
            throw new \DomainException('Recurso no encontrado.');
        }
    }

    /**
     * Verify that a user belongs to the active organization (or is the acting SuperAdmin).
     */
    private function assertUsuarioOwnership(int $usuarioId, int $tenantId): void {
        if ($usuarioId <= 0) {
            throw new \InvalidArgumentException('Usuario inválido.');
        }

        if (TenantContext::isSuperAdmin() && $usuarioId === TenantContext::getCurrentUserId()) {
            return;
        }

        $stmt = $this->db->prepare("SELECT id FROM usuarios WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$usuarioId, $tenantId]);
        if (!$stmt->fetchColumn()) {
            throw new \DomainException('Recurso no encontrado.');
        }
    }

    /**
     * Verify that a persona belongs to the active organization.
     */
    private function assertPersonaOwnership(int $personaId, int $tenantId): void {
        if ($personaId <= 0) {
            throw new \InvalidArgumentException('Persona inválida.');
        }

        $stmt = $this->db->prepare("SELECT id FROM personas WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$personaId, $tenantId]);
        if (!$stmt->fetchColumn()) {
            throw new \DomainException('Recurso no encontrado.');
        }
    }

    /**
     * List all campaigns for the active organization.
     */
    public function listarTodas(): array {
        $tenantId = $this->requireTenantId();
        $stmt = $this->db->prepare("
            SELECT c.*, CONCAT(u.nombre, ' ', u.apellido) AS responsable_nombre,
                   (SELECT COUNT(*) FROM campanas_equipos WHERE campana_id = c.id) AS total_equipo,
                   (SELECT COUNT(*) FROM campanas_objetivos WHERE campana_id = c.id) AS total_objetivos,
                   (SELECT COUNT(*) FROM campanas_actividades WHERE campana_id = c.id) AS total_actividades
            FROM campanas c
            INNER JOIN usuarios u ON c.usuario_id = u.id AND u.organizacion_id = ?
            WHERE c.organizacion_id = ?
            ORDER BY c.created_at DESC
        ");
        $stmt->execute([$tenantId, $tenantId]);
        return $stmt->fetchAll(\PDO::FETCH_ASSOC);
    }

    /**
     * Create a new campaign with objectives, segments, and teams in a transaction.
     */
    public function crear(array $data): int {
        $tenantId = $this->requireTenantId();

        $usuarioId = (int)($data['usuario_id'] ?? 0);
        $campanaPadreId = !empty($data['campana_padre_id']) ? (int)$data['campana_padre_id'] : null;

        $verifiedUsers = [];
        $this->assertUsuarioOwnership($usuarioId, $tenantId);
        $verifiedUsers[$usuarioId] = true;

        if ($campanaPadreId !== null) {
            $this->assertCampanaOwnership($campanaPadreId, $tenantId);
        }

        $objetivos = is_array($data['objetivos'] ?? null) ? $data['objetivos'] : [];
        foreach ($objetivos as $obj) {
            if (!empty($obj['responsable_id'])) {
                $respId = (int)$obj['responsable_id'];
                if (!isset($verifiedUsers[$respId])) {
                    $this->assertUsuarioOwnership($respId, $tenantId);
                    $verifiedUsers[$respId] = true;
                }
            }
        }

        $equipos = is_array($data['equipos'] ?? null) ? $data['equipos'] : [];
        foreach ($equipos as $eq) {
            $eqUserId = (int)($eq['usuario_id'] ?? 0);
            if (!isset($verifiedUsers[$eqUserId])) {
                $this->assertUsuarioOwnership($eqUserId, $tenantId);
                $verifiedUsers[$eqUserId] = true;
            }
        }

        $this->db->beginTransaction();

        try {
            // 1. Insert Cabecera
            $stmt = $this->db->prepare("
                INSERT INTO campanas (organizacion_id, nombre, descripcion, estado, fecha_inicio, fecha_fin, usuario_id, campana_padre_id, color_id, observaciones)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $stmt->execute([
                $tenantId,
                $data['nombre'],
                $data['descripcion'] ?? null,
                $data['estado'] ?? 'planificacion',
                !empty($data['fecha_inicio']) ? $data['fecha_inicio'] : null,
                !empty($data['fecha_fin']) ? $data['fecha_fin'] : null,
                $usuarioId,
                $campanaPadreId,
                $data['color_id'] ?? '#6366f1',
                $data['observaciones'] ?? null
            ]);
            $campanaId = (int)$this->db->lastInsertId();

            // 2. Insert Objetivos
            if (!empty($objetivos)) {
                $stmtObj = $this->db->prepare("
                    INSERT INTO campanas_objetivos (campana_id, tipo, nombre, meta_numerica, avance_numerico, fecha_limite, usuario_id, estado)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ");
                foreach ($objetivos as $obj) {
                    $stmtObj->execute([
                        $campanaId,
                        $obj['tipo'],
                        $obj['nombre'],
                        (int)$obj['meta_numerica'],
                        (int)($obj['avance_numerico'] ?? 0),
                        !empty($obj['fecha_limite']) ? $obj['fecha_limite'] : null,
                        !empty($obj['responsable_id']) ? (int)$obj['responsable_id'] : null,
                        $obj['estado'] ?? 'pendiente'
                    ]);
                }
            }

            // 3. Insert Segmentos
            if (!empty($data['segmentos'])) {
                $stmtSeg = $this->db->prepare("
                    INSERT INTO campanas_segmentos (campana_id, filtro_tipo, campo, valor)
                    VALUES (?, ?, ?, ?)
                ");
                foreach ($data['segmentos'] as $seg) {
                    $stmtSeg->execute([
                        $campanaId,
                        $seg['filtro_tipo'],
                        $seg['campo'],
                        $seg['valor']
                    ]);
                }
            }

            // 4. Insert Equipos
            if (!empty($equipos)) {
                $stmtEq = $this->db->prepare("
                    INSERT INTO campanas_equipos (campana_id, usuario_id, rol_campana)
                    VALUES (?, ?, ?)
                ");
                foreach ($equipos as $eq) {
                    $stmtEq->execute([
                        $campanaId,
                        (int)$eq['usuario_id'],
                        $eq['rol_campana']
                    ]);
                }
            }

            $this->db->commit();
            return $campanaId;
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Update an existing campaign.
     */
    public function actualizar(int $id, array $data): bool {
        $tenantId = $this->requireTenantId();

        $usuarioId = (int)($data['usuario_id'] ?? 0);
        $campanaPadreId = !empty($data['campana_padre_id']) ? (int)$data['campana_padre_id'] : null;

        if ($campanaPadreId !== null && $campanaPadreId === $id) {
            throw new \InvalidArgumentException('Una campaña no puede ser su propia campaña padre.');
        }

        $verifiedUsers = [];
        $this->assertUsuarioOwnership($usuarioId, $tenantId);
        $verifiedUsers[$usuarioId] = true;

        if ($campanaPadreId !== null) {
            $this->assertCampanaOwnership($campanaPadreId, $tenantId);
        }

        $objetivos = is_array($data['objetivos'] ?? null) ? $data['objetivos'] : [];
        foreach ($objetivos as $obj) {
            if (!empty($obj['responsable_id'])) {
                $respId = (int)$obj['responsable_id'];
                if (!isset($verifiedUsers[$respId])) {
                    $this->assertUsuarioOwnership($respId, $tenantId);
                    $verifiedUsers[$respId] = true;
                }
            }
        }

        $equipos = is_array($data['equipos'] ?? null) ? $data['equipos'] : [];
        foreach ($equipos as $eq) {
            $eqUserId = (int)($eq['usuario_id'] ?? 0);
            if (!isset($verifiedUsers[$eqUserId])) {
                $this->assertUsuarioOwnership($eqUserId, $tenantId);
                $verifiedUsers[$eqUserId] = true;
            }
        }

        $this->db->beginTransaction();

        try {
            // 0. Lock and verify campaign ownership before mutating any child table
            $this->assertCampanaOwnership($id, $tenantId, true);

            // 1. Update Cabecera
            $stmt = $this->db->prepare("
                UPDATE campanas 
                SET nombre = ?, descripcion = ?, estado = ?, fecha_inicio = ?, fecha_fin = ?, usuario_id = ?, campana_padre_id = ?, color_id = ?, observaciones = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmt->execute([
                $data['nombre'],
                $data['descripcion'] ?? null,
                $data['estado'] ?? 'planificacion',
                !empty($data['fecha_inicio']) ? $data['fecha_inicio'] : null,
                !empty($data['fecha_fin']) ? $data['fecha_fin'] : null,
                $usuarioId,
                $campanaPadreId,
                $data['color_id'] ?? '#6366f1',
                $data['observaciones'] ?? null,
                $id,
                $tenantId
            ]);

            // 2. Clear and Insert Objetivos
            $stmtDelObj = $this->db->prepare("DELETE FROM campanas_objetivos WHERE campana_id = ?");
            $stmtDelObj->execute([$id]);
            if (!empty($objetivos)) {
                $stmtObj = $this->db->prepare("
                    INSERT INTO campanas_objetivos (campana_id, tipo, nombre, meta_numerica, avance_numerico, fecha_limite, usuario_id, estado)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ");
                foreach ($objetivos as $obj) {
                    $stmtObj->execute([
                        $id,
                        $obj['tipo'],
                        $obj['nombre'],
                        (int)$obj['meta_numerica'],
                        (int)($obj['avance_numerico'] ?? 0),
                        !empty($obj['fecha_limite']) ? $obj['fecha_limite'] : null,
                        !empty($obj['responsable_id']) ? (int)$obj['responsable_id'] : null,
                        $obj['estado'] ?? 'pendiente'
                    ]);
                }
            }

            // 3. Clear and Insert Segmentos
            $stmtDelSeg = $this->db->prepare("DELETE FROM campanas_segmentos WHERE campana_id = ?");
            $stmtDelSeg->execute([$id]);
            if (!empty($data['segmentos'])) {
                $stmtSeg = $this->db->prepare("
                    INSERT INTO campanas_segmentos (campana_id, filtro_tipo, campo, valor)
                    VALUES (?, ?, ?, ?)
                ");
                foreach ($data['segmentos'] as $seg) {
                    $stmtSeg->execute([
                        $id,
                        $seg['filtro_tipo'],
                        $seg['campo'],
                        $seg['valor']
                    ]);
                }
            }

            // 4. Clear and Insert Equipos
            $stmtDelEq = $this->db->prepare("DELETE FROM campanas_equipos WHERE campana_id = ?");
            $stmtDelEq->execute([$id]);
            if (!empty($equipos)) {
                $stmtEq = $this->db->prepare("
                    INSERT INTO campanas_equipos (campana_id, usuario_id, rol_campana)
                    VALUES (?, ?, ?)
                ");
                foreach ($equipos as $eq) {
                    $stmtEq->execute([
                        $id,
                        (int)$eq['usuario_id'],
                        $eq['rol_campana']
                    ]);
                }
            }

            $this->db->commit();
            return true;
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Get detail of a campaign.
     */
    public function obtenerDetalle(int $id): ?array {
        $tenantId = $this->requireTenantId();

        $stmt = $this->db->prepare("SELECT * FROM campanas WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$id, $tenantId]);
        $campana = $stmt->fetch(\PDO::FETCH_ASSOC);

        if (!$campana) {
            return null;
        }

        // Get Objectives
        $stmtObj = $this->db->prepare("
            SELECT co.*, CONCAT(u.nombre, ' ', u.apellido) AS responsable_nombre
            FROM campanas_objetivos co
            LEFT JOIN usuarios u ON co.usuario_id = u.id AND u.organizacion_id = ?
            WHERE co.campana_id = ?
        ");
        $stmtObj->execute([$tenantId, $id]);
        $campana['objetivos'] = $stmtObj->fetchAll(\PDO::FETCH_ASSOC);

        // Get Segments
        $stmtSeg = $this->db->prepare("SELECT * FROM campanas_segmentos WHERE campana_id = ?");
        $stmtSeg->execute([$id]);
        $campana['segmentos'] = $stmtSeg->fetchAll(\PDO::FETCH_ASSOC);

        // Get Team
        $stmtEq = $this->db->prepare("
            SELECT ce.*, u.nombre, u.apellido, u.email, u.estado AS usuario_estado,
                   (SELECT COUNT(*) FROM campanas_actividades WHERE campana_id = ce.campana_id AND usuario_id = ce.usuario_id) AS cant_actividades
            FROM campanas_equipos ce
            INNER JOIN usuarios u ON ce.usuario_id = u.id AND u.organizacion_id = ?
            WHERE ce.campana_id = ?
        ");
        $stmtEq->execute([$tenantId, $id]);
        $campana['equipos'] = $stmtEq->fetchAll(\PDO::FETCH_ASSOC);

        return $campana;
    }

    /**
     * Register a campaign field activity.
     */
    public function registrarActividad(int $campanaId, array $data): int {
        $tenantId = $this->requireTenantId();
        $usuarioId = (int)($data['usuario_id'] ?? 0);

        $this->assertCampanaOwnership($campanaId, $tenantId);
        $this->assertUsuarioOwnership($usuarioId, $tenantId);

        $stmt = $this->db->prepare("
            INSERT INTO campanas_actividades (campana_id, tipo, fecha, hora, lugar, usuario_id, descripcion, resultado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $campanaId,
            $data['tipo'],
            $data['fecha'],
            !empty($data['hora']) ? $data['hora'] : null,
            $data['lugar'] ?? null,
            $usuarioId,
            $data['descripcion'] ?? null,
            $data['resultado'] ?? null
        ]);
        return (int)$this->db->lastInsertId();
    }

    /**
     * Register a contact outcome.
     */
    public function registrarContacto(int $campanaId, array $data): int {
        $tenantId = $this->requireTenantId();
        $personaId = (int)($data['persona_id'] ?? 0);
        $usuarioId = (int)($data['usuario_id'] ?? 0);

        $this->assertCampanaOwnership($campanaId, $tenantId);
        $this->assertPersonaOwnership($personaId, $tenantId);
        $this->assertUsuarioOwnership($usuarioId, $tenantId);

        $stmt = $this->db->prepare("
            INSERT INTO campanas_contactos (campana_id, persona_id, usuario_id, medio, resultado, voto_comprometido, observacion)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $campanaId,
            $personaId,
            $usuarioId,
            $data['medio'],
            $data['resultado'],
            $data['voto_comprometido'] ?? 'indeciso',
            $data['observacion'] ?? null
        ]);
        return (int)$this->db->lastInsertId();
    }

    /**
     * Get dashboard metrics in real-time.
     */
    public function obtenerMétricasDashboard(int $campanaId): array {
        $tenantId = $this->requireTenantId();
        $this->assertCampanaOwnership($campanaId, $tenantId);

        $stmtCampEstado = $this->db->prepare("SELECT estado FROM campanas WHERE id = ? AND organizacion_id = ?");
        $stmtCampEstado->execute([$campanaId, $tenantId]);
        $campEstado = (string)$stmtCampEstado->fetchColumn();
        $bajaFilter = ($campEstado !== 'finalizada') ? " AND p.estado_padron <> 'baja_padron'" : '';

        // 1. Total Contactos Realizados
        $stmtCont = $this->db->prepare("
            SELECT COUNT(*)
            FROM campanas_contactos cc
            INNER JOIN personas p ON cc.persona_id = p.id AND p.organizacion_id = ?
            WHERE cc.campana_id = ?{$bajaFilter}
        ");
        $stmtCont->execute([$tenantId, $campanaId]);
        $totalContactos = (int)$stmtCont->fetchColumn();

        // 2. Votos Comprometidos breakdown
        $stmtVotos = $this->db->prepare("
            SELECT cc.voto_comprometido, COUNT(*) AS cantidad
            FROM campanas_contactos cc
            INNER JOIN personas p ON cc.persona_id = p.id AND p.organizacion_id = ?
            WHERE cc.campana_id = ?{$bajaFilter}
            GROUP BY cc.voto_comprometido
        ");
        $stmtVotos->execute([$tenantId, $campanaId]);
        $votosBreakdown = $stmtVotos->fetchAll(\PDO::FETCH_ASSOC);

        // 3. Cobertura de Barrios (linked citizens' neighborhoods)
        $stmtBarrios = $this->db->prepare("
            SELECT b.nombre AS barrio_nombre, COUNT(DISTINCT cc.persona_id) AS total_alcanzados
            FROM campanas_contactos cc
            INNER JOIN personas p ON cc.persona_id = p.id AND p.organizacion_id = ?
            INNER JOIN domicilios d ON d.persona_id = p.id
            INNER JOIN barrios b ON d.barrio_id = b.id
            WHERE cc.campana_id = ?{$bajaFilter}
            GROUP BY b.nombre
            ORDER BY total_alcanzados DESC
        ");
        $stmtBarrios->execute([$tenantId, $campanaId]);
        $barriosDist = $stmtBarrios->fetchAll(\PDO::FETCH_ASSOC);

        // 4. Actividades por Tipo
        $stmtAct = $this->db->prepare("
            SELECT tipo, COUNT(*) AS cantidad
            FROM campanas_actividades
            WHERE campana_id = ?
            GROUP BY tipo
        ");
        $stmtAct->execute([$campanaId]);
        $actividadesBreakdown = $stmtAct->fetchAll(\PDO::FETCH_ASSOC);

        // 5. Rendimiento de Referentes/Militantes
        $stmtRend = $this->db->prepare("
            SELECT u.nombre, u.apellido, COUNT(cc.id) AS contactos_realizados
            FROM campanas_contactos cc
            INNER JOIN usuarios u ON cc.usuario_id = u.id AND u.organizacion_id = ?
            INNER JOIN personas p ON cc.persona_id = p.id AND p.organizacion_id = ?
            WHERE cc.campana_id = ?{$bajaFilter}
            GROUP BY u.id, u.nombre, u.apellido
            ORDER BY contactos_realizados DESC
            LIMIT 10
        ");
        $stmtRend->execute([$tenantId, $tenantId, $campanaId]);
        $militantesRend = $stmtRend->fetchAll(\PDO::FETCH_ASSOC);

        // 6. Actividades Recientes
        $stmtRec = $this->db->prepare("
            SELECT ca.*, CONCAT(u.nombre, ' ', u.apellido) AS responsable_nombre
            FROM campanas_actividades ca
            INNER JOIN usuarios u ON ca.usuario_id = u.id AND u.organizacion_id = ?
            WHERE ca.campana_id = ?
            ORDER BY ca.fecha DESC, ca.created_at DESC
            LIMIT 10
        ");
        $stmtRec->execute([$tenantId, $campanaId]);
        $recientesAct = $stmtRec->fetchAll(\PDO::FETCH_ASSOC);

        // 7. Contactos Recientes
        $stmtContRec = $this->db->prepare("
            SELECT cc.*, 
                   CONCAT(u.nombre, ' ', u.apellido) AS responsable_nombre, 
                   CONCAT(p.nombre, ' ', p.apellido) AS persona_nombre, 
                   p.dni, p.telefono, p.fecha_nacimiento, p.circuito_votacion, p.escuela_votacion, p.estado_padron,
                   d.calle, d.numero, b.nombre AS barrio_nombre
            FROM campanas_contactos cc
            INNER JOIN usuarios u ON cc.usuario_id = u.id AND u.organizacion_id = ?
            INNER JOIN personas p ON cc.persona_id = p.id AND p.organizacion_id = ?
            LEFT JOIN domicilios d ON d.persona_id = p.id
            LEFT JOIN barrios b ON d.barrio_id = b.id
            WHERE cc.campana_id = ?
            ORDER BY cc.created_at DESC
            LIMIT 15
        ");
        $stmtContRec->execute([$tenantId, $tenantId, $campanaId]);
        $contactosRecientes = $stmtContRec->fetchAll(\PDO::FETCH_ASSOC);

        return [
            'total_contactos' => $totalContactos,
            'votos_comprometidos' => $votosBreakdown,
            'distribucion_barrios' => $barriosDist,
            'actividades_resumen' => $actividadesBreakdown,
            'rendimiento_militantes' => $militantesRend,
            'actividades_recientes' => $recientesAct,
            'contactos_recientes' => $contactosRecientes
        ];
    }

    /**
     * Get historical variance / comparative.
     */
    public function obtenerComparativa(int $campanaId, ?int $campanaAnteriorId = null): array {
        $tenantId = $this->requireTenantId();

        // Verify ownership of primary campaign before any lookup
        $this->assertCampanaOwnership($campanaId, $tenantId);

        // If no target comparison campaign, guess the latest finalized one in the same org
        if ($campanaAnteriorId === null) {
            $stmtPrev = $this->db->prepare("
                SELECT id FROM campanas 
                WHERE organizacion_id = ? AND estado = 'finalizada' AND id != ?
                ORDER BY created_at DESC LIMIT 1
            ");
            $stmtPrev->execute([$tenantId, $campanaId]);
            $prevId = $stmtPrev->fetchColumn();
            $campanaAnteriorId = $prevId ? (int)$prevId : null;
        } else {
            $this->assertCampanaOwnership($campanaAnteriorId, $tenantId);
        }

        $c1Stats = $this->obtenerMétricasDashboard($campanaId);
        $c2Stats = $campanaAnteriorId ? $this->obtenerMétricasDashboard($campanaAnteriorId) : null;

        // Get titles scoped by organizacion_id
        $stmtTitle1 = $this->db->prepare("SELECT nombre FROM campanas WHERE id = ? AND organizacion_id = ?");
        $stmtTitle1->execute([$campanaId, $tenantId]);
        $t1 = $stmtTitle1->fetchColumn();

        $t2 = 'Ninguna';
        if ($campanaAnteriorId) {
            $stmtTitle2 = $this->db->prepare("SELECT nombre FROM campanas WHERE id = ? AND organizacion_id = ?");
            $stmtTitle2->execute([$campanaAnteriorId, $tenantId]);
            $t2 = $stmtTitle2->fetchColumn();
        }

        return [
            'campana_actual_titulo' => $t1,
            'campana_comparada_titulo' => $t2,
            'stats_actual' => $c1Stats,
            'stats_anterior' => $c2Stats
        ];
    }

    /**
     * Objectives Management
     */
    public function agregarObjetivo(int $campanaId, array $data): int {
        $tenantId = $this->requireTenantId();
        $this->assertCampanaOwnership($campanaId, $tenantId);

        $responsableId = !empty($data['responsable_id']) ? (int)$data['responsable_id'] : null;
        if ($responsableId !== null) {
            $this->assertUsuarioOwnership($responsableId, $tenantId);
        }

        $stmt = $this->db->prepare("
            INSERT INTO campanas_objetivos (campana_id, tipo, nombre, meta_numerica, avance_numerico, fecha_limite, usuario_id, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $campanaId,
            $data['tipo'],
            $data['nombre'],
            (int)($data['meta_numerica'] ?? 0),
            (int)($data['avance_numerico'] ?? 0),
            !empty($data['fecha_limite']) ? $data['fecha_limite'] : null,
            $responsableId,
            $data['estado'] ?? 'pendiente'
        ]);
        return (int)$this->db->lastInsertId();
    }

    public function actualizarObjetivo(int $campanaId, int $objId, array $data): bool {
        $tenantId = $this->requireTenantId();
        $this->assertCampanaOwnership($campanaId, $tenantId);

        $stmtExists = $this->db->prepare("SELECT id FROM campanas_objetivos WHERE id = ? AND campana_id = ?");
        $stmtExists->execute([$objId, $campanaId]);
        if (!$stmtExists->fetchColumn()) {
            throw new \DomainException('Recurso no encontrado.');
        }

        $responsableId = !empty($data['responsable_id']) ? (int)$data['responsable_id'] : null;
        if ($responsableId !== null) {
            $this->assertUsuarioOwnership($responsableId, $tenantId);
        }

        $stmt = $this->db->prepare("
            UPDATE campanas_objetivos 
            SET tipo = ?, nombre = ?, meta_numerica = ?, avance_numerico = ?, fecha_limite = ?, usuario_id = ?, estado = ?
            WHERE id = ? AND campana_id = ?
        ");
        return $stmt->execute([
            $data['tipo'],
            $data['nombre'],
            (int)($data['meta_numerica'] ?? 0),
            (int)($data['avance_numerico'] ?? 0),
            !empty($data['fecha_limite']) ? $data['fecha_limite'] : null,
            $responsableId,
            $data['estado'] ?? 'pendiente',
            $objId,
            $campanaId
        ]);
    }

    public function eliminarObjetivo(int $campanaId, int $objId): bool {
        $tenantId = $this->requireTenantId();
        $this->assertCampanaOwnership($campanaId, $tenantId);

        $stmt = $this->db->prepare("DELETE FROM campanas_objetivos WHERE id = ? AND campana_id = ?");
        $stmt->execute([$objId, $campanaId]);
        return $stmt->rowCount() > 0;
    }

    /**
     * Delete campaign.
     */
    public function eliminar(int $id): bool {
        $tenantId = $this->requireTenantId();
        $stmt = $this->db->prepare("DELETE FROM campanas WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$id, $tenantId]);
        return $stmt->rowCount() > 0;
    }
}
