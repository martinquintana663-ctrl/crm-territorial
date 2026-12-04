# Controladores de Vistas SPA (`public/js/views`)

## Resumen
Módulos de vista del frontend SPA encargados de renderizar las pantallas autenticadas y públicas del CRM Territorial, coordinar formularios y modales (SweetAlert2), mapas interactivos (Leaflet) y consumir los endpoints REST de la API (`/api/...`). Cada archivo sigue la convención de exportar una función asíncrona `render(container)`.

## Interfaz (Interface)
- `[agenda.js:render]` — Renderiza el calendario mensual de eventos, filtros por tipo (`all`, `reunion`, `recordatorio`, `gestion`, `otro`), panel de próximos eventos y modales CRUD de eventos.
- `[campanas.js:render]` — Controlador de campañas políticas con sub-vistas (`list`, `dashboard`, `editor`) y pestañas (`general`, `objetivos`, `agenda`, `contactos`, `segmentacion`, `mapa`, `ia_comparador`). Además expone handlers globales `window.handleAddObjetivo`, `window.handleEditObjetivo` y `window.handleDeleteObjetivo`.
- `[configuracion.js:render]` — Panel de configuración con pestañas de Tipos de Asistencia, Organización, Planes/Suscripción (`Starter`, `Profesional`, `Elite`), Usuarios y Roles/Permisos.
- `[dashboard.js:render]` — Dashboard de KPIs territoriales, cobertura por circuito, tipos de asistencia, demografía (sexo y rangos de edad), últimas gestiones y estadísticas por escuela.
- `[encuestas.js:render]` — Gestión de encuestas con sub-vistas `list`, `editor` (constructor de preguntas), `stats` (resultados + análisis IA), `offline` (encuestador con cola local) e `import` (importador CSV).
- `[gestion-detalle.js:render]` — Vista de seguimiento de una gestión específica (requiere `?id=...` en `window.location.search`) con notas internas, carga de archivos drag & drop, impresión de nota de pedido y agendado de visitas.
- `[gestiones.js:render]` — Bandeja de trámites con KPIs clicables, filtros combinados, vista en tabla paginada y tablero Kanban drag & drop con cambio de estado y enlaces de notificación por WhatsApp.
- `[habitantes.js:render]` — Importador masivo de padrón CSV dividido en lotes (`CHUNK_SIZE = 100`), descarga de plantilla CSV y tabla de historial de padrones sincronizados.
- `[inicio.js:render]` — Vista principal con chat integrado al asistente de IA (Gemini), indicador de cuota diaria y panel lateral de resumen territorial.
- `[login.js:render]` — Pantalla de inicio de sesión contra `POST /api/auth/login` con bloqueo temporal de modo claro.
- `[personas.js:render]` — Gestión integral de ciudadanos con sub-vistas `list` (búsqueda y filtros avanzados), `create`, `edit` y `detail` (ficha civil, domicilio, grupo familiar, votantes a cargo, gestiones y línea de tiempo de notas/visitas).
- `[puntero-detalle.js:render]` — Detalle de ciudadanos a cargo de un puntero político, con búsqueda/vinculación y desvinculación de votantes.
- `[punteros.js:render]` — Listado paginado de punteros políticos, promoción de ciudadanos a puntero y revocación de rol.
- `[responder-encuesta.js:render]` — Vista pública (sin autenticación) para responder una encuesta identificada por `?id=...` en `window.location.search`.
- `[superadmin.js:render]` — Panel global SaaS para crear organizaciones y administradores, habilitar/suspender tenants, configurar planes/límites de IA y restablecer contraseñas de administradores.
- `[territorio.js:render]` — Mapa territorial Leaflet con marcadores agrupados por domicilio, capa de calor (`leaflet.heat`), escuelas electorales, buscador con autocompletado y filtros de ayuda, circuito y edad.

## Invariantes (Invariants)
- `[agenda.js:apiBase]`, `[campanas.js:apiBase]`, `[configuracion.js:apiBase]`, `[dashboard.js:apiBase]`, `[encuestas.js:apiBase]`, `[gestion-detalle.js:render]`, `[gestiones.js:apiBase]`, `[habitantes.js:apiBase]`, `[inicio.js:apiBase]`, `[login.js:apiBase]`, `[personas.js:apiBase]`, `[puntero-detalle.js:apiBase]`, `[punteros.js:apiBase]`, `[responder-encuesta.js:apiBase]`, `[superadmin.js:apiBase]`, `[territorio.js:apiBase]` — Todas las vistas resuelven `apiBase` con prefijo `/crm_territorial/public/api` si `window.location.pathname` inicia con `/crm_territorial/public`, o `/api` en caso contrario.
- `[inicio.js:render]` — Si `store.getState().user` es nulo, redirige vía `window.location.href = basePath + '/login'`; las demás vistas autenticadas (excepto `[gestion-detalle.js:render]`, que solo valida el query param `id` antes de ejecutar `loadData()`) interrumpen el render mostrando estado de carga cuando falta `user`.
- `[gestion-detalle.js:render]` — Exige el parámetro query `id`; si está ausente navega a `/gestiones`.
- `[puntero-detalle.js:render]` — Requiere `window.pendingDetailPunteroId`; si está ausente navega a `/punteros`.
- `[personas.js:render]` — Al iniciar reinicia `currentSubView = 'list'`, pero si existe `window.pendingDetailPersonaId`, navega inmediatamente a la sub-vista `detail` de ese ID y limpia la variable global.
- `[login.js:render]` — Fuerza tema claro (`setLoginLock(true)` o `data-theme="light"`) durante el login y restaura la preferencia del usuario (`setLoginLock(false)`) tras autenticación exitosa.
- `[configuracion.js:handleUserPermissionsModal]` — Los roles globales (`organizacion_id === null`) o compartidos por más de un usuario (`memberCount > 1`) nunca se editan in-place; se clonan en un rol personalizado antes de asignarlo al usuario.
- `[configuracion.js:render]` — Solo carga usuarios y roles si `store.getState().user.permisos` incluye `"usuarios.ver"`.
- `[habitantes.js:handleFormSubmit]` — Lee el CSV en codificación `windows-1252`, divide las filas en lotes de `CHUNK_SIZE = 100` y siempre ejecuta el ciclo `iniciar` → lotes `importar-padron` → `finalizar` (marcando `'error'` si ocurre una excepción).
- `[encuestas.js:handleSaveSurvey]` — Impide guardar una encuesta si `editorQuestions.length === 0`.
- `[responder-encuesta.js:render]` — Exige el parámetro query `id`; si falta o la encuesta no está disponible, renderiza una tarjeta de error sin mostrar el formulario.
- `[campanas.js:renderSubView]` — Destruye explícitamente la instancia de Leaflet (`campanaMap.remove()`) antes de cambiar de sub-vista o pestaña.

## Efectos Secundarios (Side Effects)
- `[agenda.js:render]` — Realiza llamadas `fetch` a `/agenda/eventos`, `/social/gestiones`, `/social/personas`, `/tenant/usuarios` y `/auth/logout`; muta el DOM y abre modales `window.Swal`.
- `[campanas.js:render]` — Realiza llamadas `fetch` a `/campanas`, `/campanas/:id`, `/campanas/:id/dashboard`, `/campanas/:id/objetivos`, `/campanas/:id/contactos`, `/campanas/:id/actividades`, `/campanas/:id/comparar`, `/campanas/:id/analizar`, `/territory/barrios-all`, `/social/personas`, `/tenant/usuarios` y `/auth/logout`; asigna handlers globales en `window` (`handleAddObjetivo`, `handleEditObjetivo`, `handleDeleteObjetivo`, `currentObjetivos`) y monta mapas Leaflet con tiles de OpenStreetMap.
- `[configuracion.js:render]` — Realiza llamadas `fetch` a `/tenant/usuarios`, `/tenant/roles`, `/tenant/sedes`, `/tenant/permisos`, `/social/tipos-gestion`, `/social/punteros`, `/social/personas` y `/auth/logout`; modifica `window.pendingDetailPersonaId` y navega vía `window.router`.
- `[dashboard.js:render]` — Consulta `/social/dashboard-kpis`, `/social/estadisticas-escuelas` y `/auth/logout`.
- `[encuestas.js:render]` — Consume `/encuestas`, `/encuestas/:id`, `/encuestas/:id/resultados`, `/encuestas/:id/analizar`, `/encuestas/importar`, `/encuestas-public/:id`, `/encuestas-public/:id/responder` y `/auth/logout`; lee/escribe `localStorage['offline_respuestas']`, consulta `navigator.geolocation`, lee archivos locales con `FileReader`, copia al portapapeles con `document.execCommand('copy')` y carga imágenes QR desde `api.qrserver.com`.
- `[gestion-detalle.js:render]` — Consume `/social/gestiones/:id/detalle`, `/social/gestiones/:id/notas`, `/social/gestiones/:id/archivos`, `/social/archivos/:id`, `/tenant/usuarios` y `/agenda/eventos`; inyecta `<style id="spinner-style">` en `document.head` y abre una ventana de impresión (`window.open` + `window.print`).
- `[gestiones.js:render]` — Carga hojas de estilo vía `ensureStylesheet('components.css?v=3')` y `ensureStylesheet('views.css?v=6')`; consume `/social/gestiones`, `/social/gestiones/:id/estado`, `/social/tipos-gestion`, `/social/personas`, `/social/personas/:id/gestiones` y `/auth/logout`; escribe `window.pendingDetailPersonaId` y navega vía `window.router`.
- `[habitantes.js:render]` — Lee archivos CSV locales con `FileReader`, dispara descargas de `plantilla_padron.csv` vía `<a download>`, y realiza `fetch` a `/social/importar-padron/iniciar`, `/social/importar-padron`, `/social/importar-padron/finalizar`, `/social/padrones-historial` y `/auth/logout`.
- `[inicio.js:render]` — Consume `/social/dashboard-kpis`, `/social/punteros`, `/social/ia-quota`, `/social/chat-ia` y `/auth/logout`; inyecta `<style id="chat-style-keyframes">` en `document.head`.
- `[login.js:render]` — Carga `components.css?v=3` y `views.css?v=6`, invoca `POST /auth/login`, actualiza `store.setUser(data.user)`, manipula `data-theme` / `themeManager.setLoginLock` y lee `localStorage['crm_theme_preference']`.
- `[personas.js:render]` — Consume `/social/personas`, `/social/personas/:id`, `/social/personas-list`, `/social/familias`, `/social/familias/:id/miembros`, `/social/personas/:id/gestiones`, `/social/personas/:id/timeline`, `/social/personas/:id/notas`, `/social/personas/:id/visitas`, `/social/personas/:id/asignar-puntero`, `/social/punteros`, `/social/punteros/:id/votantes`, `/social/tipos-gestion`, `/social/circuitos`, `/territory/barrios`, `/territory/barrios-all`, `/territory/tipos-visita` y `/auth/logout`.
- `[puntero-detalle.js:render]` — Consume `/social/punteros/:id/votantes`, `/social/personas`, `/social/personas/:id/asignar-puntero` y `/auth/logout`.
- `[punteros.js:render]` — Consume `/social/punteros`, `/social/personas`, `/social/personas/:id/rol-puntero` y `/auth/logout`; escribe `window.pendingDetailPunteroId`, `window.pendingDetailPunteroName` y `window.pendingDetailPersonaId`.
- `[responder-encuesta.js:render]` — Consume `/encuestas-public/:id` y `/encuestas-public/:id/responder`; solicita geolocalización opcional vía `navigator.geolocation.getCurrentPosition`.
- `[superadmin.js:render]` — Consume `/superadmin/organizaciones`, `/superadmin/organizaciones/:id/plan`, `/superadmin/organizaciones/:id/estado`, `/superadmin/usuarios/:id/estado`, `/superadmin/usuarios/:id/reset-password` y `/auth/logout`.
- `[territorio.js:render]` — Consume `/territory/geolocalizados`, `/territory/escuelas` y `/auth/logout`; monta mapas Leaflet con tiles de OpenStreetMap e inyecta dinámicamente `<script src="https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js">` en `document.head` al activar la vista de calor.

## Verificación
- Run: `vendor/bin/phpunit`
