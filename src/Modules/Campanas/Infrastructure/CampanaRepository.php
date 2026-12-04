<?php

namespace App\Modules\Campanas\Infrastructure;

use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use Exception;

class CampanaRepository extends BaseRepository {
    protected string $table = 'campanas';
    protected bool $isTenantTable = true;

    /**
     * List all campaigns for the active organization.
     */
    public function listarTodas(): array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT c.*, CONCAT(u.nombre, ' ', u.apellido) AS responsable_nombre,
                   (SELECT COUNT(*) FROM campanas_equipos WHERE campana_id = c.id) AS total_equipo,
                   (SELECT COUNT(*) FROM campanas_objetivos WHERE campana_id = c.id) AS total_objetivos,
                   (SELECT COUNT(*) FROM campanas_actividades WHERE campana_id = c.id) AS total_actividades
            FROM campanas c
            INNER JOIN usuarios u ON c.usuario_id = u.id
            WHERE c.organizacion_id = ?
            ORDER BY c.created_at DESC
        ");
        $stmt->execute([$tenantId]);
        return $stmt->fetchAll(\PDO::FETCH_ASSOC);
    }

    /**
     * Create a new campaign with objectives, segments, and teams in a transaction.
     */
    public function crear(array $data): int {
        $tenantId = $this->enforceTenantContext();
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
                $data['usuario_id'],
                !empty($data['campana_padre_id']) ? (int)$data['campana_padre_id'] : null,
                $data['color_id'] ?? '#6366f1',
                $data['observaciones'] ?? null
            ]);
            $campanaId = (int)$this->db->lastInsertId();

            // 2. Insert Objetivos
            if (!empty($data['objetivos'])) {
                foreach ($data['objetivos'] as $obj) {
                    $stmtObj = $this->db->prepare("
                        INSERT INTO campanas_objetivos (campana_id, tipo, nombre, meta_numerica, avance_numerico, fecha_limite, usuario_id, estado)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ");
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
                foreach ($data['segmentos'] as $seg) {
                    $stmtSeg = $this->db->prepare("
                        INSERT INTO campanas_segmentos (campana_id, filtro_tipo, campo, valor)
                        VALUES (?, ?, ?, ?)
                    ");
                    $stmtSeg->execute([
                        $campanaId,
                        $seg['filtro_tipo'],
                        $seg['campo'],
                        $seg['valor']
                    ]);
                }
            }

            // 4. Insert Equipos
            if (!empty($data['equipos'])) {
                foreach ($data['equipos'] as $eq) {
                    $stmtEq = $this->db->prepare("
                        INSERT INTO campanas_equipos (campana_id, usuario_id, rol_campana)
                        VALUES (?, ?, ?)
                    ");
                    $stmtEq->execute([
                        $campanaId,
                        (int)$eq['usuario_id'],
                        $eq['rol_campana']
                    ]);
                }
            }

            $this->db->commit();
            return $campanaId;
        } catch (Exception $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    /**
     * Update an existing campaign.
     */
    public function actualizar(int $id, array $data): bool {
        $tenantId = $this->enforceTenantContext();
        $this->db->beginTransaction();

        try {
            // 1. Update Cabecera
            $stmt = $this->db->prepare("
                UPDATE campanas 
                SET nombre = ?, descripcion = ?, estado = ?, fecha_inicio = ?, fecha_fin = ?, usuario_id = ?, campana_padre_id = ?, color_id = ?, observaciones = ?, updated_at = NOW()
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmt->execute([
                $data['nombre'],
                $data['descripcion'] ?? null,
                $data['estado'] ?? 'planificacion',
                !empty($data['fecha_inicio']) ? $data['fecha_inicio'] : null,
                !empty($data['fecha_fin']) ? $data['fecha_fin'] : null,
                $data['usuario_id'],
                !empty($data['campana_padre_id']) ? (int)$data['campana_padre_id'] : null,
                $data['color_id'] ?? '#6366f1',
                $data['observaciones'] ?? null,
                $id,
                $tenantId
            ]);

            // 2. Clear and Insert Objetivos (Delta updates simplification)
            $stmtDelObj = $this->db->prepare("DELETE FROM campanas_objetivos WHERE campana_id = ?");
            $stmtDelObj->execute([$id]);
            if (!empty($data['objetivos'])) {
                foreach ($data['objetivos'] as $obj) {
                    $stmtObj = $this->db->prepare("
                        INSERT INTO campanas_objetivos (campana_id, tipo, nombre, meta_numerica, avance_numerico, fecha_limite, usuario_id, estado)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ");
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
                foreach ($data['segmentos'] as $seg) {
                    $stmtSeg = $this->db->prepare("
                        INSERT INTO campanas_segmentos (campana_id, filtro_tipo, campo, valor)
                        VALUES (?, ?, ?, ?)
                    ");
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
            if (!empty($data['equipos'])) {
                foreach ($data['equipos'] as $eq) {
                    $stmtEq = $this->db->prepare("
                        INSERT INTO campanas_equipos (campana_id, usuario_id, rol_campana)
                        VALUES (?, ?, ?)
                    ");
                    $stmtEq->execute([
                        $id,
                        (int)$eq['usuario_id'],
                        $eq['rol_campana']
                    ]);
                }
            }

            $this->db->commit();
            return true;
        } catch (Exception $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    /**
     * Get detail of a campaign.
     */
    public function obtenerDetalle(int $id): ?array {
        $tenantId = $this->enforceTenantContext();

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
            LEFT JOIN usuarios u ON co.usuario_id = u.id
            WHERE co.campana_id = ?
        ");
        $stmtObj->execute([$id]);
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
            INNER JOIN usuarios u ON ce.usuario_id = u.id
            WHERE ce.campana_id = ?
        ");
        $stmtEq->execute([$id]);
        $campana['equipos'] = $stmtEq->fetchAll(\PDO::FETCH_ASSOC);

        return $campana;
    }

    /**
     * Register a campaign field activity.
     */
    public function registrarActividad(int $campanaId, array $data): int {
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
            $data['usuario_id'],
            $data['descripcion'] ?? null,
            $data['resultado'] ?? null
        ]);
        return (int)$this->db->lastInsertId();
    }

    /**
     * Register a contact outcome.
     */
    public function registrarContacto(int $campanaId, array $data): int {
        $stmt = $this->db->prepare("
            INSERT INTO campanas_contactos (campana_id, persona_id, usuario_id, medio, resultado, voto_comprometido, observacion)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $campanaId,
            $data['persona_id'],
            $data['usuario_id'],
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
        $tenantId = $this->enforceTenantContext();

        // 1. Total Contactos Realizados
        $stmtCont = $this->db->prepare("SELECT COUNT(*) FROM campanas_contactos WHERE campana_id = ?");
        $stmtCont->execute([$campanaId]);
        $totalContactos = (int)$stmtCont->fetchColumn();

        // 2. Votos Comprometidos breakdown
        $stmtVotos = $this->db->prepare("
            SELECT voto_comprometido, COUNT(*) AS cantidad
            FROM campanas_contactos
            WHERE campana_id = ?
            GROUP BY voto_comprometido
        ");
        $stmtVotos->execute([$campanaId]);
        $votosBreakdown = $stmtVotos->fetchAll(\PDO::FETCH_ASSOC);

        // 3. Cobertura de Barrios (linked citizens' neighborhoods)
        $stmtBarrios = $this->db->prepare("
            SELECT b.nombre AS barrio_nombre, COUNT(DISTINCT cc.persona_id) AS total_alcanzados
            FROM campanas_contactos cc
            INNER JOIN personas p ON cc.persona_id = p.id
            INNER JOIN domicilios d ON d.persona_id = p.id
            INNER JOIN barrios b ON d.barrio_id = b.id
            WHERE cc.campana_id = ?
            GROUP BY b.nombre
            ORDER BY total_alcanzados DESC
        ");
        $stmtBarrios->execute([$campanaId]);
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
            INNER JOIN usuarios u ON cc.usuario_id = u.id
            WHERE cc.campana_id = ?
            GROUP BY u.id, u.nombre, u.apellido
            ORDER BY contactos_realizados DESC
            LIMIT 10
        ");
        $stmtRend->execute([$campanaId]);
        $militantesRend = $stmtRend->fetchAll(\PDO::FETCH_ASSOC);

        // 6. Actividades Recientes
        $stmtRec = $this->db->prepare("
            SELECT ca.*, CONCAT(u.nombre, ' ', u.apellido) AS responsable_nombre
            FROM campanas_actividades ca
            INNER JOIN usuarios u ON ca.usuario_id = u.id
            WHERE ca.campana_id = ?
            ORDER BY ca.fecha DESC, ca.created_at DESC
            LIMIT 10
        ");
        $stmtRec->execute([$campanaId]);
        $recientesAct = $stmtRec->fetchAll(\PDO::FETCH_ASSOC);

        // 7. Contactos Recientes
        $stmtContRec = $this->db->prepare("
            SELECT cc.*, 
                   CONCAT(u.nombre, ' ', u.apellido) AS responsable_nombre, 
                   CONCAT(p.nombre, ' ', p.apellido) AS persona_nombre, 
                   p.dni, p.telefono, p.fecha_nacimiento, p.circuito_votacion, p.escuela_votacion,
                   d.calle, d.numero, b.nombre AS barrio_nombre
            FROM campanas_contactos cc
            INNER JOIN usuarios u ON cc.usuario_id = u.id
            INNER JOIN personas p ON cc.persona_id = p.id
            LEFT JOIN domicilios d ON d.persona_id = p.id
            LEFT JOIN barrios b ON d.barrio_id = b.id
            WHERE cc.campana_id = ?
            ORDER BY cc.created_at DESC
            LIMIT 15
        ");
        $stmtContRec->execute([$campanaId]);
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
        $tenantId = $this->enforceTenantContext();

        // If no target comparison campaign, guess the latest finalized one
        if ($campanaAnteriorId === null) {
            $stmtPrev = $this->db->prepare("
                SELECT id FROM campanas 
                WHERE organizacion_id = ? AND estado = 'finalizada' AND id != ?
                ORDER BY created_at DESC LIMIT 1
            ");
            $stmtPrev->execute([$tenantId, $campanaId]);
            $campanaAnteriorId = $stmtPrev->fetchColumn() ?: null;
        }

        $c1Stats = $this->obtenerMétricasDashboard($campanaId);
        $c2Stats = $campanaAnteriorId ? $this->obtenerMétricasDashboard($campanaAnteriorId) : null;

        // Get titles
        $stmtTitle1 = $this->db->prepare("SELECT nombre FROM campanas WHERE id = ?");
        $stmtTitle1->execute([$campanaId]);
        $t1 = $stmtTitle1->fetchColumn();

        $t2 = 'Ninguna';
        if ($campanaAnteriorId) {
            $stmtTitle2 = $this->db->prepare("SELECT nombre FROM campanas WHERE id = ?");
            $stmtTitle2->execute([$campanaAnteriorId]);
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
        $this->enforceTenantContext();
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
            !empty($data['responsable_id']) ? (int)$data['responsable_id'] : null,
            $data['estado'] ?? 'pendiente'
        ]);
        return (int)$this->db->lastInsertId();
    }

    public function actualizarObjetivo(int $campanaId, int $objId, array $data): bool {
        $this->enforceTenantContext();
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
            !empty($data['responsable_id']) ? (int)$data['responsable_id'] : null,
            $data['estado'] ?? 'pendiente',
            $objId,
            $campanaId
        ]);
    }

    public function eliminarObjetivo(int $campanaId, int $objId): bool {
        $this->enforceTenantContext();
        $stmt = $this->db->prepare("DELETE FROM campanas_objetivos WHERE id = ? AND campana_id = ?");
        return $stmt->execute([$objId, $campanaId]);
    }

    /**
     * Delete campaign.
     */
    public function eliminar(int $id): bool {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("DELETE FROM campanas WHERE id = ? AND organizacion_id = ?");
        return $stmt->execute([$id, $tenantId]);
    }
}
