<?php

// Resolve configurable application base path (supports Hostinger split layout:
// public/* inside public_html/ and src/, vendor/, storage/, .env one level above).
$rawBasePath = '';
foreach ([
    $_SERVER['APP_BASE_PATH'] ?? null,
    $_SERVER['REDIRECT_APP_BASE_PATH'] ?? null,
    getenv('APP_BASE_PATH'),
] as $candidate) {
    if (is_string($candidate) && trim($candidate) !== '') {
        $rawBasePath = trim($candidate);
        break;
    }
}

if ($rawBasePath === '') {
    $appBasePath = dirname(__DIR__);
} elseif (preg_match('#^([A-Za-z]:[\\\\/]|/|\\\\\\\\)#', $rawBasePath)) {
    $trimmedBase = rtrim($rawBasePath, "/\\");
    $appBasePath = $trimmedBase !== '' ? $trimmedBase : $rawBasePath;
} else {
    $appBasePath = __DIR__ . DIRECTORY_SEPARATOR . ltrim(rtrim($rawBasePath, "/\\"), "/\\");
}

if (!defined('APP_BASE_PATH')) {
    define('APP_BASE_PATH', $appBasePath);
}

$autoloadPath = APP_BASE_PATH . DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR . 'autoload.php';
if (!is_file($autoloadPath)) {
    error_log('[Bootstrap] Autoload file not found at resolved APP_BASE_PATH: ' . $autoloadPath);
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Application configuration error.']);
    exit;
}

require_once $autoloadPath;

use App\Shared\Infrastructure\Config\Config;
use App\Shared\Infrastructure\Database\PDOConnection;
use App\Shared\Infrastructure\Security\CorsPolicy;
use App\Shared\Infrastructure\Security\CsrfGuard;
use App\Shared\Infrastructure\Security\ErrorResponder;
use App\Shared\Infrastructure\Security\ProxyTrust;
use App\Shared\Infrastructure\Security\RouteAuthorizationGuard;
use App\Shared\Infrastructure\Security\ModuleCatalog;
use App\Shared\Infrastructure\Security\SessionGuard;
use App\Shared\Infrastructure\Security\TenantContext;

// Load configuration
Config::load(APP_BASE_PATH . DIRECTORY_SEPARATOR . '.env');

// Resolve Proxy Trust & HTTPS status before CORS / Session cookies
$trustedProxies = ProxyTrust::parseTrustedProxies((string) Config::get('TRUSTED_PROXIES', ''));
$isHttps = ProxyTrust::isHttps($_SERVER, $trustedProxies);

// Strict CORS Policy (SEC-MED-04: no wildcard "*", exact origin matching only)
$allowedOrigins = CorsPolicy::parseAllowedOrigins((string) Config::get('CORS_ALLOWED_ORIGINS', ''));
$serverOrigin = CorsPolicy::resolveServerOrigin($_SERVER, $isHttps);
$requestOrigin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
$originAllowed = false;

if ($requestOrigin !== '') {
    header('Vary: Origin');
    if (CorsPolicy::isOriginAllowed($requestOrigin, $allowedOrigins, $serverOrigin)) {
        header('Access-Control-Allow-Origin: ' . $requestOrigin);
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-CSRF-Token');
        $originAllowed = true;
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    if ($requestOrigin !== '' && !$originAllowed) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(403);
        echo json_encode(['success' => false, 'error' => 'Origen no permitido.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($originAllowed) {
        header('Access-Control-Max-Age: 600');
    }
    http_response_code(204);
    exit;
}

// Session Security Configuration
ini_set('session.cookie_httponly', 1);
ini_set('session.use_only_cookies', 1);
ini_set('session.cookie_samesite', 'Lax');
ini_set('session.cookie_secure', $isHttps ? 1 : 0);

session_start();

// Set up Router
$dispatcher = FastRoute\simpleDispatcher(function(FastRoute\RouteCollector $r) {
    // Authentication Routes
    $r->addRoute('POST', '/api/auth/login', ['App\Modules\Auth\Infrastructure\AuthController', 'login']);
    $r->addRoute('POST', '/api/auth/logout', ['App\Modules\Auth\Infrastructure\AuthController', 'logout']);
    $r->addRoute('GET', '/api/auth/me', ['App\Modules\Auth\Infrastructure\AuthController', 'me']);

    // Territory Routes
    $r->addRoute('GET', '/api/territory/barrios', ['App\Modules\Territory\Infrastructure\TerritoryController', 'buscarBarrios']);
    $r->addRoute('GET', '/api/territory/barrios-all', ['App\Modules\Territory\Infrastructure\TerritoryController', 'listarTodosBarrios']);
    $r->addRoute('POST', '/api/territory/barrios', ['App\Modules\Territory\Infrastructure\TerritoryController', 'crearBarrio']);
    $r->addRoute('GET', '/api/territory/domicilios', ['App\Modules\Territory\Infrastructure\TerritoryController', 'listarDomicilios']);
    $r->addRoute('POST', '/api/territory/domicilios', ['App\Modules\Territory\Infrastructure\TerritoryController', 'crearDomicilio']);
    $r->addRoute('GET', '/api/territory/geolocalizados', ['App\Modules\Territory\Infrastructure\TerritoryController', 'obtenerGeolocalizados']);
    $r->addRoute('GET', '/api/territory/escuelas', ['App\Modules\Territory\Infrastructure\TerritoryController', 'obtenerEscuelas']);
    $r->addRoute('GET', '/api/territory/escuelas-admin', ['App\Modules\Territory\Infrastructure\TerritoryController', 'listarEscuelasAdmin']);
    $r->addRoute('POST', '/api/territory/escuelas', ['App\Modules\Territory\Infrastructure\TerritoryController', 'crearEscuela']);
    $r->addRoute('POST', '/api/territory/escuelas/{id:\d+}', ['App\Modules\Territory\Infrastructure\TerritoryController', 'actualizarEscuela']);
    $r->addRoute('DELETE', '/api/territory/escuelas/{id:\d+}', ['App\Modules\Territory\Infrastructure\TerritoryController', 'eliminarEscuela']);
    $r->addRoute('GET', '/api/territory/tipos-visita', ['App\Modules\Territory\Infrastructure\TerritoryController', 'listarTiposVisita']);


    // Social Routes
    $r->addRoute('GET', '/api/social/personas-list', ['App\Modules\Social\Infrastructure\SocialController', 'listarPersonasSimple']);
    $r->addRoute('GET', '/api/social/personas', ['App\Modules\Social\Infrastructure\SocialController', 'listarPersonas']);
    $r->addRoute('GET', '/api/social/personas/{id:\d+}', ['App\Modules\Social\Infrastructure\SocialController', 'obtenerPersona']);
    $r->addRoute('POST', '/api/social/personas', ['App\Modules\Social\Infrastructure\SocialController', 'crearPersona']);
    $r->addRoute('POST', '/api/social/personas/{id:\d+}', ['App\Modules\Social\Infrastructure\SocialController', 'actualizarPersona']); // Usar POST para simplificar envÃ­o de multipart/form-data o urlencoded en PHP para updates
    $r->addRoute('DELETE', '/api/social/personas/{id:\d+}', ['App\Modules\Social\Infrastructure\SocialController', 'eliminarPersona']);
    $r->addRoute('GET', '/api/social/punteros', ['App\Modules\Social\Infrastructure\SocialController', 'listarPunteros']);
    $r->addRoute('GET', '/api/social/punteros/{id:\d+}/votantes', ['App\Modules\Social\Infrastructure\SocialController', 'listarVotantesPuntero']);
    $r->addRoute('POST', '/api/social/personas/{id:\d+}/rol-puntero', ['App\Modules\Social\Infrastructure\SocialController', 'actualizarRolPuntero']);
    $r->addRoute('POST', '/api/social/personas/{id:\d+}/asignar-puntero', ['App\Modules\Social\Infrastructure\SocialController', 'actualizarPunteroAsignado']);
    $r->addRoute('POST', '/api/social/familias', ['App\Modules\Social\Infrastructure\SocialController', 'crearFamilia']);
    $r->addRoute('POST', '/api/social/familias/{id:\d+}/miembros', ['App\Modules\Social\Infrastructure\SocialController', 'asociarMiembroFamilia']);
    $r->addRoute('DELETE', '/api/social/familias/{id:\d+}/miembros/{personaId:\d+}', ['App\Modules\Social\Infrastructure\SocialController', 'desasociarMiembroFamilia']);
    $r->addRoute('GET', '/api/social/personas/{personaId:\d+}/gestiones', ['App\Modules\Social\Infrastructure\SocialController', 'listarGestionesPersona']);
    $r->addRoute('POST', '/api/social/personas/{personaId:\d+}/gestiones', ['App\Modules\Social\Infrastructure\SocialController', 'crearGestionPersona']);
    $r->addRoute('GET', '/api/social/personas/{id:\d+}/timeline', ['App\Modules\Social\Infrastructure\SocialController', 'obtenerTimeline']);
    $r->addRoute('POST', '/api/social/personas/{id:\d+}/notas', ['App\Modules\Social\Infrastructure\SocialController', 'crearNotaPersona']);
    $r->addRoute('POST', '/api/social/personas/{id:\d+}/visitas', ['App\Modules\Social\Infrastructure\SocialController', 'crearVisitaPersona']);
    $r->addRoute('GET', '/api/social/etiquetas', ['App\Modules\Social\Infrastructure\SocialController', 'listarEtiquetas']);
    $r->addRoute('GET', '/api/social/gestiones', ['App\Modules\Social\Infrastructure\SocialController', 'listarTodasGestiones']);
    $r->addRoute('GET', '/api/social/gestiones/{id:\d+}/detalle', ['App\Modules\Social\Infrastructure\SocialController', 'obtenerGestionDetalle']);
    $r->addRoute('POST', '/api/social/gestiones/{id:\d+}/notas', ['App\Modules\Social\Infrastructure\SocialController', 'crearNotaGestion']);
    $r->addRoute('POST', '/api/social/gestiones/{id:\d+}/archivos', ['App\Modules\Social\Infrastructure\SocialController', 'subirArchivoGestion']);
    $r->addRoute('GET', '/api/social/archivos/{id:\d+}', ['App\Modules\Social\Infrastructure\SocialController', 'descargarArchivo']);
    $r->addRoute('PUT', '/api/social/gestiones/{id:\d+}/estado', ['App\Modules\Social\Infrastructure\SocialController', 'actualizarEstadoGestion']);
    $r->addRoute('POST', '/api/social/importar-padron/iniciar', ['App\Modules\Social\Infrastructure\ImportarPadronController', 'iniciarImportacion']);
    $r->addRoute('POST', '/api/social/importar-padron', ['App\Modules\Social\Infrastructure\ImportarPadronController', 'importarCSV']);
    $r->addRoute('POST', '/api/social/importar-padron/finalizar', ['App\Modules\Social\Infrastructure\ImportarPadronController', 'finalizarImportacion']);
    $r->addRoute('GET', '/api/social/padrones-historial', ['App\Modules\Social\Infrastructure\ImportarPadronController', 'listarHistorial']);
    $r->addRoute('GET', '/api/social/estadisticas-escuelas', ['App\Modules\Social\Infrastructure\SocialController', 'obtenerEstadisticasEscuelas']);
    $r->addRoute('GET', '/api/social/estadisticas-escuelas/mesas', ['App\Modules\Social\Infrastructure\SocialController', 'obtenerMesasPorEscuela']);
    $r->addRoute('GET', '/api/social/dashboard-kpis', ['App\Modules\Social\Infrastructure\SocialController', 'obtenerEstadisticasDashboard']);
    $r->addRoute('GET', '/api/social/circuitos', ['App\Modules\Social\Infrastructure\SocialController', 'listarCircuitos']);
    $r->addRoute('POST', '/api/social/chat-ia', ['App\Modules\Social\Infrastructure\ChatIAController', 'chatIA']);
    $r->addRoute('GET', '/api/social/ia-quota', ['App\Modules\Social\Infrastructure\ChatIAController', 'getQuota']);
    $r->addRoute('GET', '/api/social/tipos-gestion', ['App\Modules\Social\Infrastructure\SocialController', 'listarTiposGestion']);
    $r->addRoute('POST', '/api/social/tipos-gestion', ['App\Modules\Social\Infrastructure\SocialController', 'crearTipoGestion']);
    $r->addRoute('POST', '/api/social/tipos-gestion/{id:\d+}', ['App\Modules\Social\Infrastructure\SocialController', 'actualizarTipoGestion']);
    $r->addRoute('DELETE', '/api/social/tipos-gestion/{id:\d+}', ['App\Modules\Social\Infrastructure\SocialController', 'eliminarTipoGestion']);

    // Encuestas and Sondeos Políticos Routes
    $r->addRoute('GET', '/api/encuestas', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'listar']);
    $r->addRoute('POST', '/api/encuestas', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'crear']);
    $r->addRoute('GET', '/api/encuestas/{id:\d+}', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'obtener']);
    $r->addRoute('PUT', '/api/encuestas/{id:\d+}', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'actualizar']);
    $r->addRoute('DELETE', '/api/encuestas/{id:\d+}', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'eliminar']);
    $r->addRoute('GET', '/api/encuestas-public/{id:\d+}', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'obtenerPublico']);
    $r->addRoute('POST', '/api/encuestas-public/{id:\d+}/responder', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'responderPublico']);
    $r->addRoute('GET', '/api/encuestas/{id:\d+}/resultados', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'resultados']);
    $r->addRoute('GET', '/api/encuestas-importadas', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'listarImportadas']);
    $r->addRoute('POST', '/api/encuestas/importar', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'importar']);
    $r->addRoute('POST', '/api/encuestas/{id:\d+}/analizar', ['App\Modules\Encuestas\Infrastructure\EncuestaController', 'analizar']);

    // Gestión de Campañas Políticas Routes
    $r->addRoute('GET', '/api/campanas', ['App\Modules\Campanas\Infrastructure\CampanaController', 'listar']);
    $r->addRoute('POST', '/api/campanas', ['App\Modules\Campanas\Infrastructure\CampanaController', 'crear']);
    $r->addRoute('GET', '/api/campanas/{id:\d+}', ['App\Modules\Campanas\Infrastructure\CampanaController', 'obtener']);
    $r->addRoute('PUT', '/api/campanas/{id:\d+}', ['App\Modules\Campanas\Infrastructure\CampanaController', 'actualizar']);
    $r->addRoute('DELETE', '/api/campanas/{id:\d+}', ['App\Modules\Campanas\Infrastructure\CampanaController', 'eliminar']);
    $r->addRoute('POST', '/api/campanas/{id:\d+}/actividades', ['App\Modules\Campanas\Infrastructure\CampanaController', 'registrarActividad']);
    $r->addRoute('POST', '/api/campanas/{id:\d+}/contactos', ['App\Modules\Campanas\Infrastructure\CampanaController', 'registrarContacto']);
    $r->addRoute('GET', '/api/campanas/{id:\d+}/dashboard', ['App\Modules\Campanas\Infrastructure\CampanaController', 'dashboard']);
    $r->addRoute('GET', '/api/campanas/{id:\d+}/comparar', ['App\Modules\Campanas\Infrastructure\CampanaController', 'comparar']);
    $r->addRoute('POST', '/api/campanas/{id:\d+}/analizar', ['App\Modules\Campanas\Infrastructure\CampanaController', 'analizar']);
    
    // Rutas para Objetivos individuales
    $r->addRoute('POST', '/api/campanas/{id:\d+}/objetivos', ['App\Modules\Campanas\Infrastructure\CampanaController', 'agregarObjetivo']);
    $r->addRoute('PUT', '/api/campanas/{id:\d+}/objetivos/{objId:\d+}', ['App\Modules\Campanas\Infrastructure\CampanaController', 'actualizarObjetivo']);
    $r->addRoute('DELETE', '/api/campanas/{id:\d+}/objetivos/{objId:\d+}', ['App\Modules\Campanas\Infrastructure\CampanaController', 'eliminarObjetivo']);
    // Tenant / User Management Routes
    $r->addRoute('GET', '/api/tenant/usuarios', ['App\Modules\Tenant\Infrastructure\TenantController', 'listarUsuarios']);
    $r->addRoute('GET', '/api/tenant/sedes', ['App\Modules\Tenant\Infrastructure\TenantController', 'listarSedes']);
    $r->addRoute('POST', '/api/tenant/usuarios', ['App\Modules\Tenant\Infrastructure\TenantController', 'crearUsuario']);
    $r->addRoute('GET', '/api/tenant/usuarios/{id:\d+}', ['App\Modules\Tenant\Infrastructure\TenantController', 'obtenerUsuario']);
    $r->addRoute('PUT', '/api/tenant/usuarios/{id:\d+}', ['App\Modules\Tenant\Infrastructure\TenantController', 'actualizarUsuario']);
    $r->addRoute('PUT', '/api/tenant/usuarios/{id:\d+}/estado', ['App\Modules\Tenant\Infrastructure\TenantController', 'toggleEstadoUsuario']);
    $r->addRoute('PUT', '/api/tenant/usuarios/{id:\d+}/reset-password', ['App\Modules\Tenant\Infrastructure\TenantController', 'resetPassword']);

    // Roles & Permissions Routes
    $r->addRoute('GET', '/api/tenant/roles', ['App\Modules\Tenant\Infrastructure\TenantController', 'listarRoles']);
    $r->addRoute('POST', '/api/tenant/roles', ['App\Modules\Tenant\Infrastructure\TenantController', 'crearRol']);
    $r->addRoute('GET', '/api/tenant/roles/{id:\d+}', ['App\Modules\Tenant\Infrastructure\TenantController', 'obtenerRol']);
    $r->addRoute('PUT', '/api/tenant/roles/{id:\d+}', ['App\Modules\Tenant\Infrastructure\TenantController', 'actualizarRol']);
    $r->addRoute('DELETE', '/api/tenant/roles/{id:\d+}', ['App\Modules\Tenant\Infrastructure\TenantController', 'eliminarRol']);
    $r->addRoute('GET', '/api/tenant/permisos', ['App\Modules\Tenant\Infrastructure\TenantController', 'listarPermisos']);
    $r->addRoute('GET', '/api/tenant/roles/{id:\d+}/miembros', ['App\Modules\Tenant\Infrastructure\TenantController', 'contarMiembrosRol']);

    // Auth addition
    $r->addRoute('POST', '/api/auth/change-password', ['App\Modules\Auth\Infrastructure\AuthController', 'changePassword']);

    // SuperAdmin Routes
    $r->addRoute('GET', '/api/superadmin/organizaciones', ['App\Modules\Tenant\Infrastructure\SuperadminController', 'listarOrganizaciones']);
    $r->addRoute('POST', '/api/superadmin/organizaciones', ['App\Modules\Tenant\Infrastructure\SuperadminController', 'crearOrganizacion']);
    $r->addRoute('PUT', '/api/superadmin/organizaciones/{id:\d+}/estado', ['App\Modules\Tenant\Infrastructure\SuperadminController', 'toggleEstadoOrganizacion']);
    $r->addRoute('PUT', '/api/superadmin/organizaciones/{id:\d+}/plan', ['App\Modules\Tenant\Infrastructure\SuperadminController', 'actualizarPlanOrganizacion']);
    $r->addRoute('PUT', '/api/superadmin/usuarios/{id:\d+}/estado', ['App\Modules\Tenant\Infrastructure\SuperadminController', 'toggleEstadoUsuario']);
    $r->addRoute('PUT', '/api/superadmin/usuarios/{id:\d+}/reset-password', ['App\Modules\Tenant\Infrastructure\SuperadminController', 'resetUsuarioPassword']);

    // Agenda Routes
    $r->addRoute('GET', '/api/agenda/eventos', ['App\Modules\Agenda\Infrastructure\AgendaController', 'listarEventos']);
    $r->addRoute('POST', '/api/agenda/eventos', ['App\Modules\Agenda\Infrastructure\AgendaController', 'crearEvento']);
    $r->addRoute('POST', '/api/agenda/eventos/{id:\d+}', ['App\Modules\Agenda\Infrastructure\AgendaController', 'actualizarEvento']);
    $r->addRoute('DELETE', '/api/agenda/eventos/{id:\d+}', ['App\Modules\Agenda\Infrastructure\AgendaController', 'eliminarEvento']);
});

// Fetch method and URI
$httpMethod = $_SERVER['REQUEST_METHOD'];
$uri = $_SERVER['REQUEST_URI'];

// Strip query string (?foo=bar) and decode URI
if (false !== $pos = strpos($uri, '?')) {
    $uri = substr($uri, 0, $pos);
}
$uri = rawurldecode($uri);

// Dynamically detect base path for subfolder, VirtualHost, or Docker/Render deployments
$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
$basePaths = [];
if ($scriptDir !== '') {
    $basePaths[] = $scriptDir;
    if (str_ends_with($scriptDir, '/public')) {
        $parentDir = substr($scriptDir, 0, -strlen('/public'));
        if ($parentDir !== '') {
            $basePaths[] = $parentDir;
        }
    }
}
foreach ($basePaths as $base) {
    if (str_starts_with($uri, $base)) {
        $uri = substr($uri, strlen($base));
        break; // Strip once
    }
}

// Normalize trailing slashes and empty URLs to '/'
if (empty($uri)) {
    $uri = '/';
}

$routeInfo = $dispatcher->dispatch($httpMethod, $uri);

switch ($routeInfo[0]) {
    case FastRoute\Dispatcher::NOT_FOUND:
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => 'Ruta no encontrada: ' . $uri], JSON_UNESCAPED_UNICODE);
        break;
        
    case FastRoute\Dispatcher::METHOD_NOT_ALLOWED:
        $allowedMethods = $routeInfo[1];
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(405);
        echo json_encode(['success' => false, 'error' => 'Método no permitido. Soportados: ' . implode(', ', $allowedMethods)], JSON_UNESCAPED_UNICODE);
        break;
        
    case FastRoute\Dispatcher::FOUND:
        $handler = $routeInfo[1];
        $vars = $routeInfo[2];
        
        $controllerName = $handler[0];
        $actionName = $handler[1];
        $actionKey = "$controllerName::$actionName";

        // 1. Live Session Validation & Revocation Guard (SEC-MED-02)
        if (isset($_SESSION['user']) && is_array($_SESSION['user'])) {
            try {
                $validation = SessionGuard::validateLiveSession(PDOConnection::getConnection(), $_SESSION['user']);
            } catch (\Throwable $e) {
                header('Content-Type: application/json; charset=utf-8');
                http_response_code(500);
                echo json_encode(ErrorResponder::serverErrorPayload($e, 'SessionGuard'), JSON_UNESCAPED_UNICODE);
                exit;
            }

            if ($validation['valid']) {
                TenantContext::setCurrentUser($_SESSION['user']);
            } else {
                SessionGuard::destroySession();
                if (!SessionGuard::isSilentCleanupAction($actionKey)) {
                    header('Content-Type: application/json; charset=utf-8');
                    http_response_code(401);
                    echo json_encode([
                        'success' => false,
                        'session_revoked' => true,
                        'error' => 'Tu sesión ha expirado o fue revocada. Iniciá sesión nuevamente.'
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }
            }
        }

        // 2. CSRF, Origin/Referer & Strict Content-Type Guard for mutating requests (SEC-MED-04)
        $isMutatingMethod = in_array($httpMethod, ['POST', 'PUT', 'DELETE', 'PATCH'], true);
        if ($isMutatingMethod) {
            if (!CsrfGuard::validateOriginOrReferer($_SERVER, $allowedOrigins, $serverOrigin)) {
                header('Content-Type: application/json; charset=utf-8');
                http_response_code(403);
                echo json_encode([
                    'success' => false,
                    'error' => 'Origen de solicitud no permitido.'
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $isCsrfExempt = ($actionKey === 'App\Modules\Auth\Infrastructure\AuthController::login')
                || ($actionKey === 'App\Modules\Encuestas\Infrastructure\EncuestaController::responderPublico' && !isset($_SESSION['user']))
                || ($actionKey === 'App\Modules\Auth\Infrastructure\AuthController::logout' && !isset($_SESSION['user']));

            if (!$isCsrfExempt && !CsrfGuard::validateToken($_SESSION, $_SERVER)) {
                header('Content-Type: application/json; charset=utf-8');
                http_response_code(403);
                echo json_encode([
                    'success' => false,
                    'error' => 'Token CSRF inválido o ausente.'
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $multipartActions = [
                'App\Modules\Social\Infrastructure\SocialController::subirArchivoGestion',
                'App\Modules\Social\Infrastructure\ImportarPadronController::importarCSV',
            ];
            $mediaType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''), 2)[0]));

            if (in_array($actionKey, $multipartActions, true)) {
                if ($mediaType !== 'multipart/form-data') {
                    header('Content-Type: application/json; charset=utf-8');
                    http_response_code(415);
                    echo json_encode([
                        'success' => false,
                        'error' => 'Content-Type debe ser multipart/form-data.'
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }
            } else {
                $rawBody = file_get_contents('php://input');
                $rawBody = is_string($rawBody) ? $rawBody : '';

                if ($httpMethod === 'DELETE' && $rawBody === '' && $mediaType === '') {
                    $_POST = [];
                } else {
                    if ($mediaType !== 'application/json') {
                        header('Content-Type: application/json; charset=utf-8');
                        http_response_code(415);
                        echo json_encode([
                            'success' => false,
                            'error' => 'Content-Type debe ser application/json.'
                        ], JSON_UNESCAPED_UNICODE);
                        exit;
                    }

                    if ($rawBody === '') {
                        $_POST = [];
                    } else {
                        $decoded = json_decode($rawBody, true);
                        if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
                            header('Content-Type: application/json; charset=utf-8');
                            http_response_code(400);
                            echo json_encode([
                                'success' => false,
                                'error' => 'Cuerpo JSON inválido.'
                            ], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $_POST = $decoded;
                    }
                }
            }
        }

        // 3. Security Guard: Force Password Change
        $currentUser = TenantContext::getCurrentUser();
        $isChangePasswordRoute = ($controllerName === 'App\Modules\Auth\Infrastructure\AuthController' && in_array($actionName, ['changePassword', 'logout'], true));
        $isPublicAuthRoute = ($controllerName === 'App\Modules\Auth\Infrastructure\AuthController' && in_array($actionName, ['login', 'me'], true));

        if ($currentUser && (int)$currentUser['debe_cambiar_password'] === 1 && !$isChangePasswordRoute && !$isPublicAuthRoute) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code(403);
            echo json_encode([
                'success' => false,
                'force_password_change' => true,
                'error' => 'Debés cambiar tu contraseña predeterminada antes de continuar.'
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        // 4. Default-Deny RBAC, Plan, Modules & SuperAdmin Guard (SEC-MED-01)
        $authDecision = RouteAuthorizationGuard::authorize(
            $actionKey,
            $currentUser,
            static function (int $orgId): int {
                return RouteAuthorizationGuard::fetchLivePlanId(PDOConnection::getConnection(), $orgId);
            },
            static function (int $orgId): array {
                return ModuleCatalog::fetchLiveModules(PDOConnection::getConnection(), $orgId);
            }
        );

        if (isset($authDecision['live_plan_id']) && isset($_SESSION['user'])) {
            $_SESSION['user']['plan_id'] = $authDecision['live_plan_id'];
            TenantContext::setCurrentUser($_SESSION['user']);
        }
        if (isset($authDecision['live_modules']) && isset($_SESSION['user'])) {
            $_SESSION['user']['modulos_habilitados'] = $authDecision['live_modules'];
            TenantContext::setCurrentUser($_SESSION['user']);
        }

        if (!$authDecision['allowed']) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code($authDecision['status']);
            $payload = [
                'success' => false,
                'error' => $authDecision['error'] ?? 'Acceso denegado.',
            ];
            if (isset($authDecision['required_plan'])) {
                $payload['required_plan'] = $authDecision['required_plan'];
            }
            if (!empty($authDecision['module_locked'])) {
                $payload['module_locked'] = true;
                $payload['required_module'] = $authDecision['required_module'] ?? null;
            }
            echo json_encode($payload, JSON_UNESCAPED_UNICODE);
            exit;
        }
        
        try {
            $controller = new $controllerName();
            $controller->$actionName(...$vars);
        } catch (\Throwable $e) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code(500);
            $msg = ErrorResponder::logAndMessage($e, 'FrontController');
            echo json_encode(['success' => false, 'error' => $msg], JSON_UNESCAPED_UNICODE);
        }
        break;
}
