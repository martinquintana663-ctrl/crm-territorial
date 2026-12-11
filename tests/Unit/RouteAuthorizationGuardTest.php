<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Shared\Infrastructure\Security\RouteAuthorizationGuard;
use PHPUnit\Framework\TestCase;

/**
 * Default-deny RBAC, plan_id and SuperAdmin route guard tests (SEC-MED-01).
 */
class RouteAuthorizationGuardTest extends TestCase
{
    public function test_every_registered_route_in_front_controller_has_explicit_policy(): void
    {
        $indexFile = dirname(__DIR__, 2) . '/public/index.php';
        $source = file_get_contents($indexFile);
        $this->assertIsString($source);

        preg_match_all(
            "/\\\$r->addRoute\\(\\s*'[^']+'\\s*,\\s*'[^']+'\\s*,\\s*\\[\\s*'([^']+)'\\s*,\\s*'([^']+)'\\s*\\]\\s*\\)/",
            $source,
            $matches,
            PREG_SET_ORDER
        );

        $this->assertGreaterThanOrEqual(98, count($matches), 'Expected all 98 routes to be parsed from public/index.php');

        $unmapped = [];
        foreach ($matches as $m) {
            $actionKey = $m[1] . '::' . $m[2];
            if (
                !RouteAuthorizationGuard::isPublicAction($actionKey)
                && !array_key_exists($actionKey, RouteAuthorizationGuard::ROUTE_POLICIES)
            ) {
                $unmapped[] = $actionKey;
            }
        }

        $this->assertSame([], $unmapped, 'All routes in public/index.php must be explicitly mapped in RouteAuthorizationGuard.');
    }

    public function test_unmapped_route_is_denied_by_default_even_for_superadmin(): void
    {
        $superAdmin = ['id' => 1, 'rol_id' => 1, 'organizacion_id' => 1, 'permisos' => []];
        $res = RouteAuthorizationGuard::authorize('App\\Modules\\Fake\\FakeController::secret', $superAdmin);

        $this->assertFalse($res['allowed']);
        $this->assertSame(403, $res['status']);
    }

    public function test_unauthenticated_user_gets_401_on_protected_routes_and_200_on_public_allowlist(): void
    {
        foreach (RouteAuthorizationGuard::PUBLIC_ACTIONS as $publicAction) {
            $res = RouteAuthorizationGuard::authorize($publicAction, null);
            $this->assertTrue($res['allowed'], "Expected public action $publicAction to be allowed");
        }

        $protected = RouteAuthorizationGuard::authorize(
            'App\\Modules\\Encuestas\\Infrastructure\\EncuestaController::listar',
            null
        );
        $this->assertFalse($protected['allowed']);
        $this->assertSame(401, $protected['status']);
    }

    public function test_territory_geolocalizados_and_escuelas_enforce_live_plan_2(): void
    {
        $user = [
            'id' => 10,
            'rol_id' => 2,
            'organizacion_id' => 5,
            'plan_id' => 2, // Stale session claims plan 2
            'permisos' => ['personas.ver'],
        ];

        $withoutTerritorio = static fn (int $orgId): array => ['personas', 'dashboard'];
        $withTerritorio = static fn (int $orgId): array => ['personas', 'territorio'];

        foreach ([
            'App\\Modules\\Territory\\Infrastructure\\TerritoryController::obtenerGeolocalizados',
            'App\\Modules\\Territory\\Infrastructure\\TerritoryController::obtenerEscuelas',
        ] as $action) {
            $denied = RouteAuthorizationGuard::authorize($action, $user, null, $withoutTerritorio);
            $this->assertFalse($denied['allowed']);
            $this->assertSame(403, $denied['status']);
            $this->assertTrue($denied['module_locked']);
            $this->assertSame('territorio', $denied['required_module']);

            $allowed = RouteAuthorizationGuard::authorize($action, $user, null, $withTerritorio);
            $this->assertTrue($allowed['allowed']);
            $this->assertSame(['personas', 'territorio'], $allowed['live_modules']);
        }
    }

    public function test_module_catalog_validates_strict_allowlist_and_parses_safely(): void
    {
        $this->assertSame(
            \App\Shared\Infrastructure\Security\ModuleCatalog::ALL_MODULES,
            \App\Shared\Infrastructure\Security\ModuleCatalog::parseModules(null)
        );
        $this->assertSame([], \App\Shared\Infrastructure\Security\ModuleCatalog::parseModules('{invalid-json'));
        $this->assertSame(
            ['agenda', 'encuestas'],
            \App\Shared\Infrastructure\Security\ModuleCatalog::parseModules('["agenda","hacked","encuestas","agenda"]')
        );
        $this->assertNull(\App\Shared\Infrastructure\Security\ModuleCatalog::validateModules(['agenda', 'unknown_module']));
        $this->assertSame(['agenda', 'campanas'], \App\Shared\Infrastructure\Security\ModuleCatalog::validateModules(['agenda', 'campanas', 'agenda']));
    }

    public function test_importar_padron_and_superadmin_routes_require_rol_id_1(): void
    {
        $admin = ['id' => 2, 'rol_id' => 2, 'organizacion_id' => 1, 'permisos' => ['personas.crear', 'personas.ver']];
        $superAdmin = ['id' => 1, 'rol_id' => 1, 'organizacion_id' => 1, 'permisos' => []];

        foreach ([
            'App\\Modules\\Social\\Infrastructure\\ImportarPadronController::iniciarImportacion',
            'App\\Modules\\Social\\Infrastructure\\ImportarPadronController::importarCSV',
            'App\\Modules\\Social\\Infrastructure\\ImportarPadronController::finalizarImportacion',
            'App\\Modules\\Social\\Infrastructure\\ImportarPadronController::listarHistorial',
            'App\\Modules\\Tenant\\Infrastructure\\SuperadminController::listarOrganizaciones',
        ] as $action) {
            $denied = RouteAuthorizationGuard::authorize($action, $admin);
            $this->assertFalse($denied['allowed']);
            $this->assertSame(403, $denied['status']);

            $allowed = RouteAuthorizationGuard::authorize($action, $superAdmin);
            $this->assertTrue($allowed['allowed']);
        }
    }

    public function test_tipos_gestion_mutations_require_configuracion_gestionar_not_personas_ver(): void
    {
        $onlyPersonasVer = ['id' => 4, 'rol_id' => 4, 'organizacion_id' => 1, 'permisos' => ['personas.ver']];
        $withConfig = ['id' => 2, 'rol_id' => 2, 'organizacion_id' => 1, 'permisos' => ['configuracion.gestionar']];

        foreach ([
            'App\\Modules\\Social\\Infrastructure\\SocialController::crearTipoGestion',
            'App\\Modules\\Social\\Infrastructure\\SocialController::actualizarTipoGestion',
            'App\\Modules\\Social\\Infrastructure\\SocialController::eliminarTipoGestion',
        ] as $action) {
            $this->assertFalse(RouteAuthorizationGuard::authorize($action, $onlyPersonasVer)['allowed']);
            $this->assertTrue(RouteAuthorizationGuard::authorize($action, $withConfig)['allowed']);
        }
    }
}
