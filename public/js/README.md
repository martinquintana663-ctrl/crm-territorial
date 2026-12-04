# Núcleo del Frontend SPA (`public/js`)

## Resumen
Capa central del frontend SPA encargada del arranque inicial de sesión, el estado reactivo global, el enrutamiento basado en History API con guardas de autenticación/rol/permiso/plan y la gestión del tema claro/oscuro.

## Interfaz (Interface)
- `[app.js:window.router]` — Expone la instancia singleton del enrutador en el ámbito global `window.router` y registra el bootstrap en `DOMContentLoaded` contra `GET /api/auth/me`.
- `[router.js:router]` — Instancia singleton exportada de `[router.js:Router]` con métodos `init()`, `navigate(url)`, `handleRouting(isStateUpdate = false)`, `renderView(viewName)`, `updateActiveSidebarLink(viewName)`, `filterSidebarLinks()`, `setupSidebar()`, `renderForcePasswordChange()`, `renderUpgradePrompt(route)` y `renderNotFound()`.
- `[router.js:routes]` — Mapa de rutas cliente registradas (`/login`, `/inicio`, `/dashboard`, `/territorio`, `/personas`, `/gestiones`, `/gestion-detalle`, `/usuarios`, `/habitantes`, `/configuracion`, `/agenda`, `/encuestas`, `/campanas`, `/punteros`, `/puntero-detalle`, `/responder-encuesta`, `/superadmin`).
- `[store.js:store]` — Instancia singleton exportada de `[store.js:GlobalStore]` con estado `{ user, isAuthenticated, isInitialized }` y métodos `subscribe(listener)`, `setState(newState)`, `getState()`, `setUser(user)` y `clearUser()`.
- `[theme.js:window.themeManager]` — Instancia global de `[theme.js:ThemeManager]` con métodos `getPreferredTheme()`, `init()`, `applyThemeDom(theme)`, `setTheme(theme)`, `setLoginLock(locked)`, `toggleTheme()`, `injectToggleButton()` y `updateButtonIcon()`.
- Subdirectorios:
  - [./components/README.md](./components/README.md) — Componentes UI reutilizables (`Pagination`, `ensureStylesheet`, `toast`).
  - [./views/README.md](./views/README.md) — Controladores de vistas SPA (`render(container)`).

## Invariantes (Invariants)
- `[app.js:DOMContentLoaded]` — Siempre marca `store.setState({ isInitialized: true })` e invoca `router.init()` en el bloque `finally`, incluso si falla la consulta inicial a `/auth/me`.
- `[router.js:Router.handleRouting]` — Aplica los guardas en orden estricto: redirección raíz (`/`), verificación de ruta existente (404), autenticación (`requiresAuth`), redirección desde `/login` si ya está autenticado, cambio obligatorio de contraseña (`parseInt(authState.user.debe_cambiar_password) === 1`), aislamiento de SuperAdmin (`parseInt(authState.user.rol_id) === 1` confinado exclusivamente a rutas `superadminOnly`), validación de `route.permission` y validación de `route.plan`.
- `[router.js:basePath]` y `[app.js:apiBase]` — Detectan despliegues bajo `/crm_territorial/public` a partir de `window.location.pathname` para prefijar rutas de navegador y llamadas API.
- `[store.js:GlobalStore.setUser]` — Mantiene sincronizado `isAuthenticated: user !== null` cada vez que cambia `user`.
- `[theme.js:ThemeManager.init]` y `[theme.js:ThemeManager.setLoginLock]` — Cuando `window.location.pathname.endsWith('/login')` o `loginLocked` es `true`, fuerza `data-theme="light"` sin sobrescribir `localStorage['crm_theme_preference']` y oculta `#theme-toggle-btn`.

## Efectos Secundarios (Side Effects)
- `[app.js:DOMContentLoaded]` — Ejecuta `GET ${apiBase}/auth/me`, muta `window.router` y actualiza `store`.
- `[router.js:Router.init]` — Registra listeners globales en `window` (`popstate`), `document` (`click` sobre `[data-link]`) y suscribe `handleRouting(true)` a `store`.
- `[router.js:Router.navigate]` — Modifica el historial del navegador vía `window.history.pushState`.
- `[router.js:Router.renderView]` — Importa módulos ES dinámicamente (`./views/${viewName}.js?v=...`), sobrescribe `#app`, actualiza `document.title`, ajusta `themeManager.setLoginLock`, oculta/bloquea enlaces de `.sidebar nav a` y lee/escribe `localStorage['sidebar-collapsed']`.
- `[router.js:Router.renderForcePasswordChange]` — Envía `POST ${apiBase}/auth/change-password` y `POST ${apiBase}/auth/logout`, mutando `store`.
- `[theme.js:ThemeManager]` — Lee/escribe `localStorage['crm_theme_preference']`, modifica el atributo `data-theme` de `document.documentElement`, inyecta `<button id="theme-toggle-btn">` en `document.body` y refresca íconos con `window.lucide.createIcons()`.

## Verificación
- Run: `vendor/bin/phpunit`
