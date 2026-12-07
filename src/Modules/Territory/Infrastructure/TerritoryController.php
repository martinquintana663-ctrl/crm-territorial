<?php

namespace App\Modules\Territory\Infrastructure;

use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Security\ErrorResponder;
use App\Shared\Infrastructure\Security\RateLimiter;

class TerritoryController {
    private BarrioRepository $barrioRepository;
    private DomicilioRepository $domicilioRepository;

    public function __construct() {
        $this->barrioRepository = new BarrioRepository();
        $this->domicilioRepository = new DomicilioRepository();
    }

    /**
     * Enforce authentication, return current user.
     */
    private function enforceAuth(): array {
        $user = TenantContext::getCurrentUser();
        if (!$user) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado.'], 401);
            exit;
        }
        return $user;
    }

    /**
     * Search barrios by name via query parameter 'q'.
     */
    public function buscarBarrios(): void {
        $this->enforceAuth();
        $query = trim($_GET['q'] ?? '');

        $barrios = $this->barrioRepository->searchByName($query);
        $this->sendJson(['success' => true, 'data' => $barrios]);
    }

    /**
     * Create a new tenant-scoped barrio (or global if SuperAdmin).
     */
    public function crearBarrio(): void {
        $user = $this->enforceAuth();

        $rateLimiter = new RateLimiter();
        $rl = $rateLimiter->hit('territory_crear_barrio', 'user_' . (int)($user['id'] ?? 0), 20, 3600);
        if (!$rl['allowed']) {
            header('Retry-After: ' . $rl['retryAfter']);
            $this->sendJson(['success' => false, 'error' => 'Demasiadas solicitudes para crear barrios. Intentá más tarde.'], 429);
            return;
        }

        $nombre = trim($_POST['nombre'] ?? '');
        $localidad = trim($_POST['localidad'] ?? '');

        if (empty($nombre) || empty($localidad)) {
            $this->sendJson(['success' => false, 'error' => 'El nombre y la localidad son obligatorios.'], 400);
            return;
        }

        if (mb_strlen($nombre, 'UTF-8') < 2 || mb_strlen($nombre, 'UTF-8') > 100) {
            $this->sendJson(['success' => false, 'error' => 'El nombre del barrio debe tener entre 2 y 100 caracteres.'], 400);
            return;
        }

        if (mb_strlen($localidad, 'UTF-8') < 2 || mb_strlen($localidad, 'UTF-8') > 100) {
            $this->sendJson(['success' => false, 'error' => 'La localidad del barrio debe tener entre 2 y 100 caracteres.'], 400);
            return;
        }

        // Check duplicates
        $existente = $this->barrioRepository->findByNameAndLocalidad($nombre, $localidad);
        if ($existente) {
            $this->sendJson(['success' => false, 'error' => 'Ya existe un barrio con ese nombre y localidad.'], 409);
            return;
        }

        try {
            $barrioId = $this->barrioRepository->create($nombre, $localidad);
            AuditLogger::log('alta', "Creado barrio: $nombre ($localidad)");
            
            $this->sendJson([
                'success' => true,
                'message' => 'Barrio creado exitosamente.',
                'data' => [
                    'id' => $barrioId,
                    'nombre' => $nombre,
                    'localidad' => $localidad
                ]
            ], 201);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * List all domicilios of the tenant.
     */
    public function listarDomicilios(): void {
        $this->enforceAuth();

        $domicilios = $this->domicilioRepository->listAllWithBarrio();
        $this->sendJson(['success' => true, 'data' => $domicilios]);
    }

    /**
     * Create a new Domicilio.
     */
    public function crearDomicilio(): void {
        $this->enforceAuth();

        $personaId = (int)($_POST['persona_id'] ?? 0);
        $calle = trim($_POST['calle'] ?? '');
        $numero = trim($_POST['numero'] ?? '');
        $barrioId = (int)($_POST['barrio_id'] ?? 0);
        $localidad = trim($_POST['localidad'] ?? '');
        $latitud = isset($_POST['latitud']) && $_POST['latitud'] !== '' ? (float)$_POST['latitud'] : null;
        $longitud = isset($_POST['longitud']) && $_POST['longitud'] !== '' ? (float)$_POST['longitud'] : null;

        if ($personaId <= 0 || empty($calle) || $barrioId <= 0 || empty($localidad)) {
            $this->sendJson(['success' => false, 'error' => 'La persona, calle, barrio y localidad son obligatorios.'], 400);
            return;
        }

        // Verify barrio exists
        $barrio = $this->barrioRepository->findById($barrioId);
        if (!$barrio) {
            $this->sendJson(['success' => false, 'error' => 'El barrio seleccionado no existe.'], 400);
            return;
        }

        try {
            $domicilioId = $this->domicilioRepository->create([
                'persona_id' => $personaId,
                'calle' => $calle,
                'numero' => $numero,
                'barrio_id' => $barrioId,
                'localidad' => $localidad,
                'latitud' => $latitud,
                'longitud' => $longitud
            ]);

            AuditLogger::log('alta', "Creado domicilio ID $domicilioId para persona ID $personaId: $calle $numero, $localidad");

            $this->sendJson([
                'success' => true,
                'message' => 'Domicilio registrado correctamente.',
                'data' => [
                    'id' => $domicilioId,
                    'persona_id' => $personaId,
                    'calle' => $calle,
                    'numero' => $numero,
                    'barrio_id' => $barrioId,
                    'barrio_nombre' => $barrio['nombre'],
                    'localidad' => $localidad,
                    'latitud' => $latitud,
                    'longitud' => $longitud
                ]
            ], 201);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * Get all geolocated citizens (with lat/long) for the map, grouping their details.
     */
    public function obtenerGeolocalizados(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $db = \App\Shared\Infrastructure\Database\PDOConnection::getConnection();
            $stmt = $db->prepare("
                SELECT 
                    p.id, 
                    p.nombre, 
                    p.apellido, 
                    p.dni, 
                    p.telefono, 
                    p.fecha_nacimiento, 
                    p.sexo,
                    p.escuela_votacion,
                    p.mesa_votacion,
                    p.circuito_votacion,
                    p.es_puntero,
                    p.puntero_id,
                    d.calle, 
                    d.numero, 
                    d.latitud, 
                    d.longitud, 
                    b.nombre AS barrio_nombre,
                    d.localidad,
                    fam.nombre_familia,
                    (SELECT COUNT(*) FROM gestiones g WHERE g.persona_id = p.id AND g.organizacion_id = ?) AS total_gestiones
                FROM personas p
                INNER JOIN domicilios d ON d.persona_id = p.id
                INNER JOIN barrios b ON d.barrio_id = b.id
                LEFT JOIN familia_persona fp ON p.id = fp.persona_id
                LEFT JOIN familias fam ON fp.familia_id = fam.id
                WHERE p.organizacion_id = ? AND p.estado_padron <> 'baja_padron' AND d.latitud IS NOT NULL AND d.longitud IS NOT NULL
                ORDER BY p.apellido ASC, p.nombre ASC
            ");
            $stmt->execute([$tenantId, $tenantId]);
            $data = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            $this->sendJson(['success' => true, 'data' => $data]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * Get all schools for the organization.
     */
    public function obtenerEscuelas(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $db = \App\Shared\Infrastructure\Database\PDOConnection::getConnection();
            $stmt = $db->prepare("
                SELECT id, nombre, direccion, localidad, latitud, longitud 
                FROM escuelas_votacion 
                WHERE organizacion_id = ? AND activa = 1 AND latitud IS NOT NULL AND longitud IS NOT NULL
                ORDER BY nombre ASC
            ");
            $stmt->execute([$tenantId]);
            $data = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            $this->sendJson(['success' => true, 'data' => $data]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * List all visit types.
     */
    public function listarTiposVisita(): void {
        $this->enforceAuth();
        try {
            $db = \App\Shared\Infrastructure\Database\PDOConnection::getConnection();
            $stmt = $db->query("SELECT id, nombre FROM tipos_visita ORDER BY id ASC");
            $this->sendJson(['success' => true, 'data' => $stmt->fetchAll(\PDO::FETCH_ASSOC)]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * List all barrios.
     */
    public function listarTodosBarrios(): void {
        $this->enforceAuth();
        try {
            $barrios = $this->barrioRepository->all();
            $this->sendJson(['success' => true, 'data' => $barrios]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * Send structured JSON response.
     */
    private function sendJson(array $data, int $statusCode = 200): void {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }
}

