<?php

namespace App\Modules\Territory\Infrastructure;

use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Security\ErrorResponder;
use App\Shared\Infrastructure\Security\RateLimiter;

class TerritoryController {
    private BarrioRepository $barrioRepository;
    private DomicilioRepository $domicilioRepository;
    private EscuelaRepository $escuelaRepository;

    public function __construct() {
        $this->barrioRepository = new BarrioRepository();
        $this->domicilioRepository = new DomicilioRepository();
        $this->escuelaRepository = new EscuelaRepository();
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
     * Get geolocated citizens for the map with strict server-side filtering.
     * Never dumps all unassigned padrón voters: defaults to relevant groups only
     * (ayudados, punteros & their voters, and family groups), except for targeted
     * autocomplete search queries (`q`, max 25 results).
     */
    public function obtenerGeolocalizados(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        $allowedCategories = ['relevantes', 'ayudados', 'punteros', 'familias'];
        $rawCategory = strtolower(trim((string)($_GET['categoria'] ?? 'relevantes')));
        $categoria = in_array($rawCategory, $allowedCategories, true) ? $rawCategory : 'relevantes';

        $searchQ = trim((string)($_GET['q'] ?? ''));
        $isSearchMode = mb_strlen($searchQ, 'UTF-8') >= 2;

        $circuito = trim((string)($_GET['circuito'] ?? ''));
        if ($circuito === 'all') {
            $circuito = '';
        }

        $barrioId = isset($_GET['barrio_id']) && $_GET['barrio_id'] !== '' && $_GET['barrio_id'] !== 'all'
            ? (int)$_GET['barrio_id']
            : 0;

        $edadMin = isset($_GET['edad_min']) && $_GET['edad_min'] !== '' ? max(0, (int)$_GET['edad_min']) : null;
        $edadMax = isset($_GET['edad_max']) && $_GET['edad_max'] !== '' ? min(130, (int)$_GET['edad_max']) : null;

        try {
            $db = \App\Shared\Infrastructure\Database\PDOConnection::getConnection();

            $sql = "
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
                    d.barrio_id,
                    b.nombre AS barrio_nombre,
                    d.localidad,
                    fam.familia_id,
                    fam.nombre_familia,
                    COALESCE(g.total_gestiones, 0) AS total_gestiones
                FROM personas p
                INNER JOIN domicilios d ON d.persona_id = p.id
                INNER JOIN barrios b ON d.barrio_id = b.id
                LEFT JOIN (
                    SELECT persona_id, COUNT(*) AS total_gestiones
                    FROM gestiones
                    WHERE organizacion_id = ?
                    GROUP BY persona_id
                ) g ON g.persona_id = p.id
                LEFT JOIN (
                    SELECT fp.persona_id, MIN(f.id) AS familia_id, MIN(f.nombre_familia) AS nombre_familia
                    FROM familia_persona fp
                    INNER JOIN familias f ON fp.familia_id = f.id
                    WHERE f.organizacion_id = ?
                    GROUP BY fp.persona_id
                ) fam ON fam.persona_id = p.id
                WHERE p.organizacion_id = ?
                  AND p.estado_padron <> 'baja_padron'
                  AND d.latitud IS NOT NULL
                  AND d.longitud IS NOT NULL
            ";

            $params = [$tenantId, $tenantId, $tenantId];

            if ($isSearchMode) {
                $terms = preg_split('/\s+/u', $searchQ, -1, PREG_SPLIT_NO_EMPTY) ?: [];
                foreach (array_slice($terms, 0, 5) as $term) {
                    $like = '%' . $term . '%';
                    $sql .= " AND (p.dni LIKE ? OR p.nombre LIKE ? OR p.apellido LIKE ?)";
                    $params[] = $like;
                    $params[] = $like;
                    $params[] = $like;
                }
            } else {
                // Strictly restrict map layer to operationally relevant citizens — never dump all unassigned voters
                if ($categoria === 'ayudados') {
                    $sql .= " AND COALESCE(g.total_gestiones, 0) > 0";
                } elseif ($categoria === 'punteros') {
                    $sql .= " AND (p.es_puntero = 1 OR p.puntero_id IS NOT NULL)";
                } elseif ($categoria === 'familias') {
                    $sql .= " AND fam.familia_id IS NOT NULL";
                } else {
                    $sql .= " AND (COALESCE(g.total_gestiones, 0) > 0 OR p.es_puntero = 1 OR p.puntero_id IS NOT NULL OR fam.familia_id IS NOT NULL)";
                }
            }

            if ($circuito !== '') {
                $sql .= " AND p.circuito_votacion = ?";
                $params[] = $circuito;
            }

            if ($barrioId > 0) {
                $sql .= " AND d.barrio_id = ?";
                $params[] = $barrioId;
            }

            if ($edadMin !== null) {
                $sql .= " AND p.fecha_nacimiento IS NOT NULL AND TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) >= ?";
                $params[] = $edadMin;
            }

            if ($edadMax !== null) {
                $sql .= " AND p.fecha_nacimiento IS NOT NULL AND TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) <= ?";
                $params[] = $edadMax;
            }

            $maxRows = $isSearchMode ? 25 : 2000;
            $fetchLimit = $maxRows + 1;
            $sql .= " ORDER BY p.apellido ASC, p.nombre ASC LIMIT {$fetchLimit}";

            $stmt = $db->prepare($sql);
            $stmt->execute($params);
            $data = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            $truncado = count($data) > $maxRows;
            if ($truncado) {
                array_pop($data);
            }

            $this->sendJson([
                'success' => true,
                'data' => $data,
                'meta' => [
                    'total' => count($data),
                    'truncado' => $truncado,
                    'limite' => $maxRows,
                    'categoria' => $isSearchMode ? 'busqueda' : $categoria
                ]
            ]);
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
     * List all schools (including inactive or missing coordinates) for configuration CRUD.
     */
    public function listarEscuelasAdmin(): void {
        $this->enforceAuth();
        $search = isset($_GET['search']) ? trim((string)$_GET['search']) : null;

        try {
            $data = $this->escuelaRepository->listAll($search);
            $this->sendJson(['success' => true, 'data' => $data]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * Create a voting school with exact geolocation.
     */
    public function crearEscuela(): void {
        $this->enforceAuth();

        try {
            $id = $this->escuelaRepository->create($_POST);
            $nombre = trim((string)($_POST['nombre'] ?? ''));
            AuditLogger::log('alta', "Creada escuela de votación ID $id ($nombre)");
            $this->sendJson([
                'success' => true,
                'message' => 'Escuela creada correctamente.',
                'data' => ['id' => $id]
            ], 201);
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 409);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * Update a voting school and its exact coordinates.
     */
    public function actualizarEscuela(int $id): void {
        $this->enforceAuth();

        try {
            $this->escuelaRepository->update($id, $_POST);
            $nombre = trim((string)($_POST['nombre'] ?? ''));
            AuditLogger::log('modificacion', "Actualizada escuela de votación ID $id ($nombre)");
            $this->sendJson([
                'success' => true,
                'message' => 'Escuela actualizada correctamente.'
            ]);
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $status = str_contains($e->getMessage(), 'no existe') ? 404 : 409;
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], $status);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'TerritoryController'), 500);
        }
    }

    /**
     * Delete a voting school.
     */
    public function eliminarEscuela(int $id): void {
        $this->enforceAuth();

        try {
            $existing = $this->escuelaRepository->findById($id);
            if (!$existing) {
                $this->sendJson(['success' => false, 'error' => 'La escuela no existe o no pertenece a su organización.'], 404);
                return;
            }
            $this->escuelaRepository->delete($id);
            AuditLogger::log('baja', "Eliminada escuela de votación ID $id ({$existing['nombre']})");
            $this->sendJson([
                'success' => true,
                'message' => 'Escuela eliminada correctamente.'
            ]);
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
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
    }
}

