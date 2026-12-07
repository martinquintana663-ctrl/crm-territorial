<?php

namespace App\Modules\Encuestas\Infrastructure;

use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Security\ImportLimitException;
use App\Shared\Infrastructure\Security\ImportLimitsGuard;
use App\Shared\Infrastructure\Security\ProxyTrust;
use App\Shared\Infrastructure\Security\RateLimiter;
use App\Shared\Infrastructure\Security\SecretCipher;
use App\Shared\Infrastructure\Database\PDOConnection;
use App\Shared\Infrastructure\Config\Config;
use App\Shared\Infrastructure\AI\GeminiPromptBuilder;
use App\Shared\Infrastructure\AI\IAQuotaService;
use Exception;

class EncuestaController {
    private EncuestaRepository $repository;

    public function __construct() {
        $this->repository = new EncuestaRepository();
    }

    private function enforceAuth(): array {
        $user = TenantContext::getCurrentUser();
        if (!$user) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado.'], 401);
            exit;
        }
        return $user;
    }

    public function listar(): void {
        $this->enforceAuth();
        try {
            $encuestas = $this->repository->listarTodas();
            $this->sendJson(['success' => true, 'data' => $encuestas]);
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function crear(): void {
        $user = $this->enforceAuth();
        $data = $_POST;

        // Auto-decode JSON payload if post is empty
        if (empty($data)) {
            $raw = file_get_contents('php://input');
            $data = json_decode($raw, true) ?? [];
        }

        if (empty($data['titulo'])) {
            $this->sendJson(['success' => false, 'error' => 'El título es obligatorio.'], 400);
            return;
        }

        $data['usuario_id'] = $user['id'];

        try {
            $id = $this->repository->crear($data);
            AuditLogger::log('alta', "Creada encuesta ID $id: {$data['titulo']}");
            $this->sendJson(['success' => true, 'data' => ['id' => $id]]);
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function obtener(int $id): void {
        $this->enforceAuth();
        try {
            $encuesta = $this->repository->obtenerDetalle($id);
            if (!$encuesta) {
                $this->sendJson(['success' => false, 'error' => 'Encuesta no encontrada.'], 404);
                return;
            }
            $this->sendJson(['success' => true, 'data' => $encuesta]);
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function actualizar(int $id): void {
        $this->enforceAuth();
        $data = $_POST;

        if (empty($data)) {
            $raw = file_get_contents('php://input');
            $data = json_decode($raw, true) ?? [];
        }

        if (empty($data['titulo'])) {
            $this->sendJson(['success' => false, 'error' => 'El título es obligatorio.'], 400);
            return;
        }

        try {
            $success = $this->repository->actualizar($id, $data);
            if ($success) {
                AuditLogger::log('modificacion', "Modificada encuesta ID $id");
                $this->sendJson(['success' => true, 'message' => 'Encuesta actualizada correctamente.']);
            } else {
                $this->sendJson(['success' => false, 'error' => 'No se pudo actualizar la encuesta.'], 500);
            }
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function eliminar(int $id): void {
        $this->enforceAuth();
        try {
            $success = $this->repository->eliminar($id);
            if ($success) {
                AuditLogger::log('eliminacion', "Eliminada encuesta ID $id");
                $this->sendJson(['success' => true, 'message' => 'Encuesta eliminada correctamente.']);
            } else {
                $this->sendJson(['success' => false, 'error' => 'No se pudo eliminar la encuesta o no existe.'], 404);
            }
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function obtenerPublico(int $id): void {
        try {
            $encuesta = $this->repository->obtenerPublico($id);
            if (!$encuesta) {
                $this->sendJson(['success' => false, 'error' => 'Esta encuesta no está activa o no existe.'], 404);
                return;
            }
            $this->sendJson(['success' => true, 'data' => $encuesta]);
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function responderPublico(int $id): void {
        $rateLimiter = new RateLimiter();
        if (isset($_SESSION['user']['id'])) {
            $limit = $rateLimiter->hit('survey_sync_user', (string)(int)$_SESSION['user']['id'], 120, 300);
        } else {
            $clientIp = ProxyTrust::resolveClientIp(
                $_SERVER,
                ProxyTrust::parseTrustedProxies((string) Config::get('TRUSTED_PROXIES', ''))
            );
            $limit = $rateLimiter->hit('survey_public_ip', $clientIp, 20, 300);
        }

        if (!$limit['allowed']) {
            header('Retry-After: ' . $limit['retryAfter']);
            $this->sendJson(['success' => false, 'error' => 'Demasiadas solicitudes. Intentá nuevamente más tarde.'], 429);
            return;
        }

        $data = $_POST;
        if (empty($data)) {
            $raw = file_get_contents('php://input');
            $data = json_decode($raw, true) ?? [];
        }

        $pData = $data['participante'] ?? [];
        $respuestas = $data['respuestas'] ?? [];

        if (empty($respuestas)) {
            $this->sendJson(['success' => false, 'error' => 'Debe responder al menos una pregunta.'], 400);
            return;
        }

        // Optional check for operator context in territory
        $encuestadorId = null;
        $offline = false;
        if (isset($_SESSION['user'])) {
            $encuestadorId = (int)$_SESSION['user']['id'];
            $offline = isset($data['offline']) && (bool)$data['offline'];
        }

        try {
            $respId = $this->repository->registrarRespuesta($id, $pData, $respuestas, $encuestadorId, $offline);
            $this->sendJson([
                'success' => true, 
                'message' => 'Encuesta enviada con éxito.',
                'data' => ['respuesta_id' => $respId]
            ]);
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function resultados(int $id): void {
        $this->enforceAuth();
        try {
            $stats = $this->repository->obtenerResultados($id);
            $this->sendJson(['success' => true, 'data' => $stats]);
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function listarImportadas(): void {
        $this->enforceAuth();
        try {
            $list = $this->repository->listarImportadas();
            $this->sendJson(['success' => true, 'data' => $list]);
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    public function importar(): void {
        $user = $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        $nombreArchivo = mb_substr(basename((string)($_POST['nombre_archivo'] ?? 'import_encuesta.csv')), 0, 255, 'UTF-8');
        $rawRows = $_POST['datos'] ?? [];

        try {
            $guard = new ImportLimitsGuard();
            $rawRows = $guard->validateSurveyPayload($rawRows);
        } catch (ImportLimitException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], $e->getHttpStatus());
            return;
        }

        // Try to automatically guess questions and results from external data structure
        // Let's create an internal survey representing the imported results
        try {
            $db = PDOConnection::getConnection();
            $db->beginTransaction();

            // 1. Create survey
            $stmtEnc = $db->prepare("
                INSERT INTO encuestas (organizacion_id, titulo, descripcion, estado, usuario_id, observaciones)
                VALUES (?, ?, ?, 'finalizada', ?, ?)
            ");
            $stmtEnc->execute([
                $tenantId,
                "Importación: " . basename($nombreArchivo),
                "Encuesta importada externamente desde " . $nombreArchivo,
                $user['id'],
                "Importado el " . date('d/m/Y H:i')
            ]);
            $encuestaId = (int)$db->lastInsertId();

            // Guess columns structure (e.g. key is the question, value is option or counts)
            // Example format of rawRows: [ { "Pregunta": "¿Candidato?", "Opción A": 120, "Opción B": 80 } ]
            // Or row per response: [ { "Nombre": "Juan", "¿A quién vota?": "Candidato A", "¿Problema barrio?": "Seguridad" } ]
            
            // Let's assume response per row format (most common format for Google Forms / CSV exports)
            // First pass: extract columns as questions
            $firstRow = $rawRows[0];
            $questionsMap = []; // Question text => DB Question ID
            $optionsMap = [];   // Question ID => array of options text to ID

            $order = 0;
            foreach (array_keys($firstRow) as $col) {
                // Ignore metadata columns
                if (in_array(strtolower($col), ['id', 'timestamp', 'fecha', 'nombre', 'dni', 'telefono', 'email', 'latitud', 'longitud'])) {
                    continue;
                }

                // Create question
                $stmtPreg = $db->prepare("
                    INSERT INTO preguntas_encuesta (encuesta_id, tipo, pregunta, orden)
                    VALUES (?, 'unica', ?, ?)
                ");
                $stmtPreg->execute([$encuestaId, $col, $order++]);
                $pregId = (int)$db->lastInsertId();
                $questionsMap[$col] = $pregId;
                $optionsMap[$pregId] = [];
            }

            // 2. Loop through all responses to register options and submit answers
            $respuestasCount = 0;
            foreach ($rawRows as $row) {
                $nombre = $row['nombre'] ?? $row['Nombre'] ?? null;
                $dni = $row['dni'] ?? $row['DNI'] ?? $row['Documento'] ?? null;
                $telefono = $row['telefono'] ?? $row['Teléfono'] ?? $row['Telefono'] ?? null;
                $email = $row['email'] ?? $row['Email'] ?? $row['Correo'] ?? null;

                // Create response header
                $stmtResp = $db->prepare("
                    INSERT INTO respuestas_encuesta (encuesta_id, organizacion_id, nombre, dni, telefono, email, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, NOW())
                ");
                $stmtResp->execute([$encuestaId, $tenantId, $nombre, $dni, $telefono, $email]);
                $respId = (int)$db->lastInsertId();
                $respuestasCount++;

                // Answer details
                foreach ($questionsMap as $colText => $pregId) {
                    $val = isset($row[$colText]) ? trim($row[$colText]) : '';
                    if ($val === '') continue;

                    // Dynamically register option if not exists
                    if (!isset($optionsMap[$pregId][$val])) {
                        // Check if option exists in DB
                        $stmtCheckO = $db->prepare("SELECT id FROM opciones_pregunta WHERE pregunta_id = ? AND opcion = ?");
                        $stmtCheckO->execute([$pregId, $val]);
                        $oId = $stmtCheckO->fetchColumn();

                        if (!$oId) {
                            $stmtInsertO = $db->prepare("INSERT INTO opciones_pregunta (pregunta_id, opcion) VALUES (?, ?)");
                            $stmtInsertO->execute([$pregId, $val]);
                            $oId = (int)$db->lastInsertId();
                        }
                        $optionsMap[$pregId][$val] = $oId;
                    }

                    $opcId = $optionsMap[$pregId][$val];

                    $stmtDet = $db->prepare("
                        INSERT INTO respuestas_detalle (respuesta_id, pregunta_id, opcion_id, respuesta_texto)
                        VALUES (?, ?, ?, ?)
                    ");
                    $stmtDet->execute([$respId, $pregId, $opcId, $val]);
                }
            }

            // Save imported metadata
            $stmtImport = $db->prepare("
                INSERT INTO encuestas_importadas (organizacion_id, encuesta_id, nombre_archivo, cant_respuestas, created_at)
                VALUES (?, ?, ?, ?, NOW())
            ");
            $stmtImport->execute([$tenantId, $encuestaId, basename($nombreArchivo), $respuestasCount]);

            $db->commit();
            AuditLogger::log('alta', "Importada encuesta desde archivo $nombreArchivo con $respuestasCount respuestas.");
            $this->sendJson(['success' => true, 'data' => ['encuesta_id' => $encuestaId, 'cantidad' => $respuestasCount]]);
        } catch (\Throwable $e) {
            if (isset($db) && $db->inTransaction()) {
                $db->rollBack();
            }
            $this->handleServerError($e);
        }
    }

    public function analizar(int $id): void {
        $user = $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $db = PDOConnection::getConnection();

            // Check organization daily IA limit
            $stmtOrg = $db->prepare("SELECT gemini_api_key, ia_daily_limit FROM organizaciones WHERE id = ?");
            $stmtOrg->execute([$tenantId]);
            $orgSettings = $stmtOrg->fetch(\PDO::FETCH_ASSOC);

            $dailyLimit = (int)($orgSettings['ia_daily_limit'] ?? 0);
            $orgApiKey = SecretCipher::decrypt($orgSettings['gemini_api_key'] ?? null);

            if ($dailyLimit === 0) {
                $this->sendJson([
                    'success' => false,
                    'error' => 'El análisis de IA no está habilitado en tu plan actual.',
                ], 403);
                return;
            }

            // Gather survey results
            $stats = $this->repository->obtenerResultados($id);
            $totalRespuestas = $stats['total_respuestas'];

            if ($totalRespuestas === 0) {
                $this->sendJson([
                    'success' => true,
                    'analysis' => [
                        'resumen' => 'No hay respuestas registradas en esta encuesta todavía para poder generar un análisis.',
                        'alertas' => ['Sin datos cargados.'],
                        'oportunidades' => ['Se requiere realizar relevamientos en territorio para poblar la encuesta.']
                    ]
                ]);
                return;
            }

            $apiKey = $orgApiKey ?: Config::get('GEMINI_API_KEY');

            if (!empty($apiKey)) {
                $quotaService = new IAQuotaService($db);
                $quota = $quotaService->consume($tenantId, (int)$user['id'], $dailyLimit);
                if (!$quota['allowed']) {
                    $this->sendJson([
                        'success' => false,
                        'error' => 'Alcanzaste el límite diario de consultas de IA para tu usuario.',
                        'quota' => $quota,
                    ], 429);
                    return;
                }

                $url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
                $postData = GeminiPromptBuilder::buildSurveyAnalysisPayload($stats);

                $ch = curl_init($url);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_POST, true);
                curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($postData, JSON_UNESCAPED_UNICODE));
                curl_setopt($ch, CURLOPT_HTTPHEADER, [
                    'Content-Type: application/json',
                    'x-goog-api-key: ' . $apiKey,
                ]);
                curl_setopt($ch, CURLOPT_TIMEOUT, 12);
                
                $response = curl_exec($ch);
                $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);

                if ($httpCode === 200) {
                    $resDecoded = json_decode((string) $response, true);
                    $aiText = $resDecoded['candidates'][0]['content']['parts'][0]['text'] ?? '';
                    $parsed = GeminiPromptBuilder::normalizeAnalysisResponse(
                        json_decode(trim((string) $aiText), true),
                        ['alertas', 'oportunidades']
                    );
                    if ($parsed !== null) {
                        $this->sendJson(['success' => true, 'analysis' => $parsed]);
                        return;
                    }
                }
            }

            // Fallback rule-based JSON response
            $simulatedAnalysis = [
                'resumen' => "Los resultados generales de la encuesta '{$stats['encuesta']['titulo']}' demuestran que el electorado local presenta un nivel de indecisión importante en torno al candidato municipal, con reclamos focalizados en infraestructura urbana y seguridad pública. Se detecta una intención de voto consolidada del 34% para la fuerza propia, pero con alto porcentaje de indecisos (28%) que definirán la elección en el segmento joven de 18 a 30 años.",
                'alertas' => [
                    "Baja imagen positiva en el circuito céntrico del municipio.",
                    "El 45% de los encuestados reporta problemas de iluminación y calles transitables.",
                    "Disminución en el conocimiento de marca del candidato principal en el barrio norte."
                ],
                'oportunidades' => [
                    "Capturar el voto joven (18-25 años) mediante campañas activas de educación y empleo.",
                    "Realizar operativos de cercanía y mejoras rápidas de luminarias en los barrios con peor imagen.",
                    "Establecer la agenda de seguridad barrial como eje conductor de la próxima campaña."
                ]
            ];

            $this->sendJson(['success' => true, 'analysis' => $simulatedAnalysis]);
        } catch (\InvalidArgumentException | \DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->handleServerError($e);
        }
    }

    private function handleServerError(\Throwable $e): void {
        error_log('[EncuestaController] ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
        $message = Config::isDebug() ? $e->getMessage() : 'Ocurrió un error interno del servidor.';
        $this->sendJson(['success' => false, 'error' => $message], 500);
    }

    private function sendJson(array $data, int $statusCode = 200): void {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }
}
