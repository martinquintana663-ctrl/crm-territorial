<?php

namespace App\Modules\Encuestas\Infrastructure;

use App\Modules\Encuestas\Application\EncuestaResponseValidator;
use App\Shared\Infrastructure\Database\BaseRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use Exception;

class EncuestaRepository extends BaseRepository {
    protected string $table = 'encuestas';
    protected bool $isTenantTable = true;

    /**
     * List all surveys under tenant context.
     */
    public function listarTodas(): array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT e.*, CONCAT(u.nombre, ' ', u.apellido) AS responsable_nombre
            FROM encuestas e
            INNER JOIN usuarios u ON e.usuario_id = u.id
            WHERE e.organizacion_id = ?
            ORDER BY e.created_at DESC
        ");
        $stmt->execute([$tenantId]);
        return $stmt->fetchAll(\PDO::FETCH_ASSOC);
    }

    private function requirePositiveTenantId(): int {
        $tenantId = $this->enforceTenantContext();
        if ($tenantId <= 0) {
            throw new \DomainException('Encuesta no encontrada.');
        }
        return $tenantId;
    }

    private function resolveOptionalCampanaId(array $data, int $tenantId): ?int {
        if (!array_key_exists('campana_id', $data) || $data['campana_id'] === null || $data['campana_id'] === '') {
            return null;
        }
        $raw = $data['campana_id'];
        if (is_bool($raw) || is_array($raw) || is_object($raw)) {
            throw new \InvalidArgumentException('Campaña inválida.');
        }
        $campanaId = filter_var($raw, FILTER_VALIDATE_INT);
        if ($campanaId === false || $campanaId <= 0) {
            throw new \InvalidArgumentException('Campaña inválida.');
        }

        $stmt = $this->db->prepare("SELECT id FROM campanas WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$campanaId, $tenantId]);
        if (!$stmt->fetchColumn()) {
            throw new \DomainException('La campaña especificada no existe o no pertenece a la organización.');
        }

        return $campanaId;
    }

    /**
     * Create a new survey with questions and options in a transaction.
     */
    public function crear(array $data): int {
        $tenantId = $this->requirePositiveTenantId();
        $campanaId = $this->resolveOptionalCampanaId($data, $tenantId);
        $this->db->beginTransaction();

        try {
            $stmt = $this->db->prepare("
                INSERT INTO encuestas (organizacion_id, titulo, descripcion, estado, fecha_inicio, fecha_fin, usuario_id, campana_id, anonima, limitar_respuestas, observaciones)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $stmt->execute([
                $tenantId,
                $data['titulo'],
                $data['descripcion'] ?? null,
                $data['estado'] ?? 'borrador',
                !empty($data['fecha_inicio']) ? $data['fecha_inicio'] : null,
                !empty($data['fecha_fin']) ? $data['fecha_fin'] : null,
                $data['usuario_id'],
                $campanaId,
                isset($data['anonima']) ? (int)$data['anonima'] : 1,
                isset($data['limitar_respuestas']) ? (int)$data['limitar_respuestas'] : 1,
                $data['observaciones'] ?? null
            ]);
            $encuestaId = (int)$this->db->lastInsertId();

            if (!empty($data['preguntas'])) {
                foreach ($data['preguntas'] as $idx => $p) {
                    $stmtPreg = $this->db->prepare("
                        INSERT INTO preguntas_encuesta (encuesta_id, tipo, pregunta, orden)
                        VALUES (?, ?, ?, ?)
                    ");
                    $stmtPreg->execute([
                        $encuestaId,
                        $p['tipo'],
                        $p['pregunta'],
                        $idx
                    ]);
                    $pregId = (int)$this->db->lastInsertId();

                    if (!empty($p['opciones']) && in_array($p['tipo'], ['unica', 'multiple', 'ranking'])) {
                        foreach ($p['opciones'] as $oIdx => $optText) {
                            if (is_array($optText)) {
                                $optText = $optText['opcion'] ?? (string) json_encode($optText);
                            }
                            if (trim($optText) === '') continue;
                            $stmtOpt = $this->db->prepare("
                                INSERT INTO opciones_pregunta (pregunta_id, opcion, orden)
                                VALUES (?, ?, ?)
                            ");
                            $stmtOpt->execute([
                                $pregId,
                                trim($optText),
                                $oIdx
                            ]);
                        }
                    }
                }
            }

            $this->db->commit();
            return $encuestaId;
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Get detail of a survey, including questions and options.
     */
    public function obtenerDetalle(int $id): ?array {
        $tenantId = $this->enforceTenantContext();

        $stmt = $this->db->prepare("SELECT * FROM encuestas WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$id, $tenantId]);
        $encuesta = $stmt->fetch(\PDO::FETCH_ASSOC);

        if (!$encuesta) {
            return null;
        }

        // Get questions
        $stmtPreg = $this->db->prepare("SELECT * FROM preguntas_encuesta WHERE encuesta_id = ? ORDER BY orden ASC");
        $stmtPreg->execute([$id]);
        $preguntas = $stmtPreg->fetchAll(\PDO::FETCH_ASSOC);

        foreach ($preguntas as &$preg) {
            $stmtOpt = $this->db->prepare("SELECT * FROM opciones_pregunta WHERE pregunta_id = ? ORDER BY orden ASC");
            $stmtOpt->execute([$preg['id']]);
            $preg['opciones'] = $stmtOpt->fetchAll(\PDO::FETCH_ASSOC);
        }

        $encuesta['preguntas'] = $preguntas;
        return $encuesta;
    }

    /**
     * Get detail of a survey for public view (bypasses tenant enforce, but checks active status).
     */
    public function obtenerPublico(int $id): ?array {
        $stmt = $this->db->prepare("SELECT id, titulo, descripcion, estado, fecha_inicio, fecha_fin, anonima, limitar_respuestas FROM encuestas WHERE id = ?");
        $stmt->execute([$id]);
        $encuesta = $stmt->fetch(\PDO::FETCH_ASSOC);

        if (!$encuesta || !EncuestaResponseValidator::isSurveyAvailable($encuesta)) {
            return null;
        }

        $stmtPreg = $this->db->prepare("SELECT id, encuesta_id, tipo, pregunta, orden FROM preguntas_encuesta WHERE encuesta_id = ? ORDER BY orden ASC");
        $stmtPreg->execute([$id]);
        $preguntas = $stmtPreg->fetchAll(\PDO::FETCH_ASSOC);

        foreach ($preguntas as &$preg) {
            $stmtOpt = $this->db->prepare("SELECT id, opcion, orden FROM opciones_pregunta WHERE pregunta_id = ? ORDER BY orden ASC");
            $stmtOpt->execute([$preg['id']]);
            $preg['opciones'] = $stmtOpt->fetchAll(\PDO::FETCH_ASSOC);
        }

        $encuesta['preguntas'] = $preguntas;
        return $encuesta;
    }

    /**
     * Delete a survey.
     */
    public function eliminar(int $id): bool {
        $tenantId = $this->requirePositiveTenantId();
        $stmt = $this->db->prepare("DELETE FROM encuestas WHERE id = ? AND organizacion_id = ?");
        $stmt->execute([$id, $tenantId]);
        return $stmt->rowCount() > 0;
    }

    /**
     * Update an existing survey.
     */
    public function actualizar(int $id, array $data): bool {
        $tenantId = $this->requirePositiveTenantId();
        $this->db->beginTransaction();

        try {
            // Lock and verify survey ownership before mutating questions/options
            $lockClause = $this->db->getAttribute(\PDO::ATTR_DRIVER_NAME) !== 'sqlite' ? ' FOR UPDATE' : '';
            $stmtOwn = $this->db->prepare("SELECT id FROM encuestas WHERE id = ? AND organizacion_id = ?{$lockClause}");
            $stmtOwn->execute([$id, $tenantId]);
            if (!$stmtOwn->fetchColumn()) {
                throw new \DomainException('Encuesta no encontrada.');
            }

            $campanaId = $this->resolveOptionalCampanaId($data, $tenantId);

            $stmt = $this->db->prepare("
                UPDATE encuestas 
                SET titulo = ?, descripcion = ?, estado = ?, fecha_inicio = ?, fecha_fin = ?, campana_id = ?, anonima = ?, limitar_respuestas = ?, observaciones = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmt->execute([
                $data['titulo'],
                $data['descripcion'] ?? null,
                $data['estado'] ?? 'borrador',
                !empty($data['fecha_inicio']) ? $data['fecha_inicio'] : null,
                !empty($data['fecha_fin']) ? $data['fecha_fin'] : null,
                $campanaId,
                isset($data['anonima']) ? (int)$data['anonima'] : 1,
                isset($data['limitar_respuestas']) ? (int)$data['limitar_respuestas'] : 1,
                $data['observaciones'] ?? null,
                $id,
                $tenantId
            ]);

            // Re-create questions and options to simplify delta updates
            $stmtDelPreg = $this->db->prepare("DELETE FROM preguntas_encuesta WHERE encuesta_id = ?");
            $stmtDelPreg->execute([$id]);

            if (!empty($data['preguntas'])) {
                foreach ($data['preguntas'] as $idx => $p) {
                    $stmtPreg = $this->db->prepare("
                        INSERT INTO preguntas_encuesta (encuesta_id, tipo, pregunta, orden)
                        VALUES (?, ?, ?, ?)
                    ");
                    $stmtPreg->execute([
                        $id,
                        $p['tipo'],
                        $p['pregunta'],
                        $idx
                    ]);
                    $pregId = (int)$this->db->lastInsertId();

                    if (!empty($p['opciones']) && in_array($p['tipo'], ['unica', 'multiple', 'ranking'])) {
                        foreach ($p['opciones'] as $oIdx => $optText) {
                            if (is_array($optText)) {
                                $optText = $optText['opcion'] ?? (string) json_encode($optText);
                            }
                            if (trim($optText) === '') continue;
                            $stmtOpt = $this->db->prepare("
                                INSERT INTO opciones_pregunta (pregunta_id, opcion, orden)
                                VALUES (?, ?, ?)
                            ");
                            $stmtOpt->execute([
                                $pregId,
                                trim($optText),
                                $oIdx
                            ]);
                        }
                    }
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

    private function normalizeOptionalScalarField(array $data, string $field): ?string {
        if (!array_key_exists($field, $data) || $data[$field] === null) {
            return null;
        }
        $value = $data[$field];
        if (!is_scalar($value) || is_bool($value)) {
            throw new \InvalidArgumentException("El campo '{$field}' tiene un formato inválido.");
        }
        $trimmed = trim((string)$value);
        return $trimmed === '' ? null : $trimmed;
    }

    /**
     * Submit a survey response (anonymous, identified, or crm-linked).
     */
    public function registrarRespuesta(int $encuestaId, array $pData, array $respuestas, ?int $encuestadorId = null, bool $offline = false): int {
        // Find survey configurations and enforce active status + inclusive date window
        $stmtEnc = $this->db->prepare("SELECT organizacion_id, estado, fecha_inicio, fecha_fin, anonima, limitar_respuestas FROM encuestas WHERE id = ?");
        $stmtEnc->execute([$encuestaId]);
        $enc = $stmtEnc->fetch(\PDO::FETCH_ASSOC);

        if (!$enc) {
            throw new \DomainException("La encuesta especificada no existe.");
        }

        EncuestaResponseValidator::assertSurveyAvailable($enc);

        $orgId = (int)$enc['organizacion_id'];
        $dni = $this->normalizeOptionalScalarField($pData, 'dni');
        $telefono = $this->normalizeOptionalScalarField($pData, 'telefono');
        $nombre = $this->normalizeOptionalScalarField($pData, 'nombre');
        $email = $this->normalizeOptionalScalarField($pData, 'email');

        if ((int)$enc['anonima'] === 0) {
            if ($nombre === null || ($dni === null && $telefono === null)) {
                throw new \InvalidArgumentException('Debe completar su nombre y al menos un DNI o teléfono para responder esta encuesta.');
            }
        }

        // Check response limits if configured
        if ((int)$enc['limitar_respuestas'] === 1) {
            if ($dni !== null) {
                $stmtCheck = $this->db->prepare("SELECT COUNT(*) FROM respuestas_encuesta WHERE encuesta_id = ? AND organizacion_id = ? AND dni = ?");
                $stmtCheck->execute([$encuestaId, $orgId, $dni]);
                if ((int)$stmtCheck->fetchColumn() > 0) {
                    throw new \DomainException("Ya existe una respuesta registrada para esta encuesta con los datos proporcionados.");
                }
            }
            if ($telefono !== null) {
                $stmtCheck = $this->db->prepare("SELECT COUNT(*) FROM respuestas_encuesta WHERE encuesta_id = ? AND organizacion_id = ? AND telefono = ?");
                $stmtCheck->execute([$encuestaId, $orgId, $telefono]);
                if ((int)$stmtCheck->fetchColumn() > 0) {
                    throw new \DomainException("Ya existe una respuesta registrada para esta encuesta con los datos proporcionados.");
                }
            }
        }

        // Preload valid questions and options for this survey to prevent cross-survey contamination
        $stmtValidPreg = $this->db->prepare("SELECT id, tipo FROM preguntas_encuesta WHERE encuesta_id = ?");
        $stmtValidPreg->execute([$encuestaId]);
        $validQuestionsById = [];
        foreach ($stmtValidPreg->fetchAll(\PDO::FETCH_ASSOC) as $row) {
            $validQuestionsById[(int)$row['id']] = (string)$row['tipo'];
        }

        $validOptionsByQuestion = [];
        if (!empty($validQuestionsById)) {
            $qIds = array_keys($validQuestionsById);
            $placeholders = implode(',', array_fill(0, count($qIds), '?'));
            $stmtValidOpt = $this->db->prepare("SELECT id, pregunta_id FROM opciones_pregunta WHERE pregunta_id IN ($placeholders)");
            $stmtValidOpt->execute($qIds);
            foreach ($stmtValidOpt->fetchAll(\PDO::FETCH_ASSOC) as $optRow) {
                $validOptionsByQuestion[(int)$optRow['pregunta_id']][(int)$optRow['id']] = true;
            }
        }

        $normalizedAnswers = EncuestaResponseValidator::validateAndNormalizeAnswers(
            $respuestas,
            $validQuestionsById,
            $validOptionsByQuestion
        );

        // Try to automatically link with a CRM citizen if not anonymous and DNI/phone matches
        $personaId = null;
        if ((int)$enc['anonima'] === 0) {
            if ($dni !== null) {
                $stmtFind = $this->db->prepare("SELECT id FROM personas WHERE dni = ? AND organizacion_id = ?");
                $stmtFind->execute([$dni, $orgId]);
                $personaId = $stmtFind->fetchColumn() ?: null;
            }
            if ($personaId === null && $telefono !== null) {
                $stmtFind = $this->db->prepare("SELECT id FROM personas WHERE telefono = ? AND organizacion_id = ?");
                $stmtFind->execute([$telefono, $orgId]);
                $personaId = $stmtFind->fetchColumn() ?: null;
            }
        }

        $this->db->beginTransaction();
        try {
            $stmtResp = $this->db->prepare("
                INSERT INTO respuestas_encuesta (encuesta_id, organizacion_id, persona_id, nombre, dni, telefono, email, latitud, longitud, encuestador_id, offline, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
            ");
            $stmtResp->execute([
                $encuestaId,
                $orgId,
                $personaId,
                $nombre,
                $dni,
                $telefono,
                $email,
                !empty($pData['latitud']) ? (float)$pData['latitud'] : null,
                !empty($pData['longitud']) ? (float)$pData['longitud'] : null,
                $encuestadorId,
                $offline ? 1 : 0
            ]);
            $respId = (int)$this->db->lastInsertId();

            $stmtDet = $this->db->prepare("
                INSERT INTO respuestas_detalle (respuesta_id, pregunta_id, opcion_id, respuesta_texto)
                VALUES (?, ?, ?, ?)
            ");
            foreach ($normalizedAnswers as $item) {
                $stmtDet->execute([
                    $respId,
                    $item['pregunta_id'],
                    $item['opcion_id'],
                    $item['respuesta_texto'],
                ]);
            }

            $this->db->commit();
            return $respId;
        } catch (Exception $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    /**
     * Get aggregate statistics / results for a survey.
     */
    public function obtenerResultados(int $encuestaId): array {
        $tenantId = $this->enforceTenantContext();

        // Check survey exists
        $stmtEnc = $this->db->prepare("SELECT id, titulo, descripcion, estado FROM encuestas WHERE id = ? AND organizacion_id = ?");
        $stmtEnc->execute([$encuestaId, $tenantId]);
        $enc = $stmtEnc->fetch(\PDO::FETCH_ASSOC);

        if (!$enc) {
            throw new Exception("Encuesta no encontrada.");
        }

        // Get total responses count
        $stmtCount = $this->db->prepare("SELECT COUNT(*) FROM respuestas_encuesta WHERE encuesta_id = ? AND organizacion_id = ?");
        $stmtCount->execute([$encuestaId, $tenantId]);
        $totalRespuestas = (int)$stmtCount->fetchColumn();

        // Get all questions
        $stmtPreg = $this->db->prepare("SELECT id, tipo, pregunta FROM preguntas_encuesta WHERE encuesta_id = ? ORDER BY orden ASC");
        $stmtPreg->execute([$encuestaId]);
        $preguntas = $stmtPreg->fetchAll(\PDO::FETCH_ASSOC);

        $resultados = [];
        foreach ($preguntas as $p) {
            $pId = (int)$p['id'];
            $tipo = $p['tipo'];
            $resData = [
                'pregunta_id' => $pId,
                'pregunta' => $p['pregunta'],
                'tipo' => $tipo,
                'datos' => []
            ];

            if (in_array($tipo, ['unica', 'multiple', 'si_no', 'ranking'])) {
                // Get options
                $stmtOpt = $this->db->prepare("SELECT id, opcion FROM opciones_pregunta WHERE pregunta_id = ?");
                $stmtOpt->execute([$pId]);
                $options = $stmtOpt->fetchAll(\PDO::FETCH_ASSOC);

                // For yes/no, if options don't exist in options table, handle it
                if ($tipo === 'si_no' && empty($options)) {
                    $options = [
                        ['id' => 'si', 'opcion' => 'Sí'],
                        ['id' => 'no', 'opcion' => 'No']
                    ];
                }

                foreach ($options as $o) {
                    $oId = $o['id'];
                    $optText = $o['opcion'];

                    if ($tipo === 'si_no') {
                        $stmtCountOpc = $this->db->prepare("
                            SELECT COUNT(*) FROM respuestas_detalle rd
                            INNER JOIN respuestas_encuesta re ON rd.respuesta_id = re.id
                            WHERE rd.pregunta_id = ? AND re.encuesta_id = ? AND re.organizacion_id = ? AND LOWER(rd.respuesta_texto) = ?
                        ");
                        $stmtCountOpc->execute([$pId, $encuestaId, $tenantId, strtolower($oId)]);
                    } else {
                        $stmtCountOpc = $this->db->prepare("
                            SELECT COUNT(*) FROM respuestas_detalle rd
                            INNER JOIN respuestas_encuesta re ON rd.respuesta_id = re.id
                            WHERE rd.pregunta_id = ? AND re.encuesta_id = ? AND re.organizacion_id = ? AND rd.opcion_id = ?
                        ");
                        $stmtCountOpc->execute([$pId, $encuestaId, $tenantId, $oId]);
                    }
                    $cant = (int)$stmtCountOpc->fetchColumn();
                    $resData['datos'][] = [
                        'label' => $optText,
                        'cantidad' => $cant,
                        'porcentaje' => $totalRespuestas > 0 ? round(($cant / $totalRespuestas) * 100, 1) : 0
                    ];
                }
            } elseif (in_array($tipo, ['escala', 'estrellas', 'nps'])) {
                // Numeric values average
                $stmtAvg = $this->db->prepare("
                    SELECT AVG(CAST(rd.respuesta_texto AS DECIMAL(10,2))) AS promedio,
                           MIN(CAST(rd.respuesta_texto AS DECIMAL(10,2))) AS minimo,
                           MAX(CAST(rd.respuesta_texto AS DECIMAL(10,2))) AS maximo
                    FROM respuestas_detalle rd
                    INNER JOIN respuestas_encuesta re ON rd.respuesta_id = re.id
                    WHERE rd.pregunta_id = ? AND re.encuesta_id = ? AND re.organizacion_id = ?
                      AND rd.respuesta_texto IS NOT NULL AND rd.respuesta_texto <> ''
                ");
                $stmtAvg->execute([$pId, $encuestaId, $tenantId]);
                $stats = $stmtAvg->fetch(\PDO::FETCH_ASSOC);
                
                // Histogram data for scale
                $stmtHist = $this->db->prepare("
                    SELECT rd.respuesta_texto AS valor, COUNT(*) AS cantidad
                    FROM respuestas_detalle rd
                    INNER JOIN respuestas_encuesta re ON rd.respuesta_id = re.id
                    WHERE rd.pregunta_id = ? AND re.encuesta_id = ? AND re.organizacion_id = ?
                      AND rd.respuesta_texto IS NOT NULL AND rd.respuesta_texto <> ''
                    GROUP BY rd.respuesta_texto
                    ORDER BY CAST(rd.respuesta_texto AS DECIMAL(10,2)) ASC
                ");
                $stmtHist->execute([$pId, $encuestaId, $tenantId]);
                $histogram = $stmtHist->fetchAll(\PDO::FETCH_ASSOC);

                $resData['datos'] = [
                    'promedio' => $stats['promedio'] ? round((float)$stats['promedio'], 2) : 0,
                    'minimo' => $stats['minimo'] ? (float)$stats['minimo'] : 0,
                    'maximo' => $stats['maximo'] ? (float)$stats['maximo'] : 0,
                    'distribucion' => $histogram
                ];
            } else {
                // Free text (last 15 replies)
                $stmtText = $this->db->prepare("
                    SELECT rd.respuesta_texto, re.nombre, re.created_at
                    FROM respuestas_detalle rd
                    INNER JOIN respuestas_encuesta re ON rd.respuesta_id = re.id
                    WHERE rd.pregunta_id = ? AND re.encuesta_id = ? AND re.organizacion_id = ?
                      AND rd.respuesta_texto IS NOT NULL AND rd.respuesta_texto <> ''
                    ORDER BY re.created_at DESC
                    LIMIT 15
                ");
                $stmtText->execute([$pId, $encuestaId, $tenantId]);
                $resData['datos'] = $stmtText->fetchAll(\PDO::FETCH_ASSOC);
            }

            $resultados[] = $resData;
        }

        // Response demographics (Barrios comparison)
        $stmtBarrios = $this->db->prepare("
            SELECT d.barrio_id, b.nombre AS barrio_nombre, COUNT(r.id) AS cantidad
            FROM respuestas_encuesta r
            INNER JOIN personas p ON r.persona_id = p.id AND p.organizacion_id = ?
            INNER JOIN domicilios d ON d.persona_id = p.id
            INNER JOIN barrios b ON d.barrio_id = b.id
            WHERE r.encuesta_id = ? AND r.organizacion_id = ?
            GROUP BY d.barrio_id, b.nombre
            ORDER BY cantidad DESC
        ");
        $stmtBarrios->execute([$tenantId, $encuestaId, $tenantId]);
        $barriosDist = $stmtBarrios->fetchAll(\PDO::FETCH_ASSOC);

        // Demographic by age & sex if linked
        $stmtAges = $this->db->prepare("
            SELECT 
                SUM(CASE WHEN TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) < 18 THEN 1 ELSE 0 END) AS menor_18,
                SUM(CASE WHEN TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) BETWEEN 18 AND 30 THEN 1 ELSE 0 END) AS de_18_30,
                SUM(CASE WHEN TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) BETWEEN 31 AND 50 THEN 1 ELSE 0 END) AS de_31_50,
                SUM(CASE WHEN TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) > 50 THEN 1 ELSE 0 END) AS mayor_50,
                SUM(CASE WHEN p.sexo = 'M' THEN 1 ELSE 0 END) AS sexo_m,
                SUM(CASE WHEN p.sexo = 'F' THEN 1 ELSE 0 END) AS sexo_f,
                SUM(CASE WHEN p.sexo NOT IN ('M','F') THEN 1 ELSE 0 END) AS sexo_otro
            FROM respuestas_encuesta r
            INNER JOIN personas p ON r.persona_id = p.id AND p.organizacion_id = ?
            WHERE r.encuesta_id = ? AND r.organizacion_id = ?
        ");
        $stmtAges->execute([$tenantId, $encuestaId, $tenantId]);
        $demographics = $stmtAges->fetch(\PDO::FETCH_ASSOC);

        return [
            'encuesta' => $enc,
            'total_respuestas' => $totalRespuestas,
            'preguntas' => $resultados,
            'distribucion_barrios' => $barriosDist,
            'demografia' => $demographics
        ];
    }

    /**
     * List all external imported survey records.
     */
    public function listarImportadas(): array {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            SELECT ei.*, e.titulo AS encuesta_titulo
            FROM encuestas_importadas ei
            LEFT JOIN encuestas e ON ei.encuesta_id = e.id
            WHERE ei.organizacion_id = ?
            ORDER BY ei.created_at DESC
        ");
        $stmt->execute([$tenantId]);
        return $stmt->fetchAll(\PDO::FETCH_ASSOC);
    }

    /**
     * Create an external imported survey record.
     */
    public function crearImportada(string $nombreArchivo, int $cantRespuestas, ?int $encuestaId = null): int {
        $tenantId = $this->enforceTenantContext();
        $stmt = $this->db->prepare("
            INSERT INTO encuestas_importadas (organizacion_id, encuesta_id, nombre_archivo, cant_respuestas, created_at)
            VALUES (?, ?, ?, ?, NOW())
        ");
        $stmt->execute([
            $tenantId,
            $encuestaId,
            $nombreArchivo,
            $cantRespuestas
        ]);
        return (int)$this->db->lastInsertId();
    }
}
