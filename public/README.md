# Punto de Entrada Público (`public`)

## Resumen
Raíz HTTP pública de CRM Territorial que separa el tráfico entre archivos estáticos, el front controller REST de PHP (`index.php`) para rutas `/api/*` y el documento base de la aplicación SPA (`index.html`), orquestado mediante reglas de reescritura de Apache (`.htaccess`).

## Interfaz (Interface)
- `[.htaccess:RewriteRule]` — Sirve archivos físicos existentes directamente, reescribe `^api/(.*)$` hacia `index.php [QSA,L]` y redirige cualquier otra URL cliente hacia `index.html [L]`.
- `[index.html:#app]` — Shell HTML de la SPA que carga fuentes (Google Fonts), librerías globales CDN (`lucide`, `leaflet@1.9.4`, `sweetalert2@11`), hojas de estilo base (`./css/index.css?v=3`, `./css/components.css?v=3`, `./css/views.css?v=6`), `./js/theme.js?v=3`, los contenedores `#app` y `#toast-container`, y arranca el módulo ES `./js/app.js`.
- `[index.php:$dispatcher]` — Front controller HTTP basado en `FastRoute\simpleDispatcher` que expone todos los endpoints REST bajo `/api/`:
  - Auth: `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/change-password`.
  - Territory: `/api/territory/barrios`, `/api/territory/barrios-all`, `/api/territory/domicilios`, `/api/territory/geolocalizados`, `/api/territory/escuelas`, `/api/territory/tipos-visita`.
  - Social: `/api/social/personas-list`, `/api/social/personas`, `/api/social/personas/{id}`, `/api/social/punteros`, `/api/social/punteros/{id}/votantes`, `/api/social/personas/{id}/rol-puntero`, `/api/social/personas/{id}/asignar-puntero`, `/api/social/familias`, `/api/social/familias/{id}/miembros`, `/api/social/familias/{id}/miembros/{personaId}`, `/api/social/personas/{personaId}/gestiones`, `/api/social/personas/{id}/timeline`, `/api/social/personas/{id}/notas`, `/api/social/personas/{id}/visitas`, `/api/social/etiquetas`, `/api/social/gestiones`, `/api/social/gestiones/{id}/detalle`, `/api/social/gestiones/{id}/notas`, `/api/social/gestiones/{id}/archivos`, `/api/social/archivos/{id}`, `/api/social/gestiones/{id}/estado`, `/api/social/importar-padron/iniciar`, `/api/social/importar-padron`, `/api/social/importar-padron/finalizar`, `/api/social/padrones-historial`, `/api/social/estadisticas-escuelas`, `/api/social/dashboard-kpis`, `/api/social/circuitos`, `/api/social/chat-ia`, `/api/social/ia-quota`, `/api/social/tipos-gestion`, `/api/social/tipos-gestion/{id}`.
  - Encuestas: `/api/encuestas`, `/api/encuestas/{id}`, `/api/encuestas-public/{id}`, `/api/encuestas-public/{id}/responder`, `/api/encuestas/{id}/resultados`, `/api/encuestas-importadas`, `/api/encuestas/importar`, `/api/encuestas/{id}/analizar`.
  - Campañas: `/api/campanas`, `/api/campanas/{id}`, `/api/campanas/{id}/actividades`, `/api/campanas/{id}/contactos`, `/api/campanas/{id}/dashboard`, `/api/campanas/{id}/comparar`, `/api/campanas/{id}/analizar`, `/api/campanas/{id}/objetivos`, `/api/campanas/{id}/objetivos/{objId}`.
  - Tenant y Roles: `/api/tenant/usuarios`, `/api/tenant/sedes`, `/api/tenant/usuarios/{id}`, `/api/tenant/usuarios/{id}/estado`, `/api/tenant/usuarios/{id}/reset-password`, `/api/tenant/roles`, `/api/tenant/roles/{id}`, `/api/tenant/permisos`, `/api/tenant/roles/{id}/miembros`.
  - SuperAdmin: `/api/superadmin/organizaciones`, `/api/superadmin/organizaciones/{id}/estado`, `/api/superadmin/organizaciones/{id}/plan`, `/api/superadmin/usuarios/{id}/estado`, `/api/superadmin/usuarios/{id}/reset-password`.
  - Agenda: `/api/agenda/eventos`, `/api/agenda/eventos/{id}`.
- Subdirectorios:
  - [./js/README.md](./js/README.md) — Núcleo del frontend SPA, enrutador, store, tema, componentes y vistas.

## Invariantes (Invariants)
- `[index.php:OPTIONS]` — Las peticiones `OPTIONS` responden inmediatamente con HTTP `200` y finalizan la ejecución tras emitir encabezados CORS.
- `[index.php:session_start]` — Configura cookies de sesión con `session.cookie_httponly=1`, `session.use_only_cookies=1`, `session.cookie_samesite=Lax` y `session.cookie_secure` según `$_SERVER['HTTPS']`.
- `[index.php:$_POST]` — Decodifica cuerpos `application/json` en `$_POST` y parsea cuerpos `application/x-www-form-urlencoded` en peticiones `PUT`, `DELETE` y `PATCH` fusionándolos en `$_POST`.
- `[index.php:$basePaths]` — Normaliza `$_SERVER['REQUEST_URI']` removiendo query strings, aplicando `rawurldecode` y eliminando una sola vez los prefijos `/crm_territorial/public` o `/crm_territorial`.
- `[index.php:debe_cambiar_password]` — Si `TenantContext::getCurrentUser()` tiene `debe_cambiar_password == 1`, bloquea con HTTP `403` (`force_password_change: true`) cualquier ruta salvo `AuthController::changePassword`, `logout`, `login` y `me`.
- `[index.php:$actionPermissions]` — Verifica permisos RBAC declarados por `Controller::action` antes de instanciar el controlador; los usuarios con `rol_id === 1` (SuperAdmin) omiten esta comprobación y los no autorizados reciben HTTP `403`.
- `[index.php:Throwable]` — Cualquier excepción no capturada del controlador devuelve HTTP `500` en JSON, exponiendo mensaje/archivo/línea únicamente cuando `Config::isDebug()` es verdadero.

## Efectos Secundarios (Side Effects)
- `[index.php:Config::load]` — Carga variables de entorno desde `../.env`.
- `[index.php:session_start]` — Inicia o reanuda la sesión PHP e inicializa `TenantContext::setCurrentUser($_SESSION['user'])` si existe sesión activa.
- `[index.php:header]` — Emite encabezados HTTP CORS (`Access-Control-Allow-Origin: *`, métodos y headers permitidos) y `Content-Type: application/json; charset=utf-8` en respuestas de error.
- `[index.html:script]` — Carga scripts externos desde CDNs (Google Fonts, `unpkg.com`, `cdn.jsdelivr.net`) y ejecuta `./js/theme.js?v=3` y `./js/app.js`.

## Verificación
- Run: `vendor/bin/phpunit`
