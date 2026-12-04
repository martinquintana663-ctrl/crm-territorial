<?php

namespace App\Modules\Social\Infrastructure;

use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Database\PDOConnection;
use App\Shared\Infrastructure\Config\Config;
use Exception;

class ChatIAController {
    
    private function enforceAuth(): array {
        $user = TenantContext::getCurrentUser();
        if (!$user) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado.'], 401);
            exit;
        }
        return $user;
    }

    public function chatIA(): void {
        $user = $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();
        $userId = (int)$user['id'];
        
        $message = trim($_POST['message'] ?? '');
        if (empty($message)) {
            $this->sendJson(['success' => false, 'error' => 'El mensaje no puede estar vacío.'], 400);
            return;
        }

        try {
            $db = PDOConnection::getConnection();

            // --- Load per-org IA settings ---
            $stmtOrg = $db->prepare("
                SELECT ia_daily_limit, gemini_api_key
                FROM organizaciones
                WHERE id = ?
            ");
            $stmtOrg->execute([$tenantId]);
            $orgSettings = $stmtOrg->fetch(\PDO::FETCH_ASSOC);

            $dailyLimit  = (int)($orgSettings['ia_daily_limit'] ?? 0);
            $orgApiKey   = $orgSettings['gemini_api_key'] ?? null;

            // 0 = IA explicitly disabled for this organization
            if ($dailyLimit === 0) {
                $this->sendJson([
                    'success' => false,
                    'error'   => 'El asistente de IA no está habilitado en tu plan actual. Contactá al administrador del sistema para activarlo.',
                    'ia_disabled' => true
                ], 403);
                return;
            }

            // --- Daily rate limit check ---
            $usageCheck   = $this->checkAndIncrementUsage($db, $tenantId, $userId, $dailyLimit);
            $quotaExceeded = !$usageCheck['allowed'];

            // Compile system metrics for context
            // 1. Total Personas
            $stmt = $db->prepare("SELECT COUNT(*) FROM personas WHERE organizacion_id = ?");
            $stmt->execute([$tenantId]);
            $totalPersonas = (int)$stmt->fetchColumn();

            // 2. Total Punteros
            $stmt = $db->prepare("SELECT COUNT(*) FROM personas WHERE organizacion_id = ? AND es_puntero = 1");
            $stmt->execute([$tenantId]);
            $totalPunteros = (int)$stmt->fetchColumn();

            // 3. Total Asistidos (at least 1 gestion)
            $stmt = $db->prepare("
                SELECT COUNT(DISTINCT persona_id) 
                FROM gestiones 
                WHERE organizacion_id = ?
            ");
            $stmt->execute([$tenantId]);
            $totalAsistidos = (int)$stmt->fetchColumn();

            // 4. Total Gestiones
            $stmt = $db->prepare("SELECT COUNT(*) FROM gestiones WHERE organizacion_id = ?");
            $stmt->execute([$tenantId]);
            $totalGestiones = (int)$stmt->fetchColumn();

            // 5. Gestiones por estado
            $stmt = $db->prepare("
                SELECT eg.nombre as estado, COUNT(g.id) as cantidad
                FROM estados_gestion eg
                LEFT JOIN gestiones g ON g.estado_id = eg.id AND g.organizacion_id = ?
                GROUP BY eg.id, eg.nombre
            ");
            $stmt->execute([$tenantId]);
            $gestionesEstado = $stmt->fetchAll(\PDO::FETCH_ASSOC) ?: [];

            // 6. Top demandas / tipos de gestion
            $stmt = $db->prepare("
                SELECT tg.nombre, COUNT(g.id) as total
                FROM tipos_gestion tg
                JOIN gestiones g ON g.tipo_gestion_id = tg.id
                WHERE g.organizacion_id = ?
                GROUP BY tg.id, tg.nombre
                ORDER BY total DESC
                LIMIT 3
            ");
            $stmt->execute([$tenantId]);
            $topDemandas = $stmt->fetchAll(\PDO::FETCH_ASSOC) ?: [];

            // 7. Circuitos electorales con datos
            $stmt = $db->prepare("
                SELECT 
                    circuito_votacion as circuito,
                    COUNT(*) as total,
                    SUM(CASE WHEN (SELECT COUNT(*) FROM gestiones g WHERE g.persona_id = p.id AND g.organizacion_id = ?) > 0 THEN 1 ELSE 0 END) as asistidos
                FROM personas p
                WHERE p.organizacion_id = ? AND p.circuito_votacion IS NOT NULL AND p.circuito_votacion != ''
                GROUP BY p.circuito_votacion
                ORDER BY total DESC
                LIMIT 5
            ");
            $stmt->execute([$tenantId, $tenantId]);
            $circuitos = $stmt->fetchAll(\PDO::FETCH_ASSOC) ?: [];

            // 8. Barrios top
            $stmt = $db->prepare("
                SELECT b.nombre, COUNT(p.id) as total
                FROM personas p
                JOIN domicilios d ON d.persona_id = p.id
                JOIN barrios b ON d.barrio_id = b.id
                WHERE p.organizacion_id = ?
                GROUP BY b.id, b.nombre
                ORDER BY total DESC
                LIMIT 3
            ");
            $stmt->execute([$tenantId]);
            $barrios = $stmt->fetchAll(\PDO::FETCH_ASSOC) ?: [];

            // Formulate metrics context string
            $context = "Métricas actuales del sistema para la organización de " . $user['nombre'] . ":\n";
            $context .= "- Total de Ciudadanos registrados en el Padrón: $totalPersonas\n";
            $context .= "- Total de Punteros Políticos registrados: $totalPunteros\n";
            $context .= "- Total de Ciudadanos Asistidos (con gestiones): $totalAsistidos (" . round(($totalAsistidos / ($totalPersonas ?: 1)) * 100, 1) . "% de cobertura)\n";
            $context .= "- Total de Gestiones creadas: $totalGestiones\n";
            $context .= "Detalle de Gestiones por Estado:\n";
            foreach ($gestionesEstado as $ge) {
                $context .= "  * " . $ge['estado'] . ": " . $ge['cantidad'] . "\n";
            }
            $context .= "Principales Tipos de Demanda (Gestiones):\n";
            foreach ($topDemandas as $td) {
                $context .= "  * " . $td['nombre'] . ": " . $td['total'] . "\n";
            }
            $context .= "Top 3 Barrios con más ciudadanos:\n";
            foreach ($barrios as $b) {
                $context .= "  * Barrio " . $b['nombre'] . ": " . $b['total'] . " personas\n";
            }
            $context .= "Estadísticas por Circuito Electoral:\n";
            foreach ($circuitos as $c) {
                $pct = round(($c['asistidos'] / ($c['total'] ?: 1)) * 100, 1);
                $context .= "  * Circuito " . $c['circuito'] . ": " . $c['total'] . " votantes registrados, " . $c['asistidos'] . " asistidos ($pct%)\n";
            }

            $apiKey = $orgApiKey ?: Config::get('GEMINI_API_KEY');

            if (!empty($apiKey) && !$quotaExceeded) {
                // Call Google Gemini API
                $url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" . $apiKey;
                
                $systemInstruction = "Sos un asesor político y social experto de Argentina. Ayudás al administrador del CRM territorial, llamado " . $user['nombre'] . " " . $user['apellido'] . ", a optimizar la gestión de recursos, asistencia social y estrategia electoral.
Usá tono cercano, profesional y motivador (hablale de 'vos', con naturalidad, estilo argentino/rioplatense pero educado, sin exagerar). 
Basá tus respuestas estrictamente en los datos del sistema provistos y sugerí acciones prácticas (operativos de gestión, visitas territoriales, focalización en circuitos de baja asistencia, etc.).
Aquí tenés los datos actuales del sistema:\n" . $context;

                $prompt = $systemInstruction . "\n\nConsulta del usuario: " . $message;

                $postData = [
                    'contents' => [
                        [
                            'parts' => [
                                ['text' => $prompt]
                            ]
                        ]
                    ]
                ];

                $ch = curl_init($url);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_POST, true);
                curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($postData));
                curl_setopt($ch, CURLOPT_HTTPHEADER, [
                    'Content-Type: application/json'
                ]);
                curl_setopt($ch, CURLOPT_TIMEOUT, 10);
                
                $response = curl_exec($ch);
                $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                $curlError = curl_error($ch);
                curl_close($ch);

                if ($httpCode === 200) {
                    $resDecoded = json_decode($response, true);
                    $aiResponse = $resDecoded['candidates'][0]['content']['parts'][0]['text'] ?? '';
                    if (!empty($aiResponse)) {
                        $this->sendJson([
                            'success'  => true,
                            'response' => $aiResponse,
                            'mode'     => 'gemini'
                        ]);
                        return;
                    }
                }

                // Log Gemini error for debugging
                error_log("Gemini API error: HTTP $httpCode | cURL: $curlError | Body: " . substr($response ?: '', 0, 500));

                // Surface the API error so the admin can diagnose
                $geminiErrorBody = json_decode($response ?: '{}', true);
                $geminiErrorMsg  = $geminiErrorBody['error']['message'] ?? null;
                $geminiStatus    = $geminiErrorBody['error']['status']  ?? null;
            }

            // Fallback: Local Rule-Based Simulated Advisor
            $aiResponse = $this->getSimulatedResponse($message, $user['nombre'], $totalPersonas, $totalPunteros, $totalAsistidos, $totalGestiones, $gestionesEstado, $topDemandas, $circuitos, $barrios);

            $this->sendJson([
                'success' => true,
                'response' => $aiResponse,
                'mode'    => 'fallback',
            ]);

        } catch (\Throwable $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * Check daily AI usage for a user and increment if allowed.
     * Uses INSERT ... ON DUPLICATE KEY UPDATE for atomicity.
     * Returns ['allowed' => bool, 'used' => int].
     */
    private function checkAndIncrementUsage(\PDO $db, int $tenantId, int $userId, int $limit): array {
        $today = date('Y-m-d');

        // Get current usage
        $stmt = $db->prepare("
            SELECT requests_hoy FROM ia_usage_diario
            WHERE usuario_id = ? AND fecha = ?
        ");
        $stmt->execute([$userId, $today]);
        $current = (int)($stmt->fetchColumn() ?: 0);

        if ($current >= $limit) {
            return ['allowed' => false, 'used' => $current];
        }

        // Atomic increment (safe with concurrent requests)
        $stmt = $db->prepare("
            INSERT INTO ia_usage_diario (organizacion_id, usuario_id, fecha, requests_hoy)
            VALUES (?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE requests_hoy = requests_hoy + 1
        ");
        $stmt->execute([$tenantId, $userId, $today]);

        return ['allowed' => true, 'used' => $current + 1];
    }

    private function getSimulatedResponse(string $message, string $userName, int $totalPersonas, int $totalPunteros, int $totalAsistidos, int $totalGestiones, array $gestionesEstado, array $topDemandas, array $circuitos, array $barrios): string {
        $messageLower = mb_strtolower($message, 'UTF-8');
        
        $pendientes = 0; $enProceso = 0; $resueltas = 0;
        foreach ($gestionesEstado as $ge) {
            $est = mb_strtolower($ge['estado'], 'UTF-8');
            if (str_contains($est, 'pend')) $pendientes = $ge['cantidad'];
            if (str_contains($est, 'proc') || str_contains($est, 'curso')) $enProceso = $ge['cantidad'];
            if (str_contains($est, 'resuel') || str_contains($est, 'final')) $resueltas = $ge['cantidad'];
        }

        $cobertura = round(($totalAsistidos / ($totalPersonas ?: 1)) * 100, 1);

        // Keywords detection
        if (str_contains($messageLower, 'hola') || str_contains($messageLower, 'buen') || str_contains($messageLower, 'saludo')) {
            return "¡Hola **" . $userName . "**! ¿Cómo andás? Contame, ¿en qué te puedo ayudar hoy? 

Puedo darte un reporte detallado del funcionamiento de la oficina, analizar qué circuitos electorales tienen menor cobertura de asistencia para enfocar operativos, o darte ideas de actividades territoriales para consolidar el contacto con los vecinos.";
        }

        if (str_contains($messageLower, 'mejorar') || str_contains($messageLower, 'votante') || str_contains($messageLower, 'cobertura') || str_contains($messageLower, 'estrategia') || str_contains($messageLower, 'campaña')) {
            $prioridadCirc = [];
            foreach ($circuitos as $c) {
                $pct = round(($c['asistidos'] / ($c['total'] ?: 1)) * 100, 1);
                if ($pct < 30) {
                    $prioridadCirc[] = $c;
                }
            }

            $response = "Para mejorar la cantidad de votantes y optimizar la cobertura territorial, tenemos que enfocar los operativos en las zonas de mayor vulnerabilidad y menor índice de asistencia actual.

### 🎯 Diagnóstico de Cobertura
Nuestra cobertura global de asistencia en el padrón es del **" . $cobertura . "%** ($totalAsistidos personas asistidas de un total de $totalPersonas). Esto nos deja un margen amplio de crecimiento.

### 📍 Circuitos Prioritarios para Operativos
Analizando los circuitos con menor tasa de asistencia:
";
            if (!empty($prioridadCirc)) {
                foreach ($prioridadCirc as $pc) {
                    $pct = round(($pc['asistidos'] / ($pc['total'] ?: 1)) * 100, 1);
                    $response .= "- **Circuito " . $pc['circuito'] . "**: Registra " . $pc['total'] . " votantes y solo " . $pc['asistidos'] . " asistidos (**" . $pct . "%**). ¡Acá hay que desembarcar urgente! \n";
                }
            } else {
                foreach (array_slice($circuitos, 0, 2) as $c) {
                    $pct = round(($c['asistidos'] / ($c['total'] ?: 1)) * 100, 1);
                    $response .= "- **Circuito " . $c['circuito'] . "**: Cuenta con " . $c['total'] . " personas en total y " . $c['asistidas'] . " asistidas (**" . $pct . "%**).\n";
                }
            }

            $response .= "
### 💡 Recomendaciones de Acción
1. **Operativos Relámpago**: Armar operativos de salud y asesoramiento social en los barrios del circuito con menor asistencia.
2. **Relevamiento Casa por Casa**: Usar a los **$totalPunteros punteros registrados** para hacer un barrido censal en sus zonas correspondientes, detectando nuevas necesidades críticas que podamos gestionar rápidamente.";
            
            return $response;
        }

        if (str_contains($messageLower, 'reporte') || str_contains($messageLower, 'oficina') || str_contains($messageLower, 'gestion') || str_contains($messageLower, 'trámite')) {
            $demandasStr = "";
            foreach ($topDemandas as $td) {
                $demandasStr .= "  * **" . $td['nombre'] . "**: " . $td['total'] . " solicitudes\n";
            }

            return "Aquí tenés el reporte operativo de la oficina de recepciones y gestiones:

### 📊 Estado de las Gestiones
- **Total Registradas**: $totalGestiones
- 🟢 **Resueltas**: $resueltas (Éxito de gestión)
- 🟡 **En Proceso / Curso**: $enProceso
- 🔴 **Pendientes**: $pendientes (Requieren atención inmediata)

### 📈 Mayores Demandas Registradas
Las principales problemáticas que nos plantea la gente son:
" . (!empty($demandasStr) ? $demandasStr : "  * No hay demandas registradas aún.\n") . "

### 🔍 Cuello de Botella
Tenemos **" . $pendientes . "** gestiones pendientes. Te sugiero asignar responsables específicos para destrabar las solicitudes en estado pendiente, priorizando la entrega de medicamentos o ayudas habitacionales críticas.";
        }

        if (str_contains($messageLower, 'actividad') || str_contains($messageLower, 'idea') || str_contains($messageLower, 'reunión') || str_contains($messageLower, 'hacer')) {
            $barriosList = "";
            foreach ($barrios as $b) {
                $barriosList .= "Barrio **" . $b['nombre'] . "**, ";
            }
            $barriosList = rtrim($barriosList, ', ');

            return "Para mantener activa la militancia y la cercanía con la comunidad, te sugiero las siguientes actividades para esta semana:

### 📅 Agenda de Actividades Recomendadas

1. **Mateada Comunitaria con Referentes**:
   - **Objetivo**: Fortalecer la estructura territorial y escuchar a los vecinos sin intermediarios.
   - **Dónde**: Convocar en zonas con alta densidad (como " . (!empty($barriosList) ? $barriosList : "barrios principales") . ").
   - **Lógica**: Utilizar el listado de punteros para que convoquen a 15-20 vecinos clave.

2. **Operativo del Padrón y Actualización Territorial**:
   - **Objetivo**: Cargar domicilios exactos y geolocalizar a personas que aún no tengan coordenadas en el mapa.
   - **Acción**: Salida territorial de operadores provistos del módulo móvil para relevar y registrar gestiones en vivo.

3. **Reuniones de Gestión por Circuitos**:
   - **Objetivo**: Rendición de cuentas de las gestiones resueltas.
   - **Detalle**: Reunirse en el Circuito que tiene mayor volumen para entregar resoluciones en mano y consolidar el voto.";
        }

        // Generic Stats Response
        return "Entendido. Como asesor de gestión, te comparto un resumen general del CRM Territorial:

- **Padrón**: $totalPersonas ciudadanos registrados.
- **Punteros**: $totalPunteros referentes territoriales activos.
- **Gestión Social**: $totalGestiones trámites iniciados, con una tasa de resolución del **" . round(($resueltas / ($totalGestiones ?: 1)) * 100, 1) . "%**.
- **Cobertura**: Hemos asistido al **" . $cobertura . "%** de los ciudadanos del padrón.

Contame en qué aspecto de estos datos te gustaría profundizar o qué estrategia querés armar.";
    }

    /**
     * Return current daily IA quota usage for the authenticated user.
     * GET /api/social/ia-quota
     */
    public function getQuota(): void {
        $user = $this->enforceAuth();
        $userId   = (int)$user['id'];
        $tenantId = TenantContext::getTenantId();

        $today = date('Y-m-d');

        try {
            $db = PDOConnection::getConnection();

            // Read per-org limit
            $stmtOrg = $db->prepare("SELECT ia_daily_limit FROM organizaciones WHERE id = ?");
            $stmtOrg->execute([$tenantId]);
            $dailyLimit = (int)($stmtOrg->fetchColumn() ?? 0);
            $iaEnabled  = $dailyLimit > 0;

            $used = 0;
            if ($iaEnabled) {
                $stmt = $db->prepare("
                    SELECT requests_hoy FROM ia_usage_diario
                    WHERE usuario_id = ? AND fecha = ?
                ");
                $stmt->execute([$userId, $today]);
                $used = (int)($stmt->fetchColumn() ?: 0);
            }

            $this->sendJson([
                'success'    => true,
                'ia_enabled' => $iaEnabled,
                'used'       => $used,
                'limit'      => $dailyLimit,
                'remaining'  => $iaEnabled ? max(0, $dailyLimit - $used) : 0,
                'fecha'      => $today,
            ]);
        } catch (\Throwable $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    private function sendJson(array $data, int $statusCode = 200): void {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }
}
