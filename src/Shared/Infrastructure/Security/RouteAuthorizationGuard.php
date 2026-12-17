<?php

declare(strict_types=1);

namespace App\Shared\Infrastructure\Security;

/**
 * Default-deny RBAC, plan_id and SuperAdmin route authorization guard (SEC-MED-01).
 *
 * Every route registered in public/index.php must be explicitly listed either in
 * PUBLIC_ACTIONS or ROUTE_POLICIES. Any unmapped route is denied by default (403),
 * even for SuperAdmin, to catch forgotten authorization rules immediately.
 */
class RouteAuthorizationGuard
{
    /**
     * Explicit public allowlist (no authenticated session required).
     *
     * @var list<string>
     */
    public const PUBLIC_ACTIONS = [
        'App\Modules\Auth\Infrastructure\AuthController::login',
        'App\Modules\Auth\Infrastructure\AuthController::logout',
        'App\Modules\Auth\Infrastructure\AuthController::me',
        'App\Modules\Encuestas\Infrastructure\EncuestaController::obtenerPublico',
        'App\Modules\Encuestas\Infrastructure\EncuestaController::responderPublico',
    ];

    /**
     * Complete policy map for all authenticated routes.
     *
     * Supported keys per policy:
     * - superadmin_only: bool (requires rol_id === 1)
     * - min_plan: int (validated against live organizaciones.plan_id in DB; SuperAdmin bypasses)
     * - permission: ?string (single required permission; null = any authenticated user)
     * - any_permissions: list<string> (at least one required)
     * - all_permissions: list<string> (all required)
     *
     * @var array<string, array<string, mixed>>
     */
    public const ROUTE_POLICIES = [
        // A. Auth (authenticated)
        'App\Modules\Auth\Infrastructure\AuthController::changePassword' => ['permission' => null],

        // B. Territory
        'App\Modules\Territory\Infrastructure\TerritoryController::buscarBarrios' => ['permission' => 'personas.ver', 'any_modules' => ['personas', 'territorio', 'gestiones']],
        'App\Modules\Territory\Infrastructure\TerritoryController::listarTodosBarrios' => ['any_permissions' => ['personas.ver', 'campanas.ver'], 'any_modules' => ['personas', 'territorio', 'campanas']],
        'App\Modules\Territory\Infrastructure\TerritoryController::crearBarrio' => ['permission' => 'personas.crear', 'any_modules' => ['personas', 'territorio']],
        'App\Modules\Territory\Infrastructure\TerritoryController::listarDomicilios' => ['permission' => 'personas.ver', 'any_modules' => ['personas', 'territorio']],
        'App\Modules\Territory\Infrastructure\TerritoryController::crearDomicilio' => ['permission' => 'personas.crear', 'any_modules' => ['personas', 'territorio']],
        'App\Modules\Territory\Infrastructure\TerritoryController::obtenerGeolocalizados' => ['permission' => 'personas.ver', 'module' => 'territorio'],
        'App\Modules\Territory\Infrastructure\TerritoryController::obtenerEscuelas' => ['permission' => 'personas.ver', 'module' => 'territorio'],
        'App\Modules\Territory\Infrastructure\TerritoryController::listarEscuelasAdmin' => ['any_permissions' => ['configuracion.gestionar', 'personas.ver'], 'any_modules' => ['configuracion', 'territorio']],
        'App\Modules\Territory\Infrastructure\TerritoryController::crearEscuela' => ['permission' => 'configuracion.gestionar', 'module' => 'configuracion'],
        'App\Modules\Territory\Infrastructure\TerritoryController::actualizarEscuela' => ['permission' => 'configuracion.gestionar', 'module' => 'configuracion'],
        'App\Modules\Territory\Infrastructure\TerritoryController::eliminarEscuela' => ['permission' => 'configuracion.gestionar', 'module' => 'configuracion'],
        'App\Modules\Territory\Infrastructure\TerritoryController::listarTiposVisita' => ['permission' => 'personas.ver', 'any_modules' => ['personas', 'territorio']],

        // C. Social — Personas, Punteros, Familias, Stats
        'App\Modules\Social\Infrastructure\SocialController::listarPersonasSimple' => ['permission' => 'personas.ver', 'any_modules' => ['personas', 'gestiones', 'agenda', 'punteros']],
        'App\Modules\Social\Infrastructure\SocialController::listarPersonas' => ['any_permissions' => ['personas.ver', 'gestiones.ver', 'agenda.ver', 'campanas.ver'], 'any_modules' => ['personas', 'gestiones', 'agenda', 'campanas', 'punteros']],
        'App\Modules\Social\Infrastructure\SocialController::obtenerPersona' => ['permission' => 'personas.ver', 'any_modules' => ['personas', 'punteros']],
        'App\Modules\Social\Infrastructure\SocialController::crearPersona' => ['permission' => 'personas.crear', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::actualizarPersona' => ['permission' => 'personas.crear', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::eliminarPersona' => ['permission' => 'personas.eliminar', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::listarPunteros' => ['permission' => 'personas.ver', 'module' => 'punteros'],
        'App\Modules\Social\Infrastructure\SocialController::listarVotantesPuntero' => ['permission' => 'personas.ver', 'module' => 'punteros'],
        'App\Modules\Social\Infrastructure\SocialController::actualizarRolPuntero' => ['permission' => 'personas.crear', 'module' => 'punteros'],
        'App\Modules\Social\Infrastructure\SocialController::actualizarPunteroAsignado' => ['permission' => 'personas.crear', 'module' => 'punteros'],
        'App\Modules\Social\Infrastructure\SocialController::crearFamilia' => ['permission' => 'personas.crear', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::asociarMiembroFamilia' => ['permission' => 'personas.crear', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::desasociarMiembroFamilia' => ['permission' => 'personas.crear', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::obtenerTimeline' => ['permission' => 'personas.ver', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::crearNotaPersona' => ['permission' => 'personas.crear', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::crearVisitaPersona' => ['permission' => 'personas.crear', 'module' => 'personas'],
        'App\Modules\Social\Infrastructure\SocialController::listarEtiquetas' => ['permission' => 'personas.ver', 'any_modules' => ['personas', 'punteros']],
        'App\Modules\Social\Infrastructure\SocialController::obtenerEstadisticasEscuelas' => ['permission' => null, 'module' => 'dashboard'],
        'App\Modules\Social\Infrastructure\SocialController::obtenerMesasPorEscuela' => ['permission' => null, 'module' => 'dashboard'],
        'App\Modules\Social\Infrastructure\SocialController::obtenerEstadisticasDashboard' => ['permission' => null, 'module' => 'dashboard'],
        'App\Modules\Social\Infrastructure\SocialController::listarCircuitos' => ['permission' => 'personas.ver', 'any_modules' => ['personas', 'territorio', 'campanas', 'dashboard']],

        // D. Social — Gestiones & Tipos de Gestión
        'App\Modules\Social\Infrastructure\SocialController::listarGestionesPersona' => ['permission' => 'gestiones.ver', 'any_modules' => ['gestiones', 'personas']],
        'App\Modules\Social\Infrastructure\SocialController::crearGestionPersona' => ['permission' => 'gestiones.crear', 'any_modules' => ['gestiones', 'personas']],
        'App\Modules\Social\Infrastructure\SocialController::listarTodasGestiones' => ['permission' => 'gestiones.ver', 'module' => 'gestiones'],
        'App\Modules\Social\Infrastructure\SocialController::obtenerGestionDetalle' => ['permission' => 'gestiones.ver', 'module' => 'gestiones'],
        'App\Modules\Social\Infrastructure\SocialController::crearNotaGestion' => ['permission' => 'gestiones.crear', 'module' => 'gestiones'],
        'App\Modules\Social\Infrastructure\SocialController::subirArchivoGestion' => ['permission' => 'gestiones.crear', 'module' => 'gestiones'],
        'App\Modules\Social\Infrastructure\SocialController::descargarArchivo' => ['permission' => 'gestiones.ver', 'module' => 'gestiones'],
        'App\Modules\Social\Infrastructure\SocialController::actualizarEstadoGestion' => ['permission' => 'gestiones.estado', 'module' => 'gestiones'],
        'App\Modules\Social\Infrastructure\SocialController::listarTiposGestion' => ['any_permissions' => ['gestiones.ver', 'personas.ver', 'configuracion.gestionar'], 'any_modules' => ['gestiones', 'personas', 'configuracion']],
        'App\Modules\Social\Infrastructure\SocialController::crearTipoGestion' => ['permission' => 'configuracion.gestionar', 'module' => 'configuracion'],
        'App\Modules\Social\Infrastructure\SocialController::actualizarTipoGestion' => ['permission' => 'configuracion.gestionar', 'module' => 'configuracion'],
        'App\Modules\Social\Infrastructure\SocialController::eliminarTipoGestion' => ['permission' => 'configuracion.gestionar', 'module' => 'configuracion'],

        // E. Social — Importar Padrón (SuperAdmin only)
        'App\Modules\Social\Infrastructure\ImportarPadronController::iniciarImportacion' => ['superadmin_only' => true],
        'App\Modules\Social\Infrastructure\ImportarPadronController::importarCSV' => ['superadmin_only' => true],
        'App\Modules\Social\Infrastructure\ImportarPadronController::finalizarImportacion' => ['superadmin_only' => true],
        'App\Modules\Social\Infrastructure\ImportarPadronController::listarHistorial' => ['superadmin_only' => true],

        // F. Social — Chat IA
        'App\Modules\Social\Infrastructure\ChatIAController::chatIA' => ['permission' => 'ia.usar'],
        'App\Modules\Social\Infrastructure\ChatIAController::getQuota' => ['permission' => null],

        // G. Encuestas (private)
        'App\Modules\Encuestas\Infrastructure\EncuestaController::listar' => ['permission' => 'encuestas.ver', 'module' => 'encuestas'],
        'App\Modules\Encuestas\Infrastructure\EncuestaController::crear' => ['permission' => 'encuestas.gestionar', 'module' => 'encuestas'],
        'App\Modules\Encuestas\Infrastructure\EncuestaController::obtener' => ['permission' => 'encuestas.ver', 'module' => 'encuestas'],
        'App\Modules\Encuestas\Infrastructure\EncuestaController::actualizar' => ['permission' => 'encuestas.gestionar', 'module' => 'encuestas'],
        'App\Modules\Encuestas\Infrastructure\EncuestaController::eliminar' => ['permission' => 'encuestas.gestionar', 'module' => 'encuestas'],
        'App\Modules\Encuestas\Infrastructure\EncuestaController::resultados' => ['permission' => 'encuestas.ver', 'module' => 'encuestas'],
        'App\Modules\Encuestas\Infrastructure\EncuestaController::listarImportadas' => ['permission' => 'encuestas.ver', 'module' => 'encuestas'],
        'App\Modules\Encuestas\Infrastructure\EncuestaController::importar' => ['permission' => 'encuestas.gestionar', 'module' => 'encuestas'],
        'App\Modules\Encuestas\Infrastructure\EncuestaController::analizar' => ['all_permissions' => ['encuestas.ver', 'ia.usar'], 'module' => 'encuestas'],

        // H. Campañas
        'App\Modules\Campanas\Infrastructure\CampanaController::listar' => ['permission' => 'campanas.ver', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::crear' => ['permission' => 'campanas.gestionar', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::obtener' => ['permission' => 'campanas.ver', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::actualizar' => ['permission' => 'campanas.gestionar', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::eliminar' => ['permission' => 'campanas.gestionar', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::registrarActividad' => ['permission' => 'campanas.gestionar', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::registrarContacto' => ['permission' => 'campanas.gestionar', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::dashboard' => ['permission' => 'campanas.ver', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::comparar' => ['permission' => 'campanas.ver', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::analizar' => ['all_permissions' => ['campanas.ver', 'ia.usar'], 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::agregarObjetivo' => ['permission' => 'campanas.gestionar', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::actualizarObjetivo' => ['permission' => 'campanas.gestionar', 'module' => 'campanas'],
        'App\Modules\Campanas\Infrastructure\CampanaController::eliminarObjetivo' => ['permission' => 'campanas.gestionar', 'module' => 'campanas'],

        // I. Tenant — Usuarios, Sedes, Roles y Permisos
        'App\Modules\Tenant\Infrastructure\TenantController::listarUsuarios' => ['permission' => 'usuarios.ver', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::listarSedes' => ['permission' => 'usuarios.ver', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::crearUsuario' => ['permission' => 'usuarios.crear', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::obtenerUsuario' => ['permission' => 'usuarios.ver', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::actualizarUsuario' => ['permission' => 'usuarios.crear', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::toggleEstadoUsuario' => ['permission' => 'usuarios.crear', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::resetPassword' => ['permission' => 'usuarios.crear', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::listarRoles' => ['permission' => 'roles.gestionar', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::crearRol' => ['permission' => 'roles.gestionar', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::obtenerRol' => ['permission' => 'roles.gestionar', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::actualizarRol' => ['permission' => 'roles.gestionar', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::eliminarRol' => ['permission' => 'roles.gestionar', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::listarPermisos' => ['permission' => 'roles.gestionar', 'module' => 'configuracion'],
        'App\Modules\Tenant\Infrastructure\TenantController::contarMiembrosRol' => ['permission' => 'roles.gestionar', 'module' => 'configuracion'],

        // J. SuperAdmin
        'App\Modules\Tenant\Infrastructure\SuperadminController::listarOrganizaciones' => ['superadmin_only' => true],
        'App\Modules\Tenant\Infrastructure\SuperadminController::crearOrganizacion' => ['superadmin_only' => true],
        'App\Modules\Tenant\Infrastructure\SuperadminController::toggleEstadoOrganizacion' => ['superadmin_only' => true],
        'App\Modules\Tenant\Infrastructure\SuperadminController::actualizarPlanOrganizacion' => ['superadmin_only' => true],
        'App\Modules\Tenant\Infrastructure\SuperadminController::toggleEstadoUsuario' => ['superadmin_only' => true],
        'App\Modules\Tenant\Infrastructure\SuperadminController::resetUsuarioPassword' => ['superadmin_only' => true],

        // K. Agenda
        'App\Modules\Agenda\Infrastructure\AgendaController::listarEventos' => ['permission' => 'agenda.ver', 'module' => 'agenda'],
        'App\Modules\Agenda\Infrastructure\AgendaController::crearEvento' => ['permission' => 'agenda.gestionar', 'module' => 'agenda'],
        'App\Modules\Agenda\Infrastructure\AgendaController::actualizarEvento' => ['permission' => 'agenda.gestionar', 'module' => 'agenda'],
        'App\Modules\Agenda\Infrastructure\AgendaController::eliminarEvento' => ['permission' => 'agenda.gestionar', 'module' => 'agenda'],
    ];

    public static function isPublicAction(string $actionKey): bool
    {
        return in_array($actionKey, self::PUBLIC_ACTIONS, true);
    }

    /**
     * Evaluate authorization for a dispatched route.
     *
     * @param string $actionKey Controller::method
     * @param array<string, mixed>|null $currentUser
     * @param (callable(int): int)|null $livePlanResolver Resolves live plan_id for organizacion_id (fails closed to 1)
     * @return array{allowed: bool, status: int, error: ?string, live_plan_id?: int, required_plan?: int}
     */
    public static function authorize(
        string $actionKey,
        ?array $currentUser,
        ?callable $livePlanResolver = null,
        ?callable $liveModulesResolver = null
    ): array {
        if (self::isPublicAction($actionKey)) {
            return ['allowed' => true, 'status' => 200, 'error' => null];
        }

        if ($currentUser === null) {
            return ['allowed' => false, 'status' => 401, 'error' => 'No autorizado.'];
        }

        if (!array_key_exists($actionKey, self::ROUTE_POLICIES)) {
            error_log('[RBAC] Unmapped route denied by default: ' . $actionKey);
            return ['allowed' => false, 'status' => 403, 'error' => 'Acceso denegado.'];
        }

        $policy = self::ROUTE_POLICIES[$actionKey];
        $isSuperAdmin = (int) ($currentUser['rol_id'] ?? 0) === 1;

        if (!empty($policy['superadmin_only'])) {
            if (!$isSuperAdmin) {
                return [
                    'allowed' => false,
                    'status' => 403,
                    'error' => 'No autorizado. Requiere privilegios de SuperAdmin.',
                ];
            }
            return ['allowed' => true, 'status' => 200, 'error' => null];
        }

        if ($isSuperAdmin) {
            return ['allowed' => true, 'status' => 200, 'error' => null];
        }

        $minPlan = (int) ($policy['min_plan'] ?? 1);
        $livePlanId = null;
        if ($minPlan > 1) {
            $orgId = (int) ($currentUser['organizacion_id'] ?? 0);
            if ($orgId <= 0 || $livePlanResolver === null) {
                $livePlanId = 1;
            } else {
                $resolved = $livePlanResolver($orgId);
                $livePlanId = is_int($resolved) && $resolved >= 1 ? $resolved : 1;
            }

            if ($livePlanId < $minPlan) {
                return [
                    'allowed' => false,
                    'status' => 403,
                    'error' => 'Esta funcionalidad requiere un plan superior.',
                    'required_plan' => $minPlan,
                    'live_plan_id' => $livePlanId,
                ];
            }
        }

        $liveModules = null;
        if ($liveModulesResolver !== null && (isset($policy['module']) || isset($policy['any_modules']))) {
            $orgId = (int) ($currentUser['organizacion_id'] ?? 0);
            $liveModules = $orgId > 0 ? $liveModulesResolver($orgId) : [];
            if (!is_array($liveModules)) {
                $liveModules = [];
            }

            if (isset($policy['module']) && is_string($policy['module'])) {
                if (!in_array($policy['module'], $liveModules, true)) {
                    return [
                        'allowed' => false,
                        'status' => 403,
                        'error' => 'Esta sección no está habilitada en tu plan mensual.',
                        'module_locked' => true,
                        'required_module' => $policy['module'],
                        'live_modules' => $liveModules,
                    ];
                }
            } elseif (isset($policy['any_modules']) && is_array($policy['any_modules'])) {
                $moduleMatched = false;
                foreach ($policy['any_modules'] as $mod) {
                    if (in_array($mod, $liveModules, true)) {
                        $moduleMatched = true;
                        break;
                    }
                }
                if (!$moduleMatched) {
                    return [
                        'allowed' => false,
                        'status' => 403,
                        'error' => 'Esta sección no está habilitada en tu plan mensual.',
                        'module_locked' => true,
                        'required_module' => $policy['any_modules'][0] ?? null,
                        'live_modules' => $liveModules,
                    ];
                }
            }
        }

        $userPermisos = is_array($currentUser['permisos'] ?? null) ? $currentUser['permisos'] : [];

        if (isset($policy['all_permissions']) && is_array($policy['all_permissions'])) {
            foreach ($policy['all_permissions'] as $req) {
                if (!in_array($req, $userPermisos, true)) {
                    return [
                        'allowed' => false,
                        'status' => 403,
                        'error' => 'No tenés permisos suficientes para realizar esta acción.',
                    ];
                }
            }
        } elseif (isset($policy['any_permissions']) && is_array($policy['any_permissions'])) {
            $matched = false;
            foreach ($policy['any_permissions'] as $req) {
                if (in_array($req, $userPermisos, true)) {
                    $matched = true;
                    break;
                }
            }
            if (!$matched) {
                return [
                    'allowed' => false,
                    'status' => 403,
                    'error' => 'No tenés permisos suficientes para realizar esta acción.',
                ];
            }
        } elseif (isset($policy['permission']) && is_string($policy['permission'])) {
            if (!in_array($policy['permission'], $userPermisos, true)) {
                return [
                    'allowed' => false,
                    'status' => 403,
                    'error' => 'No tenés permisos suficientes para realizar esta acción.',
                ];
            }
        }

        $result = ['allowed' => true, 'status' => 200, 'error' => null];
        if ($livePlanId !== null) {
            $result['live_plan_id'] = $livePlanId;
        }
        if ($liveModules !== null) {
            $result['live_modules'] = $liveModules;
        }
        return $result;
    }

    /**
     * Fetch live plan_id for an organization from PDO (fails closed to 1).
     */
    public static function fetchLivePlanId(\PDO $db, int $organizacionId): int
    {
        if ($organizacionId <= 0) {
            return 1;
        }
        $stmt = $db->prepare('SELECT plan_id FROM organizaciones WHERE id = ? LIMIT 1');
        $stmt->execute([$organizacionId]);
        $val = $stmt->fetchColumn();
        if ($val === false || $val === null) {
            return 1;
        }
        return max(1, (int) $val);
    }
}
