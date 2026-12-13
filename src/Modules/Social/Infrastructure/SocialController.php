<?php

namespace App\Modules\Social\Infrastructure;

use App\Modules\Social\Application\PadronHelper;
use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Security\ErrorResponder;
use App\Shared\Infrastructure\Storage\StoragePath;
use App\Shared\Infrastructure\Storage\UploadSecurity;
use App\Shared\Infrastructure\Database\PDOConnection;
use App\Modules\Territory\Infrastructure\DomicilioRepository;
use App\Modules\Territory\Infrastructure\BarrioRepository;
use Exception;

class SocialController {
    private PersonaRepository $personaRepository;
    private DomicilioRepository $domicilioRepository;
    private FamiliaRepository $familiaRepository;
    private GestionRepository $gestionRepository;

    public function __construct() {
        $this->personaRepository = new PersonaRepository();
        $this->domicilioRepository = new DomicilioRepository();
        $this->familiaRepository = new FamiliaRepository();
        $this->gestionRepository = new GestionRepository();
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
     * List personas simply (id, name, surname, dni) for forms and lists.
     */
    public function listarPersonasSimple(): void {
        $this->enforceAuth();

        $search = isset($_GET['search']) ? trim((string)$_GET['search']) : null;
        $limit = isset($_GET['limit']) && $_GET['limit'] !== '' ? (int)$_GET['limit'] : null;

        try {
            $personas = $this->personaRepository->listSimple($search, $limit);
            $this->sendJson(['success' => true, 'data' => $personas]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * List personas with search filters and full fields.
     * Uses server-side pagination when `page` or `limit` query params are provided (limit clamped 10..100).
     */
    public function listarPersonas(): void {
        $this->enforceAuth();

        $filters = [
            'search' => trim($_GET['search'] ?? ''),
            'barrio_id' => isset($_GET['barrio_id']) && $_GET['barrio_id'] !== '' ? (int)$_GET['barrio_id'] : null,
            'puntero_id' => isset($_GET['puntero_id']) && $_GET['puntero_id'] !== '' ? (int)$_GET['puntero_id'] : null,
            'circuito_votacion' => isset($_GET['circuito_votacion']) && $_GET['circuito_votacion'] !== '' ? trim($_GET['circuito_votacion']) : null,
            'rango_edad' => isset($_GET['rango_edad']) && $_GET['rango_edad'] !== '' ? trim($_GET['rango_edad']) : null,
            'tipo_gestion_pendiente_id' => isset($_GET['tipo_gestion_pendiente_id']) && $_GET['tipo_gestion_pendiente_id'] !== '' ? (int)$_GET['tipo_gestion_pendiente_id'] : null,
            'estado_padron' => isset($_GET['estado_padron']) && $_GET['estado_padron'] !== '' ? trim($_GET['estado_padron']) : null
        ];

        $isPaginated = isset($_GET['page']) || isset($_GET['limit']);

        try {
            if ($isPaginated) {
                $page = max(1, (int)($_GET['page'] ?? 1));
                $limit = max(10, min(100, (int)($_GET['limit'] ?? 10)));
                $result = $this->personaRepository->listPaginated($filters, $page, $limit);
                $this->sendJson([
                    'success' => true,
                    'data' => $result['data'],
                    'pagination' => $result['pagination']
                ]);
                return;
            }

            $personas = $this->personaRepository->listAll($filters);
            $this->sendJson(['success' => true, 'data' => $personas]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Get detail of a single persona including domicilio and family members.
     */
    public function obtenerPersona(int $id): void {
        $this->enforceAuth();

        try {
            $persona = $this->personaRepository->findByIdWithDomicilio($id);
            if (!$persona) {
                $this->sendJson(['success' => false, 'error' => 'La persona no existe o no tiene acceso.'], 404);
                return;
            }

            // Load family association if any
            $familiaInfo = $this->familiaRepository->findByPersona($id);
            $familia = null;
            if ($familiaInfo) {
                $familia = [
                    'id' => $familiaInfo['id'],
                    'nombre_familia' => $familiaInfo['nombre_familia'],
                    'parentesco' => $familiaInfo['parentesco'],
                    'miembros' => $this->familiaRepository->findMembers($familiaInfo['id'])
                ];
            }

            $this->sendJson([
                'success' => true,
                'data' => [
                    'persona' => $persona,
                    'familia' => $familia
                ]
            ]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Create a new Persona and optionally their Domicilio in a single atomic transaction.
     */
    public function crearPersona(): void {
        $this->enforceAuth();

        $dni = trim($_POST['dni'] ?? '');
        $nombre = trim($_POST['nombre'] ?? '');
        $apellido = trim($_POST['apellido'] ?? '');
        $telefono = trim($_POST['telefono'] ?? '');
        $fechaNacimiento = trim($_POST['fecha_nacimiento'] ?? '');
        $sexo = trim($_POST['sexo'] ?? '');
        $observaciones = trim($_POST['observaciones'] ?? '');
        $escuelaVotacion = trim($_POST['escuela_votacion'] ?? '');
        $mesaVotacion = trim($_POST['mesa_votacion'] ?? '');
        $circuitoVotacion = trim($_POST['circuito_votacion'] ?? '');

        // Domicilio params (optional)
        $hasDomicilio = !empty($_POST['calle']);
        $calle = trim($_POST['calle'] ?? '');
        $numero = trim($_POST['numero'] ?? '');
        $barrioId = (int)($_POST['barrio_id'] ?? 0);
        $localidad = trim($_POST['localidad'] ?? '');
        $latitud = isset($_POST['latitud']) && $_POST['latitud'] !== '' ? (float)$_POST['latitud'] : null;
        $longitud = isset($_POST['longitud']) && $_POST['longitud'] !== '' ? (float)$_POST['longitud'] : null;

        $esPuntero = isset($_POST['es_puntero']) ? (int)$_POST['es_puntero'] : 0;
        $punteroId = isset($_POST['puntero_id']) && $_POST['puntero_id'] !== '' ? (int)$_POST['puntero_id'] : null;

        if ($esPuntero === 1) {
            $punteroId = null;
        }

        if (empty($dni) || empty($nombre) || empty($apellido) || empty($sexo)) {
            $this->sendJson(['success' => false, 'error' => 'El DNI, nombre, apellido y sexo son obligatorios.'], 400);
            return;
        }

        if (!in_array($sexo, ['M', 'F', 'X'])) {
            $this->sendJson(['success' => false, 'error' => 'El sexo ingresado no es válido (M, F o X).'], 400);
            return;
        }

        if ($hasDomicilio && ($barrioId <= 0 || empty($localidad))) {
            $this->sendJson(['success' => false, 'error' => 'Si completa la dirección, el barrio y la localidad son obligatorios.'], 400);
            return;
        }

        $tenantId = TenantContext::getTenantId();

        // Check if DNI is unique within the organization
        if ($this->personaRepository->existsDniInOrg($dni, $tenantId)) {
            $this->sendJson(['success' => false, 'error' => 'Ya existe una persona registrada con ese DNI en su organización.'], 409);
            return;
        }

        $db = PDOConnection::getConnection();
        
        try {
            $db->beginTransaction();

            $personaId = $this->personaRepository->create([
                'dni' => $dni,
                'nombre' => $nombre,
                'apellido' => $apellido,
                'telefono' => $telefono ?: null,
                'fecha_nacimiento' => $fechaNacimiento ?: null,
                'sexo' => $sexo,
                'observaciones' => $observaciones ?: null,
                'escuela_votacion' => $escuelaVotacion ?: null,
                'mesa_votacion' => $mesaVotacion ?: null,
                'circuito_votacion' => $circuitoVotacion ?: null,
                'es_puntero' => $esPuntero,
                'puntero_id' => $punteroId
            ]);

            $domicilioId = null;
            if ($hasDomicilio) {
                $domicilioId = $this->domicilioRepository->create([
                    'persona_id' => $personaId,
                    'calle' => $calle,
                    'numero' => $numero ?: null,
                    'barrio_id' => $barrioId,
                    'localidad' => $localidad,
                    'latitud' => $latitud,
                    'longitud' => $longitud,
                    'origen' => 'sistema',
                    'editado_manual' => 1
                ]);
            }

            $db->commit();
            AuditLogger::log('alta', "Creado ciudadano ID $personaId ($apellido, $nombre) con Domicilio ID " . ($domicilioId ?: 'N/A'));

            $this->sendJson([
                'success' => true,
                'message' => 'Persona registrada correctamente.',
                'data' => [
                    'id' => $personaId,
                    'dni' => $dni,
                    'nombre' => $nombre,
                    'apellido' => $apellido,
                    'domicilio_id' => $domicilioId
                ]
            ], 201);

        } catch (\DomainException $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Update existing Persona.
     */
    public function actualizarPersona(int $id): void {
        $this->enforceAuth();

        $persona = $this->personaRepository->findById($id);
        if (!$persona) {
            $this->sendJson(['success' => false, 'error' => 'La persona no existe o no tiene acceso.'], 404);
            return;
        }

        $dni = trim($_POST['dni'] ?? '');
        $nombre = trim($_POST['nombre'] ?? '');
        $apellido = trim($_POST['apellido'] ?? '');
        $telefono = trim($_POST['telefono'] ?? '');
        $fechaNacimiento = trim($_POST['fecha_nacimiento'] ?? '');
        $sexo = trim($_POST['sexo'] ?? '');
        $observaciones = trim($_POST['observaciones'] ?? '');
        $escuelaVotacion = trim($_POST['escuela_votacion'] ?? '');
        $mesaVotacion = trim($_POST['mesa_votacion'] ?? '');
        $circuitoVotacion = trim($_POST['circuito_votacion'] ?? '');

        // Domicilio params (optional)
        $hasDomicilio = !empty($_POST['calle']);
        $calle = trim($_POST['calle'] ?? '');
        $numero = trim($_POST['numero'] ?? '');
        $barrioId = (int)($_POST['barrio_id'] ?? 0);
        $localidad = trim($_POST['localidad'] ?? '');
        $latitud = isset($_POST['latitud']) && $_POST['latitud'] !== '' ? (float)$_POST['latitud'] : null;
        $longitud = isset($_POST['longitud']) && $_POST['longitud'] !== '' ? (float)$_POST['longitud'] : null;

        $esPuntero = isset($_POST['es_puntero']) ? (int)$_POST['es_puntero'] : 0;
        $punteroId = isset($_POST['puntero_id']) && $_POST['puntero_id'] !== '' ? (int)$_POST['puntero_id'] : null;

        if ($esPuntero === 1) {
            $punteroId = null;
        }

        if ($punteroId !== null && $punteroId === $id) {
            $this->sendJson(['success' => false, 'error' => 'Una persona no puede ser su propio puntero político.'], 400);
            return;
        }

        if (empty($dni) || empty($nombre) || empty($apellido) || empty($sexo)) {
            $this->sendJson(['success' => false, 'error' => 'El DNI, nombre, apellido y sexo son obligatorios.'], 400);
            return;
        }

        if (!in_array($sexo, ['M', 'F', 'X'])) {
            $this->sendJson(['success' => false, 'error' => 'El sexo ingresado no es válido (M, F o X).'], 400);
            return;
        }

        if ($hasDomicilio && ($barrioId <= 0 || empty($localidad))) {
            $this->sendJson(['success' => false, 'error' => 'Si completa la dirección, el barrio y la localidad son obligatorios.'], 400);
            return;
        }

        $tenantId = TenantContext::getTenantId();

        // Check unique DNI (excluding this persona id)
        if ($this->personaRepository->existsDniInOrg($dni, $tenantId, $id)) {
            $this->sendJson(['success' => false, 'error' => 'Ya existe otra persona registrada con ese DNI.'], 409);
            return;
        }

        $db = PDOConnection::getConnection();

        try {
            $db->beginTransaction();

            $this->personaRepository->update($id, [
                'dni' => $dni,
                'nombre' => $nombre,
                'apellido' => $apellido,
                'telefono' => $telefono ?: null,
                'fecha_nacimiento' => $fechaNacimiento ?: null,
                'sexo' => $sexo,
                'observaciones' => $observaciones ?: null,
                'escuela_votacion' => $escuelaVotacion ?: null,
                'mesa_votacion' => $mesaVotacion ?: null,
                'circuito_votacion' => $circuitoVotacion ?: null,
                'es_puntero' => $esPuntero,
                'puntero_id' => $punteroId
            ]);

            // Domicilio logic (update, insert, or delete) — only flag editado_manual = 1 if address actually changed
            $stmtDom = $db->prepare("SELECT id, calle, numero, barrio_id, localidad, latitud, longitud, origen, editado_manual FROM domicilios WHERE persona_id = ? LIMIT 1");
            $stmtDom->execute([$id]);
            $existingDom = $stmtDom->fetch(\PDO::FETCH_ASSOC) ?: null;
            $domicilioId = $existingDom ? (int)$existingDom['id'] : null;

            $domicilioChanged = PadronHelper::hasManualDomicilioChanged(
                $existingDom,
                $hasDomicilio,
                $calle,
                $numero ?: null,
                $barrioId,
                $localidad,
                $latitud,
                $longitud
            );

            if ($hasDomicilio) {
                if ($domicilioId) {
                    if ($domicilioChanged) {
                        $stmtUpdateDom = $db->prepare("
                            UPDATE domicilios 
                            SET calle = ?, numero = ?, barrio_id = ?, localidad = ?, latitud = ?, longitud = ?, origen = 'sistema', editado_manual = 1
                            WHERE id = ?
                        ");
                        $stmtUpdateDom->execute([
                            $calle,
                            $numero ?: null,
                            $barrioId,
                            $localidad,
                            $latitud,
                            $longitud,
                            $domicilioId
                        ]);
                    }
                } else {
                    $stmtInsertDom = $db->prepare("
                        INSERT INTO domicilios (persona_id, calle, numero, barrio_id, localidad, latitud, longitud, origen, editado_manual) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, 'sistema', 1)
                    ");
                    $stmtInsertDom->execute([
                        $id,
                        $calle,
                        $numero ?: null,
                        $barrioId,
                        $localidad,
                        $latitud,
                        $longitud
                    ]);
                }
            } else {
                if ($domicilioId) {
                    $stmtDeleteDom = $db->prepare("DELETE FROM domicilios WHERE id = ?");
                    $stmtDeleteDom->execute([$domicilioId]);
                }
            }

            $db->commit();
            AuditLogger::log('modificacion', "Modificado ciudadano ID $id ($apellido, $nombre)");
            $this->sendJson(['success' => true, 'message' => 'Ficha de persona actualizada correctamente.']);
        } catch (\DomainException $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Delete Persona (and Domicilio through database cascade or explicit call).
     */
    public function eliminarPersona(int $id): void {
        $this->enforceAuth();

        $persona = $this->personaRepository->findById($id);
        if (!$persona) {
            $this->sendJson(['success' => false, 'error' => 'La persona no existe o no tiene acceso.'], 404);
            return;
        }

        $db = PDOConnection::getConnection();

        try {
            $db->beginTransaction();

            // 1. Domicilios of persona must be manually deleted because there is no DB foreign key cascade set up
            $db->prepare("DELETE FROM domicilios WHERE persona_id = ?")->execute([$id]);

            // 2. Family relationships
            $db->prepare("DELETE FROM familia_persona WHERE persona_id = ?")->execute([$id]);

            // 3. Delete Persona
            $this->personaRepository->delete($id);

            $db->commit();
            AuditLogger::log('eliminacion', "Eliminado ciudadano ID $id");
            $this->sendJson(['success' => true, 'message' => 'Ciudadano eliminado correctamente del sistema.']);
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Create a new Family group.
     */
    public function crearFamilia(): void {
        $this->enforceAuth();

        $nombreFamilia = trim($_POST['nombre_familia'] ?? '');

        if (empty($nombreFamilia)) {
            $this->sendJson(['success' => false, 'error' => 'El nombre de la familia es obligatorio.'], 400);
            return;
        }

        try {
            $familiaId = $this->familiaRepository->createFamily($nombreFamilia);
            AuditLogger::log('alta', "Creado grupo familiar: $nombreFamilia (ID: $familiaId)");

            $this->sendJson([
                'success' => true,
                'message' => 'Grupo familiar creado correctamente.',
                'data' => [
                    'id' => $familiaId,
                    'nombre_familia' => $nombreFamilia
                ]
            ], 201);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Add member relationship.
     */
    public function asociarMiembroFamilia(int $id): void {
        $this->enforceAuth();

        $personaId = (int)($_POST['persona_id'] ?? 0);
        $parentesco = trim($_POST['parentesco'] ?? '');

        if ($personaId <= 0 || empty($parentesco)) {
            $this->sendJson(['success' => false, 'error' => 'La persona y el parentesco son obligatorios.'], 400);
            return;
        }

        try {
            $this->familiaRepository->addMember($id, $personaId, $parentesco);
            AuditLogger::log('alta', "Asociado miembro ID $personaId a familia ID $id como $parentesco");

            $this->sendJson(['success' => true, 'message' => 'Miembro agregado exitosamente al grupo familiar.']);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Remove member relationship.
     */
    public function desasociarMiembroFamilia(int $id, int $personaId): void {
        $this->enforceAuth();

        try {
            $this->familiaRepository->removeMember($id, $personaId);
            AuditLogger::log('eliminacion', "Removido miembro ID $personaId de familia ID $id");

            $this->sendJson(['success' => true, 'message' => 'Miembro removido correctamente del grupo familiar.']);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * List gestiones of a persona.
     */
    public function listarGestionesPersona(int $personaId): void {
        $this->enforceAuth();
        try {
            $gestiones = $this->gestionRepository->listarPorPersona($personaId);
            $this->sendJson(['success' => true, 'data' => $gestiones]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Create a new gestion for a persona.
     */
    public function crearGestionPersona(int $personaId): void {
        $user = $this->enforceAuth();

        $tipoGestionId = (int)($_POST['tipo_gestion_id'] ?? 0);
        $descripcion = trim($_POST['descripcion'] ?? '');

        if ($tipoGestionId <= 0 || empty($descripcion)) {
            $this->sendJson(['success' => false, 'error' => 'El tipo de gestión y la descripción son obligatorios.'], 400);
            return;
        }

        try {
            $success = $this->gestionRepository->crear($personaId, $tipoGestionId, $descripcion, $user['id']);
            if ($success) {
                AuditLogger::log('alta', "Creada gestión de tipo $tipoGestionId para persona ID $personaId");
                $this->sendJson(['success' => true, 'message' => 'Gestión registrada correctamente.']);
            } else {
                $this->sendJson(['success' => false, 'error' => 'No se pudo guardar la gestión.'], 500);
            }
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * List all assistance requests (gestiones) for the current organization.
     */
    public function listarTodasGestiones(): void {
        $this->enforceAuth();

        try {
            $gestiones = $this->gestionRepository->listarTodas();
            $this->sendJson(['success' => true, 'data' => $gestiones]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Update the state of a specific assistance request (gestión).
     */
    public function actualizarEstadoGestion(int $id): void {
        $this->enforceAuth();

        $estadoId = (int)($_POST['estado_id'] ?? 0);

        if ($estadoId <= 0) {
            $this->sendJson(['success' => false, 'error' => 'El ID de estado es obligatorio y debe ser válido.'], 400);
            return;
        }

        try {
            $success = $this->gestionRepository->actualizarEstado($id, $estadoId);
            if ($success) {
                AuditLogger::log('modificacion', "Actualizado estado de gestión ID $id a estado $estadoId");
                $this->sendJson(['success' => true, 'message' => 'Estado de gestión actualizado correctamente.']);
            } else {
                $this->sendJson(['success' => false, 'error' => 'No se pudo actualizar el estado de la gestión.'], 500);
            }
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    private function parseDashboardDateParam(?string $raw, string $paramName): array {
        if ($raw === null) {
            return ['ok' => true, 'value' => null];
        }
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return ['ok' => true, 'value' => null];
        }
        $dt = \DateTimeImmutable::createFromFormat('!Y-m-d', $trimmed);
        if (!$dt || $dt->format('Y-m-d') !== $trimmed) {
            return ['ok' => false, 'error' => "El parámetro {$paramName} debe tener formato YYYY-MM-DD."];
        }
        return ['ok' => true, 'value' => $trimmed];
    }

    /**
     * Resuelve filtros temporales, padrón de referencia y snapshot electoral para el dashboard.
     *
     * @return array{
     *   fecha_desde: ?string,
     *   fecha_hasta: ?string,
     *   padron_id: ?int,
     *   padron_referencia: ?array,
     *   modo: string,
     *   corte_electoral: string,
     *   edad_ref_date: string,
     *   has_historial: bool
     * }|null
     */
    private function resolveDashboardFilters(\PDO $db, int $tenantId): ?array {
        $desdeParsed = $this->parseDashboardDateParam(isset($_GET['fecha_desde']) ? (string)$_GET['fecha_desde'] : null, 'fecha_desde');
        if (!$desdeParsed['ok']) {
            $this->sendJson(['success' => false, 'error' => $desdeParsed['error']], 400);
            return null;
        }
        $hastaParsed = $this->parseDashboardDateParam(isset($_GET['fecha_hasta']) ? (string)$_GET['fecha_hasta'] : null, 'fecha_hasta');
        if (!$hastaParsed['ok']) {
            $this->sendJson(['success' => false, 'error' => $hastaParsed['error']], 400);
            return null;
        }

        $fechaDesde = $desdeParsed['value'];
        $fechaHasta = $hastaParsed['value'];

        if ($fechaDesde !== null && $fechaHasta !== null && $fechaDesde > $fechaHasta) {
            $this->sendJson(['success' => false, 'error' => 'fecha_desde no puede ser mayor que fecha_hasta.'], 400);
            return null;
        }

        $padronId = null;
        $padronRef = null;
        if (isset($_GET['padron_id']) && trim((string)$_GET['padron_id']) !== '') {
            $rawPadronId = filter_var($_GET['padron_id'], FILTER_VALIDATE_INT);
            if ($rawPadronId === false || $rawPadronId <= 0) {
                $this->sendJson(['success' => false, 'error' => 'padron_id inválido.'], 400);
                return null;
            }
            $padronId = (int)$rawPadronId;
            $stmtPadron = $db->prepare("
                SELECT id, nombre_archivo, localidad, nombre_eleccion, fecha_eleccion, es_vigente, finished_at, created_at
                FROM padrones_importaciones
                WHERE id = ? AND organizacion_id = ? AND estado = 'completado'
                LIMIT 1
            ");
            $stmtPadron->execute([$padronId, $tenantId]);
            $padronRef = $stmtPadron->fetch(\PDO::FETCH_ASSOC) ?: null;
            if (!$padronRef) {
                $this->sendJson(['success' => false, 'error' => 'El padrón de referencia solicitado no existe para esta organización.'], 404);
                return null;
            }
        } else {
            $stmtVigente = $db->prepare("
                SELECT id, nombre_archivo, localidad, nombre_eleccion, fecha_eleccion, es_vigente, finished_at, created_at
                FROM padrones_importaciones
                WHERE organizacion_id = ? AND estado = 'completado' AND es_vigente = 1
                ORDER BY id DESC
                LIMIT 1
            ");
            $stmtVigente->execute([$tenantId]);
            $padronRef = $stmtVigente->fetch(\PDO::FETCH_ASSOC) ?: null;
        }

        $stmtHasHist = $db->prepare("SELECT 1 FROM persona_padron_historial WHERE organizacion_id = ? LIMIT 1");
        $stmtHasHist->execute([$tenantId]);
        $hasHistorial = (bool)$stmtHasHist->fetchColumn();

        $today = date('Y-m-d');
        $nowDt = date('Y-m-d H:i:s');

        if ($padronId !== null && $padronRef !== null) {
            $isVigente = (int)($padronRef['es_vigente'] ?? 0) === 1;
            $modo = $isVigente ? 'tiempo_real' : 'corte_historico';
            if ($isVigente) {
                $corteElectoral = $nowDt;
                $edadRefDate = $today;
            } else {
                $corteElectoral = $padronRef['finished_at']
                    ?: (!empty($padronRef['fecha_eleccion']) ? $padronRef['fecha_eleccion'] . ' 23:59:59' : ($padronRef['created_at'] ?: $nowDt));
                $candidateEdadDate = !empty($padronRef['fecha_eleccion']) ? $padronRef['fecha_eleccion'] : substr($corteElectoral, 0, 10);
                $edadRefDate = $candidateEdadDate > $today ? $today : $candidateEdadDate;
            }
        } elseif ($fechaHasta !== null && $fechaHasta < $today) {
            $modo = 'corte_historico';
            $corteElectoral = $fechaHasta . ' 23:59:59';
            $edadRefDate = $fechaHasta;
        } else {
            $modo = 'tiempo_real';
            $corteElectoral = $nowDt;
            $edadRefDate = $today;
        }

        $padronMeta = $padronRef ? [
            'id' => (int)$padronRef['id'],
            'nombre_archivo' => $padronRef['nombre_archivo'],
            'localidad' => $padronRef['localidad'],
            'nombre_eleccion' => $padronRef['nombre_eleccion'],
            'fecha_eleccion' => $padronRef['fecha_eleccion'],
            'es_vigente' => (int)$padronRef['es_vigente'] === 1,
        ] : null;

        return [
            'fecha_desde' => $fechaDesde,
            'fecha_hasta' => $fechaHasta,
            'padron_id' => $padronId,
            'padron_referencia' => $padronMeta,
            'modo' => $modo,
            'corte_electoral' => $corteElectoral,
            'edad_ref_date' => $edadRefDate,
            'has_historial' => $hasHistorial,
        ];
    }

    /**
     * Construye condición SQL de rango temporal para una columna DATETIME/TIMESTAMP.
     *
     * @return array{sql: string, params: array<int, string>}
     */
    private function buildDateRangeCondition(string $column, ?string $fechaDesde, ?string $fechaHasta): array {
        $clauses = [];
        $params = [];
        if ($fechaDesde !== null) {
            $clauses[] = "{$column} >= ?";
            $params[] = $fechaDesde . ' 00:00:00';
        }
        if ($fechaHasta !== null) {
            $clauses[] = "{$column} <= ?";
            $params[] = $fechaHasta . ' 23:59:59';
        }
        return [
            'sql' => empty($clauses) ? '' : (' AND ' . implode(' AND ', $clauses)),
            'params' => $params,
        ];
    }

    /**
     * Subconsulta derivada de personas únicas asistidas en el período
     * (gestiones + visitas + entregas_beneficios).
     *
     * @return array{sql: string, params: array<int, mixed>}
     */
    private function buildAsistidosPeriodoSubquery(int $tenantId, ?string $fechaDesde, ?string $fechaHasta): array {
        $gRange = $this->buildDateRangeCondition('fecha_gestion', $fechaDesde, $fechaHasta);
        $vRange = $this->buildDateRangeCondition('fecha_visita', $fechaDesde, $fechaHasta);
        $eRange = $this->buildDateRangeCondition('fecha_entrega', $fechaDesde, $fechaHasta);

        $sql = "(
            SELECT persona_id FROM (
                SELECT persona_id FROM gestiones WHERE organizacion_id = ?{$gRange['sql']}
                UNION ALL
                SELECT persona_id FROM visitas WHERE organizacion_id = ?{$vRange['sql']}
                UNION ALL
                SELECT persona_id FROM entregas_beneficios WHERE organizacion_id = ?{$eRange['sql']}
            ) asistidos_union
            GROUP BY persona_id
        )";

        $params = array_merge(
            [$tenantId],
            $gRange['params'],
            [$tenantId],
            $vRange['params'],
            [$tenantId],
            $eRange['params']
        );

        return ['sql' => $sql, 'params' => $params];
    }

    /**
     * Subconsulta derivada con la foto electoral única por persona_id al corte indicado.
     * Si la organización no tiene historial todavía, usa personas como fallback global.
     *
     * @return array{sql: string, params: array<int, mixed>}
     */
    private function buildElectoralSnapshotSubquery(int $tenantId, bool $hasHistorial, string $corteElectoral): array {
        if ($hasHistorial) {
            $sql = "(
                SELECT
                    pph.id AS historial_id,
                    pph.persona_id,
                    pph.padron_importacion_id,
                    pph.circuito_votacion,
                    pph.escuela_votacion,
                    pph.mesa_votacion,
                    pph.estado_en_padron
                FROM persona_padron_historial pph
                INNER JOIN (
                    SELECT persona_id, MAX(id) AS max_id
                    FROM persona_padron_historial
                    WHERE organizacion_id = ?
                      AND vigente_desde <= ?
                      AND (vigente_hasta IS NULL OR vigente_hasta > ?)
                    GROUP BY persona_id
                ) latest ON latest.max_id = pph.id
            )";
            return ['sql' => $sql, 'params' => [$tenantId, $corteElectoral, $corteElectoral]];
        }

        $sql = "(
            SELECT
                NULL AS historial_id,
                p.id AS persona_id,
                p.ultimo_padron_id AS padron_importacion_id,
                p.circuito_votacion,
                p.escuela_votacion,
                p.mesa_votacion,
                CASE WHEN p.estado_padron = 'baja_padron' THEN 'baja_padron' ELSE 'activo' END AS estado_en_padron
            FROM personas p
            WHERE p.organizacion_id = ?
              AND (
                    p.estado_padron IN ('activo', 'baja_padron')
                    OR p.circuito_votacion IS NOT NULL
                    OR p.escuela_votacion IS NOT NULL
                    OR p.mesa_votacion IS NOT NULL
              )
        )";
        return ['sql' => $sql, 'params' => [$tenantId]];
    }

    public function obtenerEstadisticasDashboard(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }

        try {
            $db = PDOConnection::getConnection();
            $ctx = $this->resolveDashboardFilters($db, $tenantId);
            if ($ctx === null) {
                return;
            }

            $fechaDesde = $ctx['fecha_desde'];
            $fechaHasta = $ctx['fecha_hasta'];
            $hasHistorial = $ctx['has_historial'];
            $corteElectoral = $ctx['corte_electoral'];
            $edadRefDate = $ctx['edad_ref_date'];

            $snap = $this->buildElectoralSnapshotSubquery($tenantId, $hasHistorial, $corteElectoral);
            $asistidosSub = $this->buildAsistidosPeriodoSubquery($tenantId, $fechaDesde, $fechaHasta);

            // 1. KPIs agregados sobre el snapshot electoral + asistidos del período (sin doble conteo)
            $stmtKpis = $db->prepare("
                SELECT
                    COALESCE(SUM(CASE WHEN s.estado_en_padron = 'activo' THEN 1 ELSE 0 END), 0) AS total_personas,
                    COALESCE(SUM(CASE WHEN s.estado_en_padron = 'baja_padron' THEN 1 ELSE 0 END), 0) AS total_bajas_padron,
                    COALESCE(SUM(CASE WHEN s.estado_en_padron = 'activo' AND a.persona_id IS NOT NULL THEN 1 ELSE 0 END), 0) AS votantes_alcanzados_vigentes,
                    COALESCE(SUM(CASE WHEN s.estado_en_padron = 'baja_padron' AND a.persona_id IS NOT NULL THEN 1 ELSE 0 END), 0) AS asistidos_baja_padron,
                    COALESCE(SUM(CASE WHEN s.estado_en_padron = 'activo' AND a.persona_id IS NULL THEN 1 ELSE 0 END), 0) AS votantes_sin_cobertura
                FROM {$snap['sql']} s
                LEFT JOIN {$asistidosSub['sql']} a ON a.persona_id = s.persona_id
            ");
            $stmtKpis->execute(array_merge($snap['params'], $asistidosSub['params']));
            $snapKpis = $stmtKpis->fetch(\PDO::FETCH_ASSOC) ?: [];

            $totalPersonas = (int)($snapKpis['total_personas'] ?? 0);
            $totalBajasPadron = (int)($snapKpis['total_bajas_padron'] ?? 0);
            $votantesAlcanzadosVigentes = (int)($snapKpis['votantes_alcanzados_vigentes'] ?? 0);
            $asistidosBajaPadron = (int)($snapKpis['asistidos_baja_padron'] ?? 0);
            $votantesSinCobertura = (int)($snapKpis['votantes_sin_cobertura'] ?? 0);

            // Total asistidos únicos en el período (incluye personas manuales si tuvieron actividad)
            $stmtTotalAsistidos = $db->prepare("SELECT COUNT(*) FROM {$asistidosSub['sql']} a");
            $stmtTotalAsistidos->execute($asistidosSub['params']);
            $totalAsistidos = (int)$stmtTotalAsistidos->fetchColumn();

            // Movilidad entre padrones: asistidos vigentes cuyo circuito/escuela/mesa cambió respecto al registro activo previo
            $movilidadPadron = 0;
            if ($hasHistorial) {
                $stmtMovilidad = $db->prepare("
                    SELECT COUNT(*)
                    FROM {$snap['sql']} s
                    INNER JOIN {$asistidosSub['sql']} a ON a.persona_id = s.persona_id
                    INNER JOIN persona_padron_historial prev ON prev.id = (
                        SELECT MAX(p2.id)
                        FROM persona_padron_historial p2
                        WHERE p2.organizacion_id = ?
                          AND p2.persona_id = s.persona_id
                          AND p2.id < s.historial_id
                          AND p2.estado_en_padron = 'activo'
                    )
                    WHERE s.estado_en_padron = 'activo'
                      AND (
                            COALESCE(TRIM(prev.circuito_votacion), '') <> COALESCE(TRIM(s.circuito_votacion), '')
                         OR COALESCE(TRIM(prev.escuela_votacion), '') <> COALESCE(TRIM(s.escuela_votacion), '')
                         OR COALESCE(TRIM(prev.mesa_votacion), '') <> COALESCE(TRIM(s.mesa_votacion), '')
                      )
                ");
                $stmtMovilidad->execute(array_merge($snap['params'], $asistidosSub['params'], [$tenantId]));
                $movilidadPadron = (int)$stmtMovilidad->fetchColumn();
            }

            // Contadores de actividad en el rango
            $gRange = $this->buildDateRangeCondition('fecha_gestion', $fechaDesde, $fechaHasta);
            $stmtGest = $db->prepare("SELECT COUNT(*) FROM gestiones WHERE organizacion_id = ?{$gRange['sql']}");
            $stmtGest->execute(array_merge([$tenantId], $gRange['params']));
            $totalGestiones = (int)$stmtGest->fetchColumn();

            $vRange = $this->buildDateRangeCondition('fecha_visita', $fechaDesde, $fechaHasta);
            $stmtVis = $db->prepare("SELECT COUNT(*) FROM visitas WHERE organizacion_id = ?{$vRange['sql']}");
            $stmtVis->execute(array_merge([$tenantId], $vRange['params']));
            $totalVisitas = (int)$stmtVis->fetchColumn();

            $eRange = $this->buildDateRangeCondition('fecha_entrega', $fechaDesde, $fechaHasta);
            $stmtEnt = $db->prepare("SELECT COUNT(*) FROM entregas_beneficios WHERE organizacion_id = ?{$eRange['sql']}");
            $stmtEnt->execute(array_merge([$tenantId], $eRange['params']));
            $totalEntregas = (int)$stmtEnt->fetchColumn();

            // Gestiones by state
            $gJoinRange = $this->buildDateRangeCondition('g.fecha_gestion', $fechaDesde, $fechaHasta);
            $stmt = $db->prepare("
                SELECT eg.nombre as estado, COUNT(g.id) as cantidad
                FROM estados_gestion eg
                LEFT JOIN gestiones g
                    ON g.estado_id = eg.id
                   AND g.organizacion_id = ?{$gJoinRange['sql']}
                GROUP BY eg.id, eg.nombre
            ");
            $stmt->execute(array_merge([$tenantId], $gJoinRange['params']));
            $gestionesEstado = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            // 2. Demographics - Gender & Age groups in a single pass
            // Uses STRAIGHT_JOIN on MySQL/MariaDB so the optimizer drives from `latest` -> PK `pph` -> PK `personas`
            // instead of scanning `personas` first and repeatedly probing the derived snapshot.
            $refDateObj = new \DateTimeImmutable($edadRefDate);
            $bound18 = $refDateObj->modify('-18 years')->format('Y-m-d');
            $bound36 = $refDateObj->modify('-36 years')->format('Y-m-d');
            $bound61 = $refDateObj->modify('-61 years')->format('Y-m-d');
            $joinKw = $db->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'sqlite' ? 'INNER JOIN' : 'STRAIGHT_JOIN';

            $demoSelect = "
                SELECT
                    COALESCE(SUM(CASE WHEN p.sexo = 'M' THEN 1 ELSE 0 END), 0) AS sexo_m,
                    COALESCE(SUM(CASE WHEN p.sexo = 'F' THEN 1 ELSE 0 END), 0) AS sexo_f,
                    COALESCE(SUM(CASE WHEN p.sexo = 'X' THEN 1 ELSE 0 END), 0) AS sexo_x,
                    COALESCE(SUM(CASE WHEN p.fecha_nacimiento IS NOT NULL AND p.fecha_nacimiento > ? THEN 1 ELSE 0 END), 0) AS grupo_16_17,
                    COALESCE(SUM(CASE WHEN p.fecha_nacimiento IS NOT NULL AND p.fecha_nacimiento <= ? AND p.fecha_nacimiento > ? THEN 1 ELSE 0 END), 0) AS grupo_18_35,
                    COALESCE(SUM(CASE WHEN p.fecha_nacimiento IS NOT NULL AND p.fecha_nacimiento <= ? AND p.fecha_nacimiento > ? THEN 1 ELSE 0 END), 0) AS grupo_36_60,
                    COALESCE(SUM(CASE WHEN p.fecha_nacimiento IS NOT NULL AND p.fecha_nacimiento <= ? THEN 1 ELSE 0 END), 0) AS grupo_61_plus,
                    COALESCE(SUM(CASE WHEN p.fecha_nacimiento IS NULL THEN 1 ELSE 0 END), 0) AS sin_edad
            ";
            $demoBoundParams = [$bound18, $bound18, $bound36, $bound36, $bound61, $bound61];

            if ($hasHistorial) {
                $stmtDemo = $db->prepare("
                    {$demoSelect}
                    FROM (
                        SELECT persona_id, MAX(id) AS max_id
                        FROM persona_padron_historial
                        WHERE organizacion_id = ?
                          AND vigente_desde <= ?
                          AND (vigente_hasta IS NULL OR vigente_hasta > ?)
                        GROUP BY persona_id
                    ) latest
                    {$joinKw} persona_padron_historial pph ON pph.id = latest.max_id
                    {$joinKw} personas p ON p.id = pph.persona_id
                    WHERE pph.estado_en_padron = 'activo'
                      AND p.organizacion_id = ?
                ");
                $stmtDemo->execute(array_merge($demoBoundParams, [$tenantId, $corteElectoral, $corteElectoral, $tenantId]));
            } else {
                $stmtDemo = $db->prepare("
                    {$demoSelect}
                    FROM personas p
                    WHERE p.organizacion_id = ?
                      AND p.estado_padron <> 'baja_padron'
                      AND (
                            p.estado_padron = 'activo'
                            OR p.circuito_votacion IS NOT NULL
                            OR p.escuela_votacion IS NOT NULL
                            OR p.mesa_votacion IS NOT NULL
                      )
                ");
                $stmtDemo->execute(array_merge($demoBoundParams, [$tenantId]));
            }

            $demoRow = $stmtDemo->fetch(\PDO::FETCH_ASSOC) ?: [];
            $sexoData = [];
            foreach (['M' => 'sexo_m', 'F' => 'sexo_f', 'X' => 'sexo_x'] as $sexCode => $col) {
                $qty = (int)($demoRow[$col] ?? 0);
                if ($qty > 0) {
                    $sexoData[] = ['sexo' => $sexCode, 'cantidad' => $qty];
                }
            }
            $edadData = [
                'grupo_16_17' => (int)($demoRow['grupo_16_17'] ?? 0),
                'grupo_18_35' => (int)($demoRow['grupo_18_35'] ?? 0),
                'grupo_36_60' => (int)($demoRow['grupo_36_60'] ?? 0),
                'grupo_61_plus' => (int)($demoRow['grupo_61_plus'] ?? 0),
                'sin_edad' => (int)($demoRow['sin_edad'] ?? 0),
            ];

            // 3. Circuitos stats (sin subconsulta correlacionada ni doble conteo)
            $stmt = $db->prepare("
                SELECT
                    s.circuito_votacion as circuito,
                    COUNT(*) as total,
                    SUM(CASE WHEN a.persona_id IS NOT NULL THEN 1 ELSE 0 END) as asistidos
                FROM {$snap['sql']} s
                LEFT JOIN {$asistidosSub['sql']} a ON a.persona_id = s.persona_id
                WHERE s.estado_en_padron = 'activo'
                  AND s.circuito_votacion IS NOT NULL
                  AND s.circuito_votacion != ''
                GROUP BY s.circuito_votacion
                ORDER BY total DESC
            ");
            $stmt->execute(array_merge($snap['params'], $asistidosSub['params']));
            $circuitosData = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            // 4. Gestiones by type
            $stmt = $db->prepare("
                SELECT tg.nombre as tipo, COUNT(g.id) as cantidad
                FROM tipos_gestion tg
                LEFT JOIN gestiones g
                    ON g.tipo_gestion_id = tg.id
                   AND g.organizacion_id = ?{$gJoinRange['sql']}
                WHERE tg.organizacion_id IS NULL OR tg.organizacion_id = ?
                GROUP BY tg.id, tg.nombre
                HAVING cantidad > 0
                ORDER BY cantidad DESC
            ");
            $stmt->execute(array_merge([$tenantId], $gJoinRange['params'], [$tenantId]));
            $tiposGestionesData = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            // 5. Recent gestiones (last 5 dentro del rango)
            $stmt = $db->prepare("
                SELECT
                    g.id,
                    p.nombre as persona_nombre,
                    p.apellido as persona_apellido,
                    p.dni as persona_dni,
                    tg.nombre as tipo_nombre,
                    eg.nombre as estado_nombre,
                    g.descripcion,
                    g.fecha_gestion
                FROM gestiones g
                INNER JOIN personas p ON g.persona_id = p.id AND p.organizacion_id = g.organizacion_id
                INNER JOIN tipos_gestion tg ON g.tipo_gestion_id = tg.id AND (tg.organizacion_id IS NULL OR tg.organizacion_id = g.organizacion_id)
                INNER JOIN estados_gestion eg ON g.estado_id = eg.id
                WHERE g.organizacion_id = ?{$gJoinRange['sql']}
                ORDER BY g.fecha_gestion DESC
                LIMIT 5
            ");
            $stmt->execute(array_merge([$tenantId], $gJoinRange['params']));
            $recentGestiones = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            // 6. Padrones completados disponibles para el selector de referencia (tenant-scoped)
            $stmtPadrones = $db->prepare("
                SELECT
                    id,
                    nombre_archivo,
                    localidad,
                    nombre_eleccion,
                    fecha_eleccion,
                    es_vigente,
                    finished_at,
                    created_at
                FROM padrones_importaciones
                WHERE organizacion_id = ? AND estado = 'completado'
                ORDER BY id DESC
                LIMIT 30
            ");
            $stmtPadrones->execute([$tenantId]);
            $padronesDisponibles = $stmtPadrones->fetchAll(\PDO::FETCH_ASSOC);

            $this->sendJson([
                'success' => true,
                'data' => [
                    'meta' => [
                        'modo' => $ctx['modo'],
                        'fecha_desde' => $fechaDesde,
                        'fecha_hasta' => $fechaHasta,
                        'corte_electoral' => $corteElectoral,
                        'padron_referencia' => $ctx['padron_referencia'],
                    ],
                    'padrones_disponibles' => $padronesDisponibles,
                    'kpis' => [
                        'total_personas' => $totalPersonas,
                        'total_bajas_padron' => $totalBajasPadron,
                        'total_asistidos' => $totalAsistidos,
                        'votantes_alcanzados_vigentes' => $votantesAlcanzadosVigentes,
                        'asistidos_baja_padron' => $asistidosBajaPadron,
                        'votantes_sin_cobertura' => $votantesSinCobertura,
                        'movilidad_padron' => $movilidadPadron,
                        'cobertura_porcentaje' => $totalPersonas > 0 ? round(($votantesAlcanzadosVigentes / $totalPersonas) * 100, 1) : 0,
                        'total_gestiones' => $totalGestiones,
                        'total_visitas' => $totalVisitas,
                        'total_entregas' => $totalEntregas,
                        'estados' => $gestionesEstado
                    ],
                    'demographics' => [
                        'sexo' => $sexoData,
                        'edad' => $edadData
                    ],
                    'circuitos' => $circuitosData,
                    'tipos_gestiones' => $tiposGestionesData,
                    'recent_gestiones' => $recentGestiones
                ]
            ]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    public function obtenerEstadisticasEscuelas(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }

        try {
            $db = PDOConnection::getConnection();
            $ctx = $this->resolveDashboardFilters($db, $tenantId);
            if ($ctx === null) {
                return;
            }

            $snap = $this->buildElectoralSnapshotSubquery($tenantId, $ctx['has_historial'], $ctx['corte_electoral']);
            $asistidosSub = $this->buildAsistidosPeriodoSubquery($tenantId, $ctx['fecha_desde'], $ctx['fecha_hasta']);

            $stmt = $db->prepare("
                SELECT
                    s.escuela_votacion AS escuela,
                    COUNT(*) AS total_voto,
                    COUNT(DISTINCT NULLIF(TRIM(s.mesa_votacion), '')) AS total_mesas,
                    COUNT(a.persona_id) AS total_ayudados
                FROM {$snap['sql']} s
                LEFT JOIN {$asistidosSub['sql']} a ON a.persona_id = s.persona_id
                WHERE s.estado_en_padron = 'activo'
                  AND s.escuela_votacion IS NOT NULL
                  AND s.escuela_votacion != ''
                GROUP BY s.escuela_votacion
                ORDER BY total_voto DESC
            ");
            $stmt->execute(array_merge($snap['params'], $asistidosSub['params']));
            $data = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            $this->sendJson([
                'success' => true,
                'meta' => [
                    'modo' => $ctx['modo'],
                    'fecha_desde' => $ctx['fecha_desde'],
                    'fecha_hasta' => $ctx['fecha_hasta'],
                    'corte_electoral' => $ctx['corte_electoral'],
                ],
                'data' => $data,
            ]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    public function obtenerMesasPorEscuela(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }

        $escuela = trim((string)($_GET['escuela'] ?? ''));
        if ($escuela === '') {
            $this->sendJson(['success' => false, 'error' => 'Debe indicar el nombre de la escuela.'], 400);
            return;
        }

        try {
            $db = PDOConnection::getConnection();
            $ctx = $this->resolveDashboardFilters($db, $tenantId);
            if ($ctx === null) {
                return;
            }

            $snap = $this->buildElectoralSnapshotSubquery($tenantId, $ctx['has_historial'], $ctx['corte_electoral']);
            $asistidosSub = $this->buildAsistidosPeriodoSubquery($tenantId, $ctx['fecha_desde'], $ctx['fecha_hasta']);

            $stmt = $db->prepare("
                SELECT
                    COALESCE(NULLIF(TRIM(s.mesa_votacion), ''), 'Sin mesa') AS mesa,
                    COALESCE(NULLIF(TRIM(s.circuito_votacion), ''), '-') AS circuito,
                    COUNT(*) AS total_voto,
                    COUNT(a.persona_id) AS total_ayudados
                FROM {$snap['sql']} s
                LEFT JOIN {$asistidosSub['sql']} a ON a.persona_id = s.persona_id
                WHERE s.estado_en_padron = 'activo'
                  AND s.escuela_votacion = ?
                GROUP BY mesa, circuito
                ORDER BY
                    CASE WHEN mesa = 'Sin mesa' THEN 1 ELSE 0 END ASC,
                    CAST(mesa AS UNSIGNED) ASC,
                    mesa ASC
            ");
            $stmt->execute(array_merge($snap['params'], $asistidosSub['params'], [$escuela]));
            $data = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            $this->sendJson(['success' => true, 'data' => $data]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    public function listarTiposGestion(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $db = PDOConnection::getConnection();
            $stmt = $db->prepare("
                SELECT id, nombre, descripcion, plantilla_nota_pedido, organizacion_id
                FROM tipos_gestion
                WHERE organizacion_id IS NULL OR organizacion_id = ?
                ORDER BY nombre ASC
            ");
            $stmt->execute([$tenantId]);
            $data = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            $this->sendJson(['success' => true, 'data' => $data]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    public function crearTipoGestion(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        $nombre = trim($_POST['nombre'] ?? '');
        $descripcion = trim($_POST['descripcion'] ?? '');
        $plantilla = isset($_POST['plantilla_nota_pedido']) ? trim($_POST['plantilla_nota_pedido']) : null;

        if (empty($nombre)) {
            $this->sendJson(['success' => false, 'error' => 'El nombre del tipo de asistencia es obligatorio.'], 400);
            return;
        }

        try {
            $db = PDOConnection::getConnection();
            
            // Check uniqueness in organization scope
            $stmt = $db->prepare("
                SELECT COUNT(*) 
                FROM tipos_gestion 
                WHERE nombre = ? AND (organizacion_id = ? OR organizacion_id IS NULL)
            ");
            $stmt->execute([$nombre, $tenantId]);
            if ((int)$stmt->fetchColumn() > 0) {
                $this->sendJson(['success' => false, 'error' => 'Ya existe un tipo de asistencia con ese nombre.'], 409);
                return;
            }

            $stmt = $db->prepare("
                INSERT INTO tipos_gestion (organizacion_id, nombre, descripcion, plantilla_nota_pedido)
                VALUES (?, ?, ?, ?)
            ");
            $stmt->execute([$tenantId, $nombre, $descripcion ?: null, $plantilla ?: null]);
            $id = $db->lastInsertId();

            AuditLogger::log('alta', "Creado tipo de asistencia ID $id ($nombre)");
            $this->sendJson(['success' => true, 'message' => 'Tipo de asistencia creado correctamente.', 'data' => ['id' => $id]]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    public function actualizarTipoGestion(int $id): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        $nombre = trim($_POST['nombre'] ?? '');
        $descripcion = trim($_POST['descripcion'] ?? '');
        $plantilla = isset($_POST['plantilla_nota_pedido']) ? trim($_POST['plantilla_nota_pedido']) : null;

        if (empty($nombre)) {
            $this->sendJson(['success' => false, 'error' => 'El nombre es obligatorio.'], 400);
            return;
        }

        try {
            $db = PDOConnection::getConnection();

            // Verify ownership
            $stmt = $db->prepare("SELECT organizacion_id, nombre FROM tipos_gestion WHERE id = ?");
            $stmt->execute([$id]);
            $row = $stmt->fetch(\PDO::FETCH_ASSOC);

            if (!$row) {
                $this->sendJson(['success' => false, 'error' => 'El tipo de asistencia no existe.'], 404);
                return;
            }

            if ($row['organizacion_id'] === null || (int)$row['organizacion_id'] !== $tenantId) {
                $this->sendJson(['success' => false, 'error' => 'No podés editar tipos de asistencia globales o de otras organizaciones.'], 403);
                return;
            }

            // Check duplicate name excluding this id
            $stmt = $db->prepare("
                SELECT COUNT(*) 
                FROM tipos_gestion 
                WHERE nombre = ? AND id <> ? AND (organizacion_id = ? OR organizacion_id IS NULL)
            ");
            $stmt->execute([$nombre, $id, $tenantId]);
            if ((int)$stmt->fetchColumn() > 0) {
                $this->sendJson(['success' => false, 'error' => 'Ya existe otro tipo de asistencia con ese nombre.'], 409);
                return;
            }

            $stmt = $db->prepare("
                UPDATE tipos_gestion 
                SET nombre = ?, descripcion = ?, plantilla_nota_pedido = ? 
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmt->execute([$nombre, $descripcion ?: null, $plantilla ?: null, $id, $tenantId]);

            AuditLogger::log('modificacion', "Modificado tipo de asistencia ID $id (De: {$row['nombre']} -> A: $nombre)");
            $this->sendJson(['success' => true, 'message' => 'Tipo de asistencia actualizado correctamente.']);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    public function eliminarTipoGestion(int $id): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $db = PDOConnection::getConnection();

            // Verify ownership
            $stmt = $db->prepare("SELECT organizacion_id, nombre FROM tipos_gestion WHERE id = ?");
            $stmt->execute([$id]);
            $row = $stmt->fetch(\PDO::FETCH_ASSOC);

            if (!$row) {
                $this->sendJson(['success' => false, 'error' => 'El tipo de asistencia no existe.'], 404);
                return;
            }

            if ($row['organizacion_id'] === null || (int)$row['organizacion_id'] !== $tenantId) {
                $this->sendJson(['success' => false, 'error' => 'No podés eliminar tipos de asistencia globales o de otras organizaciones.'], 403);
                return;
            }

            // Check usage
            $stmt = $db->prepare("SELECT COUNT(*) FROM gestiones WHERE tipo_gestion_id = ? AND organizacion_id = ?");
            $stmt->execute([$id, $tenantId]);
            if ((int)$stmt->fetchColumn() > 0) {
                $this->sendJson(['success' => false, 'error' => 'No se puede eliminar porque existen gestiones asociadas a este tipo de asistencia.'], 409);
                return;
            }

            $stmt = $db->prepare("DELETE FROM tipos_gestion WHERE id = ? AND organizacion_id = ?");
            $stmt->execute([$id, $tenantId]);

            AuditLogger::log('eliminacion', "Eliminado tipo de asistencia ID $id ({$row['nombre']})");
            $this->sendJson(['success' => true, 'message' => 'Tipo de asistencia eliminado correctamente.']);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * List all punteros for the current tenant.
     */
    public function listarPunteros(): void {
        $this->enforceAuth();

        try {
            $punteros = $this->personaRepository->listPunteros();
            $this->sendJson(['success' => true, 'data' => $punteros]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * List all voters for a specific puntero.
     */
    public function listarVotantesPuntero(int $id): void {
        $this->enforceAuth();
        
        $punteroId = $id;

        try {
            // First verify if the puntero exists and belongs to the active tenant
            $puntero = $this->personaRepository->findById($punteroId);
            if (!$puntero) {
                $this->sendJson(['success' => false, 'error' => 'El puntero político no existe o no tiene acceso.'], 404);
                return;
            }

            if ((int)$puntero['es_puntero'] !== 1) {
                $this->sendJson(['success' => false, 'error' => 'La persona seleccionada no está registrada como puntero político.'], 400);
                return;
            }

            $estadoPadron = isset($_GET['estado_padron']) && $_GET['estado_padron'] !== ''
                ? trim($_GET['estado_padron'])
                : 'vigentes';
            $votantes = $this->personaRepository->listAll([
                'puntero_id' => $punteroId,
                'estado_padron' => $estadoPadron
            ]);
            $this->sendJson(['success' => true, 'data' => $votantes]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Promote or demote a citizen to political leader (puntero).
     */
    public function actualizarRolPuntero(int $id): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        $esPuntero = isset($_POST['es_puntero']) ? (int)$_POST['es_puntero'] : 0;

        if ($esPuntero !== 0 && $esPuntero !== 1) {
            $this->sendJson(['success' => false, 'error' => 'El valor de es_puntero debe ser 0 o 1.'], 400);
            return;
        }

        $db = PDOConnection::getConnection();

        try {
            $db->beginTransaction();

            // 1. Verify existence and tenancy
            $stmtVerify = $db->prepare("SELECT id FROM personas WHERE id = ? AND organizacion_id = ?");
            $stmtVerify->execute([$id, $tenantId]);
            if (!$stmtVerify->fetch()) {
                $this->sendJson(['success' => false, 'error' => 'La persona no existe o no tiene acceso.'], 404);
                $db->rollBack();
                return;
            }

            // 2. Update citizen's role
            // If demoted (es_puntero = 0), we also set puntero_id = null for this person to prevent referencing self as voter.
            $stmtUpdate = $db->prepare("UPDATE personas SET es_puntero = ?, puntero_id = CASE WHEN ? = 1 THEN puntero_id ELSE NULL END WHERE id = ? AND organizacion_id = ?");
            $stmtUpdate->execute([$esPuntero, $esPuntero, $id, $tenantId]);

            // 3. If demoting, also clean up voter linkages to this puntero
            if ($esPuntero === 0) {
                $stmtCleanup = $db->prepare("UPDATE personas SET puntero_id = NULL WHERE puntero_id = ? AND organizacion_id = ?");
                $stmtCleanup->execute([$id, $tenantId]);
            }

            $db->commit();
            AuditLogger::log('modificacion', "Modificado rol puntero para ciudadano ID $id (es_puntero = $esPuntero)");
            $this->sendJson(['success' => true, 'message' => 'Rol de puntero actualizado correctamente.']);
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Assign a puntero to a citizen.
     */
    public function actualizarPunteroAsignado(int $id): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        $punteroId = isset($_POST['puntero_id']) && $_POST['puntero_id'] !== '' ? (int)$_POST['puntero_id'] : null;

        if ($punteroId !== null && $punteroId === $id) {
            $this->sendJson(['success' => false, 'error' => 'Una persona no puede ser su propio puntero político.'], 400);
            return;
        }

        $db = PDOConnection::getConnection();

        try {
            $db->beginTransaction();

            // 1. Verify existence of the voter (the citizen being linked)
            $stmtVerifyVoter = $db->prepare("SELECT id, nombre, apellido FROM personas WHERE id = ? AND organizacion_id = ?");
            $stmtVerifyVoter->execute([$id, $tenantId]);
            $voter = $stmtVerifyVoter->fetch(\PDO::FETCH_ASSOC);
            if (!$voter) {
                $this->sendJson(['success' => false, 'error' => 'El ciudadano no existe o no pertenece a su organización.'], 404);
                $db->rollBack();
                return;
            }

            // 2. If a puntero is specified, verify that they exist, are in the same tenant, and are marked as puntero
            if ($punteroId !== null) {
                $stmtVerifyPuntero = $db->prepare("SELECT id, nombre, apellido, es_puntero FROM personas WHERE id = ? AND organizacion_id = ?");
                $stmtVerifyPuntero->execute([$punteroId, $tenantId]);
                $puntero = $stmtVerifyPuntero->fetch(\PDO::FETCH_ASSOC);
                
                if (!$puntero) {
                    $this->sendJson(['success' => false, 'error' => 'El puntero político especificado no existe.'], 404);
                    $db->rollBack();
                    return;
                }

                if ((int)$puntero['es_puntero'] !== 1) {
                    $this->sendJson(['success' => false, 'error' => 'El ciudadano especificado no está registrado como puntero político.'], 400);
                    $db->rollBack();
                    return;
                }
            }

            // 3. Update the puntero_id for the citizen
            $stmtUpdate = $db->prepare("UPDATE personas SET puntero_id = ? WHERE id = ? AND organizacion_id = ?");
            $stmtUpdate->execute([$punteroId, $id, $tenantId]);

            $db->commit();
            
            $punteroName = $punteroId !== null ? "{$puntero['apellido']}, {$puntero['nombre']}" : "Ninguno";
            AuditLogger::log('modificacion', "Asignado puntero ($punteroName) a ciudadano ID $id ({$voter['apellido']}, {$voter['nombre']})");
            
            $this->sendJson(['success' => true, 'message' => 'Puntero asignado correctamente.']);
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Get unified chronological timeline for a citizen.
     */
    public function obtenerTimeline(int $id): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $persona = $this->personaRepository->findById($id);
            if (!$persona) {
                $this->sendJson(['success' => false, 'error' => 'La persona no existe o no tiene acceso.'], 404);
                return;
            }

            $db = PDOConnection::getConnection();
            
            // 1. Gestiones
            $stmtGestiones = $db->prepare("
                SELECT 'gestion' AS tipo, g.id, g.fecha_gestion AS date, g.descripcion AS content, 
                       tg.nombre AS extra_tipo, eg.nombre AS extra_estado,
                       CONCAT(u.nombre, ' ', u.apellido) AS operator
                FROM gestiones g
                INNER JOIN tipos_gestion tg ON g.tipo_gestion_id = tg.id AND (tg.organizacion_id IS NULL OR tg.organizacion_id = g.organizacion_id)
                INNER JOIN estados_gestion eg ON g.estado_id = eg.id
                LEFT JOIN usuarios u ON g.usuario_id = u.id AND u.organizacion_id = g.organizacion_id
                WHERE g.persona_id = ? AND g.organizacion_id = ?
            ");
            $stmtGestiones->execute([$id, $tenantId]);
            $gestiones = $stmtGestiones->fetchAll(\PDO::FETCH_ASSOC);

            // 2. Notas
            $stmtNotas = $db->prepare("
                SELECT 'nota' AS tipo, n.id, n.created_at AS date, n.nota AS content,
                       NULL AS extra_tipo, NULL AS extra_estado,
                       CONCAT(u.nombre, ' ', u.apellido) AS operator
                FROM notas_persona n
                LEFT JOIN usuarios u ON n.usuario_id = u.id AND u.organizacion_id = n.organizacion_id
                WHERE n.persona_id = ? AND n.organizacion_id = ?
            ");
            $stmtNotas->execute([$id, $tenantId]);
            $notas = $stmtNotas->fetchAll(\PDO::FETCH_ASSOC);

            // 3. Visitas
            $stmtVisitas = $db->prepare("
                SELECT 'visita' AS tipo, v.id, v.fecha_visita AS date, v.observacion AS content,
                       tv.nombre AS extra_tipo, v.resultado AS extra_estado,
                       CONCAT(u.nombre, ' ', u.apellido) AS operator
                FROM visitas v
                LEFT JOIN tipos_visita tv ON v.tipo_visita_id = tv.id
                LEFT JOIN usuarios u ON v.usuario_id = u.id AND u.organizacion_id = v.organizacion_id
                WHERE v.persona_id = ? AND v.organizacion_id = ?
            ");
            $stmtVisitas->execute([$id, $tenantId]);
            $visitas = $stmtVisitas->fetchAll(\PDO::FETCH_ASSOC);

            // 4. Entregas de Beneficios
            $stmtEntregas = $db->prepare("
                SELECT 'entrega' AS tipo, eb.id, eb.fecha_entrega AS date, eb.observacion AS content,
                       b.nombre AS extra_tipo, NULL AS extra_estado,
                       CONCAT(u.nombre, ' ', u.apellido) AS operator
                FROM entregas_beneficios eb
                INNER JOIN beneficios b ON eb.beneficio_id = b.id
                LEFT JOIN usuarios u ON eb.usuario_id = u.id AND u.organizacion_id = eb.organizacion_id
                WHERE eb.persona_id = ? AND eb.organizacion_id = ?
            ");
            $stmtEntregas->execute([$id, $tenantId]);
            $entregas = $stmtEntregas->fetchAll(\PDO::FETCH_ASSOC);

            // Combine and sort
            $timeline = array_merge($gestiones, $notas, $visitas, $entregas);
            usort($timeline, function($a, $b) {
                return strcmp($b['date'], $a['date']); // Descending (recent first)
            });

            $this->sendJson(['success' => true, 'data' => $timeline]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Create a new note for a citizen.
     */
    public function crearNotaPersona(int $id): void {
        $user = $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();
        $nota = trim($_POST['nota'] ?? '');

        if (empty($nota)) {
            $this->sendJson(['success' => false, 'error' => 'La nota no puede estar vacía.'], 400);
            return;
        }

        try {
            $persona = $this->personaRepository->findById($id);
            if (!$persona) {
                $this->sendJson(['success' => false, 'error' => 'La persona no existe o no tiene acceso.'], 404);
                return;
            }

            $db = PDOConnection::getConnection();
            $stmt = $db->prepare("
                INSERT INTO notas_persona (organizacion_id, persona_id, usuario_id, nota, created_at)
                VALUES (?, ?, ?, ?, NOW())
            ");
            $stmt->execute([$tenantId, $id, $user['id'], $nota]);
            
            AuditLogger::log('alta', "Creada nota para ciudadano ID $id");
            $this->sendJson(['success' => true, 'message' => 'Nota agregada correctamente.']);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Create a new visit for a citizen.
     */
    public function crearVisitaPersona(int $id): void {
        $user = $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();
        
        $observacion = trim($_POST['observacion'] ?? '');
        $resultado = trim($_POST['resultado'] ?? 'contactado');
        $tipoVisitaId = isset($_POST['tipo_visita_id']) && $_POST['tipo_visita_id'] !== '' ? (int)$_POST['tipo_visita_id'] : null;
        $latitud = isset($_POST['latitud']) && $_POST['latitud'] !== '' ? (float)$_POST['latitud'] : null;
        $longitud = isset($_POST['longitud']) && $_POST['longitud'] !== '' ? (float)$_POST['longitud'] : null;

        if (empty($observacion)) {
            $this->sendJson(['success' => false, 'error' => 'La observación es obligatoria.'], 400);
            return;
        }

        try {
            $persona = $this->personaRepository->findById($id);
            if (!$persona) {
                $this->sendJson(['success' => false, 'error' => 'La persona no existe o no tiene acceso.'], 404);
                return;
            }

            $db = PDOConnection::getConnection();
            $stmt = $db->prepare("
                INSERT INTO visitas (organizacion_id, persona_id, usuario_id, tipo_visita_id, observacion, resultado, latitud, longitud, fecha_visita)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
            ");
            $stmt->execute([$tenantId, $id, $user['id'], $tipoVisitaId, $observacion, $resultado, $latitud, $longitud]);
            
            AuditLogger::log('alta', "Registrada visita para ciudadano ID $id");
            $this->sendJson(['success' => true, 'message' => 'Visita registrada correctamente.']);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * List all tags for the active organization.
     */
    public function listarEtiquetas(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $db = PDOConnection::getConnection();
            $stmt = $db->prepare("SELECT id, nombre, color FROM etiquetas WHERE organizacion_id = ? ORDER BY nombre ASC");
            $stmt->execute([$tenantId]);
            $this->sendJson(['success' => true, 'data' => $stmt->fetchAll(\PDO::FETCH_ASSOC)]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * List all unique circuitos for the tenant.
     */
    public function listarCircuitos(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();
        try {
            $db = PDOConnection::getConnection();
            $stmt = $db->prepare("SELECT DISTINCT circuito_votacion FROM personas WHERE organizacion_id = ? AND estado_padron <> 'baja_padron' AND circuito_votacion IS NOT NULL AND circuito_votacion <> '' ORDER BY circuito_votacion ASC");
            $stmt->execute([$tenantId]);
            $this->sendJson(['success' => true, 'data' => $stmt->fetchAll(\PDO::FETCH_COLUMN)]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    private function sendJson(array $data, int $statusCode = 200): void {
        if (!headers_sent()) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code($statusCode);
        }
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }

    /**
     * Get details, notes and files for a gestion.
     */
    public function obtenerGestionDetalle(int $id): void {
        $this->enforceAuth();
        try {
            $data = $this->gestionRepository->obtenerDetalle($id);
            $this->sendJson(['success' => true, 'data' => $data]);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Add an internal note to a gestion.
     */
    public function crearNotaGestion(int $id): void {
        $this->enforceAuth();
        
        $nota = trim($_POST['nota'] ?? '');
        if (empty($nota)) {
            $this->sendJson(['success' => false, 'error' => 'La nota no puede estar vacía.'], 400);
            return;
        }

        try {
            $userId = TenantContext::getCurrentUser()['id'];
            $this->gestionRepository->crearNota($id, $userId, $nota);
            AuditLogger::log('alta', "Agregada nota a gestión ID $id");
            $this->sendJson(['success' => true, 'message' => 'Nota agregada correctamente.']);
        } catch (\DomainException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Upload and register a file for a gestion.
     */
    public function subirArchivoGestion(int $id): void {
        $this->enforceAuth();

        if (!$this->gestionRepository->belongsToTenant($id)) {
            $this->sendJson(['success' => false, 'error' => 'La gestión seleccionada no existe o no pertenece a la organización.'], 404);
            return;
        }

        if (
            !isset($_FILES['archivo'])
            || !is_array($_FILES['archivo'])
            || !is_int($_FILES['archivo']['error'] ?? null)
            || $_FILES['archivo']['error'] !== UPLOAD_ERR_OK
            || !is_string($_FILES['archivo']['name'] ?? null)
            || !is_string($_FILES['archivo']['tmp_name'] ?? null)
        ) {
            $this->sendJson(['success' => false, 'error' => 'Error al subir el archivo.'], 400);
            return;
        }

        $file = $_FILES['archivo'];
        $tenantId = TenantContext::getTenantId();

        // Validate size, extension allowlist, and real MIME via finfo (SEC-HIGH-07)
        try {
            $validated = UploadSecurity::validateUpload($file['tmp_name'], $file['name']);
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
            return;
        } catch (\Throwable $e) {
            error_log('[SocialController::subirArchivoGestion] Validation error: ' . $e->getMessage());
            $this->sendJson(['success' => false, 'error' => 'No se pudo validar el archivo subido.'], 500);
            return;
        }

        // Ensure upload directory exists with restrictive permissions (0750)
        try {
            $uploadDir = StoragePath::ensureSubdir($tenantId . '/gestiones');
        } catch (\Throwable $e) {
            error_log('[SocialController::subirArchivoGestion] Storage error: ' . $e->getMessage());
            $this->sendJson(['success' => false, 'error' => 'No se pudo preparar el directorio de almacenamiento.'], 500);
            return;
        }

        $safeName = $validated['storedName'];
        $destPath = $uploadDir . DIRECTORY_SEPARATOR . $safeName;

        if (!move_uploaded_file($file['tmp_name'], $destPath)) {
            $this->sendJson(['success' => false, 'error' => 'No se pudo guardar el archivo en el servidor.'], 500);
            return;
        }

        try {
            $userId = TenantContext::getCurrentUser()['id'];
            $this->gestionRepository->registrarArchivo(
                $id,
                $userId,
                $validated['safeOriginalName'],
                $tenantId . '/gestiones/' . $safeName,
                $validated['size'],
                $validated['mime']
            );

            AuditLogger::log('alta', "Subido archivo a gestión ID $id ({$validated['safeOriginalName']})");
            $this->sendJson(['success' => true, 'message' => 'Archivo subido correctamente.']);
        } catch (\DomainException $e) {
            @unlink($destPath);
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
        } catch (\Throwable $e) {
            // Rollback physical file if DB fails
            @unlink($destPath);
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * Download or view a file securely.
     */
    public function descargarArchivo(int $id): void {
        $this->enforceAuth();

        try {
            $archivo = $this->gestionRepository->obtenerArchivo($id);
            if (!$archivo) {
                header("HTTP/1.0 404 Not Found");
                echo "Archivo no encontrado.";
                return;
            }

            $tenantId = TenantContext::getTenantId();
            $path = StoragePath::resolveExisting((string) ($archivo['ruta_almacenamiento'] ?? ''), null, $tenantId);
            if ($path === null) {
                header("HTTP/1.0 404 Not Found");
                echo "El archivo físico ya no existe.";
                return;
            }

            // Re-detect safe MIME (fail-closed to octet-stream) and harden headers (SEC-HIGH-07)
            $safeMime = UploadSecurity::resolveSafeDownloadMime($path);
            $safeDownloadName = UploadSecurity::sanitizeDownloadFilename((string) ($archivo['nombre_original'] ?? 'archivo'));

            while (ob_get_level() > 0) {
                ob_end_clean();
            }

            header('Content-Type: ' . $safeMime);
            header('Content-Disposition: attachment; filename="' . $safeDownloadName . '"');
            header('X-Content-Type-Options: nosniff');
            header("Content-Security-Policy: default-src 'none'; sandbox");
            header('Cache-Control: private, no-store');
            header('Content-Length: ' . filesize($path));
            readfile($path);
        } catch (\Throwable $e) {
            header("HTTP/1.0 500 Internal Server Error");
            echo ErrorResponder::logAndMessage($e, 'SocialController::descargarArchivo');
        }
    }
}
