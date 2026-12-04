# crm_territorial Blueprint

## Resumen del Sistema

`crm_territorial` es una aplicación SaaS multi-tenant de CRM Territorial y Gestión Social construida con un backend PHP (`>= 8.2`, enrutado con `nikic/fast-route` y persistencia PDO sobre MySQL) y un frontend SPA en JavaScript modular (`public/js/`). El sistema centraliza la gestión de organizaciones, sedes, usuarios, roles/permisos RBAC, ciudadanos, familias, domicilios geolocalizados, barrios, gestiones sociales, punteros políticos, importación inteligente de padrón, agenda, encuestas públicas/territoriales, campañas políticas y análisis asistido por IA (Google Gemini API).

## Interfaz Local e Invariantes

Archivos de código y SQL ubicados directamente en la raíz del repositorio:

### Interfaz (Interface)
- `[database_seed.sql:INSERT INTO]` Script SQL de carga inicial sin sentencias `CREATE TABLE`; inserta/actualiza registros semilla en `organizaciones`, `sedes`, `usuarios`, `barrios`, `tipos_visita` y `estados_gestion`.
- `[dump_respuestas.php:top-level]` Script PHP CLI de diagnóstico sin símbolos públicos exportados; requiere `src/Core/Database.php` y utiliza `\Core\Database::getInstance()->getConnection()`.
- `[fix_escaping.js:top-level]` Script Node.js utilitario de parcheo basado en `fs` sin símbolos exportados.
- `[fix_punteros.js:top-level]` Script Node.js utilitario de parcheo basado en `fs` sin símbolos exportados.
- `[schema_objetivos.php:top-level]` Script PHP CLI de inspección sin símbolos públicos exportados; requiere `src/Core/Database.php` y utiliza `\Core\Database::getInstance()->getConnection()`.

### Invariantes (Invariants)
- `[database_seed.sql:ON DUPLICATE KEY UPDATE]` Todas las sentencias `INSERT INTO` son idempotentes ante claves duplicadas y actualizan columnas puntuales (`nombre`, `cuit`, `direccion`, `email`, `password_hash`, `localidad`).
- `[database_seed.sql:usuarios]` Los dos usuarios semilla (`id=1` con `rol_id=2` y `id=2` con `rol_id=4`) pertenecen a `organizacion_id=1`, `sede_id=1`, `estado='activo'` y comparten el mismo hash bcrypt.
- `[fix_escaping.js:file]` y `[fix_punteros.js:path]` Apuntan a una ruta fija de Windows (`d:/XAMPP/htdocs/crm_territorial/public/js/views/punteros.js`).
- `[fix_punteros.js:cutIndex]` El truncado de líneas solo se aplica cuando `cutIndex !== -1` ante la secuencia exacta de tres líneas (`'        }'`, `'    });'`, `'}'`).

### Efectos Secundarios (Side Effects)
- `[database_seed.sql:INSERT INTO]` Inserta o actualiza filas en `organizaciones` (1), `sedes` (1), `usuarios` (2), `barrios` (5), `tipos_visita` (4) y `estados_gestion` (3).
- `[dump_respuestas.php:$db->query/print_r]` Consulta `SELECT * FROM respuestas_detalle ORDER BY id DESC LIMIT 10` e imprime el resultado por `stdout`.
- `[schema_objetivos.php:$db->query/print_r]` Ejecuta `DESCRIBE campanas_objetivos` e imprime la estructura por `stdout`.
- `[fix_escaping.js:fs.writeFileSync]` y `[fix_punteros.js:fs.writeFileSync]` Sobrescriben `public/js/views/punteros.js` en disco y registran mensajes en consola.

## Subdirectorios y Límites del Sistema

- **public**: [./public/README.md](./public/README.md) — Punto de entrada HTTP público (`.htaccess`, front controller REST `index.php` con `FastRoute` y RBAC, shell SPA `index.html`) y aplicación frontend SPA (`./public/js/README.md`, `./public/js/components/README.md`, `./public/js/views/README.md`).
- **src**: [./src/README.md](./src/README.md) — Código fuente backend PHP (`App\`), dividido en módulos de dominio (`./src/Modules/README.md`) e infraestructura compartida (`./src/Shared/README.md`).
- **scratch**: [./scratch/README.md](./scratch/README.md) — Scripts utilitarios CLI en PHP y Node.js para mantenimiento local, inspección de tablas/usuarios, ejecución manual de migraciones (`06` y `07`) y edición masiva de vistas.
- **.doc**: [./.doc/README.md](./.doc/README.md) — Índice local de documentación arquitectónica y catálogo completo de contratos EGM en español.

## Invariantes Globales

- **Aislamiento multi-tenant estricto**: Todo acceso a datos por tenant se restringe mediante `TenantContext` (`organizacion_id`) y `BaseRepository::enforceTenantContext()`, salvo en flujos explícitamente autorizados para `SuperAdmin` (`rol_id === 1`) o endpoints públicos de encuestas (`obtenerPublico` / `responderPublico` con `estado = 'activa'`).
- **Autenticación, cambio forzado de contraseña y RBAC**: El front controller `public/index.php` aplica sesión PHP (`httponly`, `samesite=Lax`), bloquea con HTTP 403 (`force_password_change: true`) cuando `debe_cambiar_password` está activo y verifica `$actionPermissions` por `Controller::action` antes de despachar; el router SPA (`public/js/router.js`) refleja estas guardas en cliente.
- **Unicidad y preservación en padrón**: El DNI y `dni_normalizado` son únicos por organización (`PersonaRepository::existsDniInOrg`), y la sincronización de padrón respeta `PadronHelper::shouldPreserveDomicilio` para no sobrescribir domicilios editados manualmente u originados en el sistema cuando la sobrescritura está desactivada.
- **Cuotas y control de IA**: El consumo de análisis y chat con Google Gemini API verifica `organizaciones.ia_daily_limit` (`0` bloquea con HTTP 403) y aplica respaldo simulado local cuando se excede la cuota diaria o falla la API externa.
- **Integridad de roles y usuarios privilegiados**: Los roles globales (`organizacion_id IS NULL`) y los usuarios `SuperAdmin` (`rol_id = 1`) están protegidos contra edición o eliminación indebida; las contraseñas se almacenan con `PASSWORD_BCRYPT`.

## Efectos Secundarios Globales

- **Base de datos MySQL (`crm_territorial`)**: Conexión singleton PDO (`PDOConnection::getConnection`) con lectura y escritura transaccional sobre tablas de organizaciones, sedes, usuarios, roles/permisos, barrios, domicilios, personas, familias, gestiones, notas/archivos, punteros, agenda, encuestas, campañas, importaciones de padrón, uso diario de IA y auditoría (`auditoria` vía `AuditLogger::log`).
- **Sistema de archivos local**: Lectura de `.env` (`Config::load`), almacenamiento/descarga/eliminación de adjuntos en `storage/uploads/{tenantId}/gestiones/` y scripts utilitarios en raíz/`scratch` que modifican archivos de vistas en `public/js/views/`.
- **Integraciones HTTP externas**: Llamadas cURL backend a Google Gemini API y Nominatim OpenStreetMap; consumo frontend de tiles de OpenStreetMap (Leaflet), CDNs (`unpkg.com`) y generación de QR (`api.qrserver.com`).
- **Estado de navegador y sesión**: Sesión PHP (`$_SESSION`), `localStorage` (`crm_theme_preference`, `sidebar-collapsed`, `offline_respuestas`), manipulación del DOM y History API.

## Verificación del Sistema

- Ejecutar: `vendor/bin/phpunit`
