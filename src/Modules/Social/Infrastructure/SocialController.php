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

        try {
            $personas = $this->personaRepository->listSimple();
            $this->sendJson(['success' => true, 'data' => $personas]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    /**
     * List personas with search filters and full fields.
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

        try {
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

    public function obtenerEstadisticasDashboard(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $db = PDOConnection::getConnection();

            // 1. KPIs
            // Total personas vigentes (excluye bajas de padrón)
            $stmt = $db->prepare("SELECT COUNT(*) FROM personas WHERE organizacion_id = ? AND estado_padron <> 'baja_padron'");
            $stmt->execute([$tenantId]);
            $totalPersonas = (int)$stmt->fetchColumn();

            // Total bajas de padrón
            $stmtBajas = $db->prepare("SELECT COUNT(*) FROM personas WHERE organizacion_id = ? AND estado_padron = 'baja_padron'");
            $stmtBajas->execute([$tenantId]);
            $totalBajasPadron = (int)$stmtBajas->fetchColumn();

            // Total asistidos (with at least 1 gestion)
            $stmt = $db->prepare("
                SELECT COUNT(DISTINCT persona_id) 
                FROM gestiones 
                WHERE organizacion_id = ?
            ");
            $stmt->execute([$tenantId]);
            $totalAsistidos = (int)$stmt->fetchColumn();

            // Total gestiones
            $stmt = $db->prepare("SELECT COUNT(*) FROM gestiones WHERE organizacion_id = ?");
            $stmt->execute([$tenantId]);
            $totalGestiones = (int)$stmt->fetchColumn();

            // Gestiones by state
            $stmt = $db->prepare("
                SELECT eg.nombre as estado, COUNT(g.id) as cantidad
                FROM estados_gestion eg
                LEFT JOIN gestiones g ON g.estado_id = eg.id AND g.organizacion_id = ?
                GROUP BY eg.id, eg.nombre
            ");
            $stmt->execute([$tenantId]);
            $gestionesEstado = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            // 2. Demographics - Gender
            $stmt = $db->prepare("
                SELECT sexo, COUNT(*) as cantidad
                FROM personas
                WHERE organizacion_id = ? AND estado_padron <> 'baja_padron'
                GROUP BY sexo
            ");
            $stmt->execute([$tenantId]);
            $sexoData = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            // Demographics - Age groups (TIMESTAMPDIFF)
            $stmt = $db->prepare("
                SELECT 
                    SUM(CASE WHEN edad < 18 THEN 1 ELSE 0 END) as grupo_16_17,
                    SUM(CASE WHEN edad >= 18 AND edad <= 35 THEN 1 ELSE 0 END) as grupo_18_35,
                    SUM(CASE WHEN edad >= 36 AND edad <= 60 THEN 1 ELSE 0 END) as grupo_36_60,
                    SUM(CASE WHEN edad >= 61 THEN 1 ELSE 0 END) as grupo_61_plus,
                    SUM(CASE WHEN edad IS NULL THEN 1 ELSE 0 END) as sin_edad
                FROM (
                    SELECT TIMESTAMPDIFF(YEAR, fecha_nacimiento, CURDATE()) as edad
                    FROM personas
                    WHERE organizacion_id = ? AND estado_padron <> 'baja_padron'
                ) t
            ");
            $stmt->execute([$tenantId]);
            $edadData = $stmt->fetch(\PDO::FETCH_ASSOC);

            // 3. Circuitos stats
            $stmt = $db->prepare("
                SELECT 
                    circuito_votacion as circuito,
                    COUNT(*) as total,
                    SUM(CASE WHEN (SELECT COUNT(*) FROM gestiones g WHERE g.persona_id = p.id AND g.organizacion_id = ?) > 0 THEN 1 ELSE 0 END) as asistidos
                FROM personas p
                WHERE p.organizacion_id = ? AND p.estado_padron <> 'baja_padron' AND p.circuito_votacion IS NOT NULL AND p.circuito_votacion != ''
                GROUP BY p.circuito_votacion
                ORDER BY total DESC
            ");
            $stmt->execute([$tenantId, $tenantId]);
            $circuitosData = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            // 4. Gestiones by type
            $stmt = $db->prepare("
                SELECT tg.nombre as tipo, COUNT(g.id) as cantidad
                FROM tipos_gestion tg
                LEFT JOIN gestiones g ON g.tipo_gestion_id = tg.id AND g.organizacion_id = ?
                WHERE tg.organizacion_id IS NULL OR tg.organizacion_id = ?
                GROUP BY tg.id, tg.nombre
                HAVING cantidad > 0
                ORDER BY cantidad DESC
            ");
            $stmt->execute([$tenantId, $tenantId]);
            $tiposGestionesData = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            // 5. Recent gestiones (last 5)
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
                WHERE g.organizacion_id = ?
                ORDER BY g.fecha_gestion DESC
                LIMIT 5
            ");
            $stmt->execute([$tenantId]);
            $recentGestiones = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            $this->sendJson([
                'success' => true,
                'data' => [
                    'kpis' => [
                        'total_personas' => $totalPersonas,
                        'total_bajas_padron' => $totalBajasPadron,
                        'total_asistidos' => $totalAsistidos,
                        'cobertura_porcentaje' => $totalPersonas > 0 ? round(($totalAsistidos / $totalPersonas) * 100, 1) : 0,
                        'total_gestiones' => $totalGestiones,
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

        try {
            $db = PDOConnection::getConnection();
            $stmt = $db->prepare("
                SELECT
                    p.escuela_votacion AS escuela,
                    COUNT(*) AS total_voto,
                    COUNT(DISTINCT NULLIF(TRIM(p.mesa_votacion), '')) AS total_mesas,
                    COUNT(ga.persona_id) AS total_ayudados
                FROM personas p
                LEFT JOIN (
                    SELECT DISTINCT persona_id
                    FROM gestiones
                    WHERE organizacion_id = ?
                ) ga ON ga.persona_id = p.id
                WHERE p.organizacion_id = ?
                  AND p.estado_padron <> 'baja_padron'
                  AND p.escuela_votacion IS NOT NULL
                  AND p.escuela_votacion != ''
                GROUP BY p.escuela_votacion
                ORDER BY total_voto DESC
            ");
            $stmt->execute([$tenantId, $tenantId]);
            $data = $stmt->fetchAll(\PDO::FETCH_ASSOC);

            $this->sendJson(['success' => true, 'data' => $data]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SocialController'), 500);
        }
    }

    public function obtenerMesasPorEscuela(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        $escuela = trim((string)($_GET['escuela'] ?? ''));
        if ($escuela === '') {
            $this->sendJson(['success' => false, 'error' => 'Debe indicar el nombre de la escuela.'], 400);
            return;
        }

        try {
            $db = PDOConnection::getConnection();
            $stmt = $db->prepare("
                SELECT
                    COALESCE(NULLIF(TRIM(p.mesa_votacion), ''), 'Sin mesa') AS mesa,
                    COALESCE(NULLIF(TRIM(p.circuito_votacion), ''), '-') AS circuito,
                    COUNT(*) AS total_voto,
                    COUNT(ga.persona_id) AS total_ayudados
                FROM personas p
                LEFT JOIN (
                    SELECT DISTINCT persona_id
                    FROM gestiones
                    WHERE organizacion_id = ?
                ) ga ON ga.persona_id = p.id
                WHERE p.organizacion_id = ?
                  AND p.estado_padron <> 'baja_padron'
                  AND p.escuela_votacion = ?
                GROUP BY mesa, circuito
                ORDER BY
                    CASE WHEN mesa = 'Sin mesa' THEN 1 ELSE 0 END ASC,
                    CAST(mesa AS UNSIGNED) ASC,
                    mesa ASC
            ");
            $stmt->execute([$tenantId, $tenantId, $escuela]);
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
                SELECT id, nombre, descripcion, organizacion_id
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

            $votantes = $this->personaRepository->listAll(['puntero_id' => $punteroId]);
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
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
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
