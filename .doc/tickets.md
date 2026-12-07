# Tickets de Seguridad y Despliegue en Hostinger (`crm_territorial`)

> **Origen**: Auditoría de seguridad (`/security-audit`, perfil `quick`, commit `dac5cd3`, rama `feature/audit-and-skills`) y análisis de portabilidad a **Hostinger Shared Web Hosting (Plan Unlimited / `public_html`)**.
> **Reportes completos (fuera del repo)**: `~/security-audit-skill/crm_territorial/run-1/REPORT.md`, `FINDINGS-DETAIL.md`, `NEEDS-VALIDATION.md`.
> **Uso**: Marcar `[x]` a medida que cada ticket sea implementado y verificado.

---

## Bloque 1 — Compatibilidad y Despliegue en Hostinger (Hacer antes de subir)

> **Diagnóstico rápido**: La app **NO** requiere build de frontend (es PHP >= 8.2 + ES Modules estáticos), pero **hoy NO funcionaría de forma segura ni completa** subiéndola tal cual a `public_html` por 4 bloqueos concretos: (1) falta el esquema SQL base (`database_schemas.sql`), (2) `SocialController` guarda archivos 5 niveles arriba escapando de la raíz del proyecto, (3) `public/index.php` tiene rutas fijas `../` y `.htaccess` no bloquea `.env`/scripts de debug, y (4) `vendor/` no está versionado y necesita generarse sin dependencias `dev`.

- [x] **HOST-01: Exportar y versionar el esquema SQL base (`01_base_schema.sql`)**
  - **Problema**: [database_seed.sql](file:///c:/xampp/htdocs/crm_territorial/database_seed.sql#L1) referencia `database_schemas.sql`, pero ese archivo no existe en el repo (las migraciones en `src/Shared/Infrastructure/Database/migrations/` arrancan en `02_rbac_schema.sql`). Sin el esquema base no se puede inicializar una base MySQL nueva en Hostinger.
  - **Fix**: Exportar la estructura `CREATE TABLE` base (sin datos reales) como `src/Shared/Infrastructure/Database/migrations/01_base_schema.sql` y documentar el orden de importación en phpMyAdmin / MySQL de Hostinger.

- [x] **HOST-02: Corregir la ruta de subida de archivos (`storage/uploads`) y permisos `0777`**
  - **Problema**: [SocialController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L1277-L1279) y [L1325](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L1325) suben 5 niveles (`__DIR__ . '/../../../../../storage/uploads/'`), saliendo **fuera** de la raíz del proyecto (contradice [Dockerfile](file:///c:/xampp/htdocs/crm_territorial/Dockerfile#L31) y puede fallar por `open_basedir` en Hostinger) y crean carpetas con `0777`.
  - **Fix**: Centralizar `STORAGE_PATH` configurable (por defecto `dirname(__DIR__, 4) . '/storage/uploads'`), cambiar `mkdir` a `0750` y validar `realpath()` al descargar.

- [x] **HOST-03: Preparar arquitectura segura para `public_html` en Hostinger y endurecer `.htaccess`**
  - **Problema**: [public/index.php](file:///c:/xampp/htdocs/crm_territorial/public/index.php#L3-L9) y [Config.php](file:///c:/xampp/htdocs/crm_territorial/src/Shared/Infrastructure/Config/Config.php#L38) tienen rutas relativas fijas (`../vendor`, `../.env`). Además, [.htaccess](file:///c:/xampp/htdocs/crm_territorial/.htaccess#L1-L5) y [public/.htaccess](file:///c:/xampp/htdocs/crm_territorial/public/.htaccess#L1-L13) no tienen reglas explícitas de bloqueo para `.env`, `.git`, `.sql`, `src/`, `vendor/`, `scratch/` ni `Options -Indexes`.
  - **Fix**:
    1. Hacer configurable `APP_BASE_PATH` en `public/index.php` para poder subir `src/`, `vendor/`, `storage/` y `.env` **un nivel arriba** de `public_html/` (ej. `domains/<tu-dominio>/crm_app/`) y dejar en `public_html/` solo el contenido de `public/`.
    2. Agregar en `.htaccess` reglas explícitas `Options -Indexes`, bloqueo de dotfiles (`.env`, `.git`), `.sql`, `composer.*`, `scratch/`, `src/`, `vendor/`, más headers de seguridad (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `CSP`).
    3. Agregar `.htaccess` en `storage/uploads/` deshabilitando la ejecución de PHP (`php_flag engine off` / `RemoveHandler`).

- [ ] **HOST-04: Eliminar scripts peligrosos de raíz y `scratch/` del deploy productivo**
  - **Problema**: Existen scripts sin autenticación versionados en Git: [scratch/check_users.php](file:///c:/xampp/htdocs/crm_territorial/scratch/check_users.php) (imprime `password_hash`), [scratch/update_password.php](file:///c:/xampp/htdocs/crm_territorial/scratch/update_password.php) (resetea `admin@esperanza.org` a `admin123`), [scratch/run_migration.php](file:///c:/xampp/htdocs/crm_territorial/scratch/run_migration.php), [dump_respuestas.php](file:///c:/xampp/htdocs/crm_territorial/dump_respuestas.php), [schema_objetivos.php](file:///c:/xampp/htdocs/crm_territorial/schema_objetivos.php) y [test_puntero.php](file:///c:/xampp/htdocs/crm_territorial/test_puntero.php).
  - **Fix**: Eliminar los scripts rotos/inseguros del repo (o exigir `PHP_SAPI === 'cli'` y excluir `scratch/`, `tests/`, `.doc/`, `.agents/`, `database_seed.sql` del paquete de subida y crear `.dockerignore`).

- [ ] **HOST-05: Empaquetar `vendor/` de producción y corregir parser de `.env`**
  - **Problema**: `vendor/` está en `.gitignore` y hoy tiene dependencias de dev (`phpunit`). Además, [Config::load()](file:///c:/xampp/htdocs/crm_territorial/src/Shared/Infrastructure/Config/Config.php#L18-L34) no limpia comillas ni comentarios `#` inline, lo que rompe contraseñas de MySQL con caracteres especiales, y `Config::get()` hace fallback a `$_SERVER`.
  - **Fix**: Corregir `Config::load()` para manejar comillas/comentarios y quitar fallback genérico a `$_SERVER`. Al desplegar en Hostinger, generar `vendor/` con `composer install --no-dev --optimize-autoloader` (por SSH en Hostinger o empaquetado local para PHP 8.2).

---

## Bloque 2 — Seguridad Alta (Obligatorio antes de exponer el link a internet)

- [ ] **SEC-HIGH-01: Corregir XSS almacenado sin autenticación en encuestas públicas y salida de IA**
  - **Archivos**: [public/js/views/encuestas.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/encuestas.js#L1024-L1114), [public/js/views/campanas.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/campanas.js#L1385-L1415), [EncuestaController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaController.php#L356-L386).
  - **Problema**: Cualquier usuario anónimo en internet puede enviar `respuesta_texto`/`nombre` en `POST /api/encuestas-public/{id}/responder` y ejecutar JavaScript en el navegador del administrador al ver resultados o al correr el análisis de Gemini (`innerHTML` y `Swal.fire({html})` sin escapar + prompt injection indirecto).
  - **Fix**: Escapar todas las salidas dinámicas con `escapeHtml()` o `textContent`, y separar `system_instruction` de los textos de encuestas en los prompts de Gemini.

- [ ] **SEC-HIGH-02: Bloquear respuestas públicas a encuestas cerradas/borrador y contaminación entre encuestas**
  - **Archivo**: [EncuestaRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaRepository.php#L238-L329), [L394-L454](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaRepository.php#L394-L454).
  - **Problema**: `registrarRespuesta()` no verifica `estado = 'activa'` ni que `pregunta_id`/`opcion_id` pertenezcan a `$encuestaId`; `obtenerResultados()` agrupa solo por `pregunta_id`, permitiendo a un atacante anónimo contaminar encuestas de cualquier organización.
  - **Fix**: Exigir `estado = 'activa'` y rango de fechas vigentes, validar que cada `pregunta_id`/`opcion_id` pertenezca a `$encuestaId`, y filtrar `obtenerResultados()` por `re.encuesta_id` y `re.organizacion_id`.

- [ ] **SEC-HIGH-03: Corregir IDOR multi-tenant y fuga de PII en `CampanaRepository`**
  - **Archivo**: [CampanaRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Campanas/Infrastructure/CampanaRepository.php#L98-L480).
  - **Problema**: `actualizar()` borra y reemplaza objetivos/segmentos/equipos de campañas ajenas sin chequear `rowCount()`; `obtenerMétricasDashboard()`, `obtenerComparativa()`, `registrarActividad()`, `registrarContacto()` y el CRUD de objetivos omiten verificar `organizacion_id`, exponiendo DNI/teléfonos/domicilios de otros tenants y permitiendo modificar campañas ajenas.
  - **Fix**: Agregar verificación obligatoria `SELECT id FROM campanas WHERE id = ? AND organizacion_id = ?` al inicio de cada método, validar pertenencia de `persona_id` y `usuario_id`, y agregar `organizacion_id` en todos los `JOIN`.

- [ ] **SEC-HIGH-04: Corregir sobrescritura cross-tenant de preguntas en `EncuestaRepository::actualizar()`**
  - **Archivo**: [EncuestaRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaRepository.php#L165-L225).
  - **Problema**: Ejecuta `DELETE FROM preguntas_encuesta WHERE encuesta_id = ?` sin verificar que el `UPDATE encuestas` haya encontrado la encuesta en la organización del usuario.
  - **Fix**: Ejecutar `SELECT id FROM encuestas WHERE id = ? AND organizacion_id = ? FOR UPDATE` al inicio de la transacción y abortar si no existe.

- [ ] **SEC-HIGH-05: Corregir propiedad por usuario y fuga cross-tenant de PII en `Agenda`**
  - **Archivos**: [AgendaController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Agenda/Infrastructure/AgendaController.php#L72-L123), [EventRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Agenda/Infrastructure/EventRepository.php#L24-L87).
  - **Problema**: Usuarios no-admin pueden editar/borrar eventos de otros usuarios del mismo tenant; además `create()`/`update()` aceptan `persona_id`, `gestion_id` y `usuario_id` de otros tenants que luego se exponen en `listByTenant()`.
  - **Fix**: Validar `usuario_id === currentUser.id` para no-admins en crear/editar/borrar, validar que todas las FKs pertenezcan a `$tenantId`, y filtrar todos los `LEFT JOIN` por `organizacion_id`.

- [ ] **SEC-HIGH-06: Corregir brechas cross-tenant en `Social`, `Padrón` y `UserRepository`**
  - **Archivos**: [SocialController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L181), [L310](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L310), [L878](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L878), [L1142](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L1142), [L1175](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L1175), [PersonaRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/PersonaRepository.php#L101), [GestionRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/GestionRepository.php#L64), [L229](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/GestionRepository.php#L229), [UserRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Tenant/Infrastructure/UserRepository.php#L258), [ImportarPadronController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/ImportarPadronController.php#L860).
  - **Problema**: Faltan validaciones de `organizacion_id` para `puntero_id`, `persona_id` en notas/visitas, `gestion_id` al subir archivos, `tipo_gestion_id`, `sede_id` en `actualizarUsuario()`, y caché de coordenadas en `ImportarPadronController`.
  - **Fix**: Validar pertenencia al tenant antes de escribir en cada método y agregar filtros `organizacion_id` en los `JOIN` y consultas de geocodificación.

- [ ] **SEC-HIGH-07: Corregir XSS almacenado en subida/descarga de archivos adjuntos**
  - **Archivo**: [SocialController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L1265-L1341).
  - **Problema**: Acepta cualquier extensión y guarda el `$_FILES['archivo']['type']` del cliente sin verificar, luego sirve el archivo `inline` con ese `Content-Type` y sin `X-Content-Type-Options: nosniff` ni CSP (permite subir HTML/SVG ejecutable en el mismo origen). Además el nombre en `Content-Disposition` no está sanitizado.
  - **Fix**: Imponer límite de tamaño en servidor, lista blanca estricta de extensiones + detección MIME real con `finfo_file()`, servir con `Content-Disposition: attachment` (nombre sanitizado), `X-Content-Type-Options: nosniff` y `Content-Security-Policy: default-src 'none'; sandbox`.

- [ ] **SEC-HIGH-08: Eliminar XSS sistémico en el SPA (`innerHTML`, `document.write`, `Swal.fire`, Leaflet `bindPopup`, `ToastManager`)**
  - **Archivos**: [public/js/components/toast.js](file:///c:/xampp/htdocs/crm_territorial/public/js/components/toast.js#L29-L40), [gestion-detalle.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/gestion-detalle.js#L184-L470), [territorio.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/territorio.js#L253-L571), [campanas.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/campanas.js), [personas.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/personas.js), [responder-encuesta.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/responder-encuesta.js), [habitantes.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/habitantes.js).
  - **Fix**: Crear un helper compartido `public/js/utils/escape.js`, escapar toda interpolación HTML o migrar a `textContent`/`.value`, y reemplazar `printWindow.document.write()` por construcción segura de DOM.

- [ ] **SEC-HIGH-09: Bloquear escalación de privilegios a `Administrador` (`rol_id = 2`) en `UserRepository`**
  - **Archivo**: [UserRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Tenant/Infrastructure/UserRepository.php#L78-L89), [L149](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Tenant/Infrastructure/UserRepository.php#L149), [L216-L248](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Tenant/Infrastructure/UserRepository.php#L216-L248), [L283](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Tenant/Infrastructure/UserRepository.php#L283).
  - **Problema**: Solo se bloquea `rol_id = 1` (SuperAdmin); cualquier rol personalizado con `usuarios.crear` puede auto-promoverse a `rol_id = 2` (Administrador) o resetear/desactivar admins existentes.
  - **Fix**: Prohibir auto-cambio de `rol_id`, exigir que los permisos del rol asignado sean subconjunto de los del usuario actual (restringiendo `rol_id = 2` a Admin/SuperAdmin), e impedir editar/resetear/desactivar usuarios con mayores privilegios.

---

## Bloque 3 — Seguridad Media y Baja

- [ ] **SEC-MED-01: Cambiar RBAC de `public/index.php` a *default-deny* y mover checks de `plan_id`/`superadminOnly` al backend**
  - **Archivos**: [public/index.php](file:///c:/xampp/htdocs/crm_territorial/public/index.php#L249-L321), [public/js/router.js](file:///c:/xampp/htdocs/crm_territorial/public/js/router.js#L12-L17), [TerritoryController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Territory/Infrastructure/TerritoryController.php).
  - **Fix**: Denegar por defecto toda ruta no listada en una allowlist pública explícita; agregar permisos para `Encuestas`, `Campanas`, `Agenda`, `Territory`, `ChatIA`, `contarMiembrosRol` y cambiar `crear/actualizar/eliminarTipoGestion` de `personas.ver` a un permiso de configuración; validar `plan_id` y restricción de `ImportarPadronController` en el servidor (también revisar `DomicilioRepository` `$isTenantTable = false` y escritura en tabla global `barrios`).

- [ ] **SEC-MED-02: Implementar revocación de sesión y validación de estado vivo en DB**
  - **Archivos**: [public/index.php](file:///c:/xampp/htdocs/crm_territorial/public/index.php#L48-L50), [AuthController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Auth/Infrastructure/AuthController.php#L55-L69).
  - **Fix**: Agregar columna `session_version` (o verificación indexada por request) para comprobar `u.estado = 'activo'`, `o.estado = 'activo'` y `session_version`, invalidando sesiones al desactivar usuarios, suspender organizaciones o resetear contraseñas.

- [ ] **SEC-MED-03: Exigir contraseña actual en `changePassword` y regenerar ID de sesión**
  - **Archivo**: [AuthController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Auth/Infrastructure/AuthController.php#L55-L72), [L147-L176](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Auth/Infrastructure/AuthController.php#L147-L176).
  - **Fix**: Validar `current_password` con `password_verify()`, subir mínimo a 10-12 caracteres, y llamar `session_regenerate_id(true)` en `login()` y `changePassword()`.

- [ ] **SEC-MED-04: Agregar protección CSRF, restringir CORS `*` y quitar fallback `php://input` sin `Content-Type`**
  - **Archivos**: [public/index.php](file:///c:/xampp/htdocs/crm_territorial/public/index.php#L12-L45), [EncuestaController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaController.php#L42), [CampanaController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Campanas/Infrastructure/CampanaController.php#L41).
  - **Fix**: Emitir y validar token CSRF por sesión en todos los métodos mutantes, validar `Origin`/`Referer`, reemplazar `Access-Control-Allow-Origin: *` por el origen configurado, y exigir `Content-Type: application/json`.

- [ ] **SEC-MED-05: Unificar cuota diaria de IA (`ia_usage_diario`) y proteger `GEMINI_API_KEY`**
  - **Archivos**: [EncuestaController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaController.php#L320-L376), [CampanaController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Campanas/Infrastructure/CampanaController.php#L263-L311), [ChatIAController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/ChatIAController.php#L167).
  - **Fix**: Extraer un `IAQuotaService` atómico para los 3 controladores de IA, cifrar `organizaciones.gemini_api_key` en reposo, y enviar la clave por header `x-goog-api-key` en lugar de `?key=` en la URL.

- [ ] **SEC-MED-06: Endurecer endpoints públicos de encuestas (`SELECT *`, tokens y rate limit)**
  - **Archivo**: [EncuestaRepository.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaRepository.php#L130-L151), [L249-L270](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaRepository.php#L249-L270).
  - **Fix**: Reemplazar `SELECT *` por columnas públicas explícitas, usar tokens/UUID en URLs públicas, agregar rate limit (y también en `/api/auth/login`), exigir datos cuando `anonima = 0` y unificar mensajes de error.

- [ ] **SEC-MED-07: Acotar importaciones CSV/JSON y geocodificación Nominatim para evitar timeouts en Hostinger**
  - **Archivos**: [ImportarPadronController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/ImportarPadronController.php#L323), [L878](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/ImportarPadronController.php#L878), [EncuestaController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Encuestas/Infrastructure/EncuestaController.php#L192).
  - **Fix**: Poner límites estrictos de tamaño/filas/columnas por request y limitar o desacoplar las llamadas síncronas con `usleep(300000)` a Nominatim.

- [ ] **SEC-MED-08: Corregir verificación TLS de MySQL (`PDOConnection.php`)**
  - **Archivo**: [PDOConnection.php](file:///c:/xampp/htdocs/crm_territorial/src/Shared/Infrastructure/Database/PDOConnection.php#L36-L49).
  - **Fix**: Mantener `ATTR_SSL_VERIFY_SERVER_CERT => true` cuando `DB_SSL=true` y requerir CA válida (fallar cerrado si falta).

- [ ] **SEC-MED-09: Fijar/auto-alojar librerías CDN con SRI y proteger PII offline en `localStorage`**
  - **Archivos**: [public/index.html](file:///c:/xampp/htdocs/crm_territorial/public/index.html#L13-L22), [territorio.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/territorio.js#L385-L389), [encuestas.js](file:///c:/xampp/htdocs/crm_territorial/public/js/views/encuestas.js#L1470-L1546).
  - **Fix**: Auto-alojar `lucide`, `leaflet`, `leaflet.heat` y `sweetalert2` en `public/vendor/` (o fijar versiones exactas con `integrity` SHA-384), y cifrar o limpiar `offline_respuestas` al cerrar sesión.

- [ ] **SEC-LOW-01: Centralizar manejo de excepciones HTTP 500 respetando `APP_DEBUG`**
  - **Archivos**: 91 bloques `catch` en los 10 controladores (ej. [AuthController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Auth/Infrastructure/AuthController.php#L174), [SocialController.php](file:///c:/xampp/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L1307)).
  - **Fix**: Loguear el error real con `error_log()` y devolver un mensaje genérico cuando `Config::isDebug()` sea `false`.

- [ ] **SEC-LOW-02: Validar proxy de confianza en `AuditLogger` y `X-Forwarded-Proto`**
  - **Archivos**: [AuditLogger.php](file:///c:/xampp/htdocs/crm_territorial/src/Shared/Infrastructure/Security/AuditLogger.php#L19-L21), [public/index.php](file:///c:/xampp/htdocs/crm_territorial/public/index.php#L22-L28).
  - **Fix**: Usar `REMOTE_ADDR` por defecto y solo aceptar headers `X-Forwarded-*` desde una lista explícita `TRUSTED_PROXIES`, validando la IP con `filter_var`.

---

## Bloque 4 — Validaciones en Hostinger hPanel (Al momento de desplegar — `needs_validation`)

- [ ] **VAL-01: Verificar PHP 8.2/8.3 y extensiones en Hostinger hPanel**
  - Confirmar PHP `8.2` o `8.3`, extensiones `pdo_mysql`, `curl`, `mbstring`, `fileinfo` activas, y `display_errors = Off`.

- [ ] **VAL-02: Verificar aislamiento webroot y reglas `.htaccess` en LiteSpeed**
  - Probar que `/.env`, `/.git/HEAD`, `/database_seed.sql`, `/composer.json` y cualquier archivo fuera de `public/` devuelvan `403` o `404`, y que `storage/uploads/` no ejecute scripts PHP.

- [ ] **VAL-03: Verificar HTTPS forzado, cookies seguras y credenciales iniciales**
  - Activar **Forzar HTTPS** en hPanel, confirmar `APP_ENV=production` y `APP_DEBUG=false` en `.env`, verificar que la cookie `PHPSESSID` tenga `Secure; HttpOnly; SameSite=Lax`, y confirmar que no exista ningún usuario con contraseña `admin123` en la base de producción.
