# Database (`App\Shared\Infrastructure\Database`)

## Resumen
Provee la conexión singleton PDO hacia MySQL (`PDOConnection`), el repositorio base abstracto con aislamiento multi-tenant automático por `organizacion_id` (`BaseRepository`) y los scripts de migración de esquema.

## Interfaz (Interface)
- `[PDOConnection.php:PDOConnection::getConnection(): PDO]` — Devuelve la instancia singleton `PDO` configurada con los parámetros `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASS` obtenidos mediante `Config::get()`.
- `[BaseRepository.php:BaseRepository::__construct()]` — Inicializa `$this->db` obteniendo la conexión desde `PDOConnection::getConnection()`.
- `[BaseRepository.php:BaseRepository::enforceTenantContext(): int]` — Valida que exista un `tenantId` en `TenantContext` (salvo para `SuperAdmin`) y devuelve el ID de organización activo (o `0` si `SuperAdmin` no tiene tenant asignado).
- `[BaseRepository.php:BaseRepository::findById(int $id): ?array]` — Consulta un registro por `id` en `$this->table`, filtrando automáticamente por `organizacion_id` cuando `$this->isTenantTable` es `true` y el usuario no es `SuperAdmin`.
- `[BaseRepository.php:BaseRepository::all(): array]` — Retorna todos los registros de `$this->table`, restringidos por `organizacion_id` cuando aplica aislamiento multi-tenant.
- `[BaseRepository.php:BaseRepository::deleteById(int $id): bool]` — Elimina un registro por `id` en `$this->table`, aplicando filtro `AND organizacion_id = ?` cuando corresponde.
- Subdirectorio `migrations`: [./migrations/README.md](./migrations/README.md) — Scripts SQL incrementales (`02_` a `09_`) de evolución del esquema relacional MySQL/InnoDB.

## Invariantes (Invariants)
- `[PDOConnection.php:PDOConnection::$pdo]` — Mantiene una única conexión `PDO` reutilizada por proceso (`if (self::$pdo !== null)`).
- `[PDOConnection.php:PDOConnection::getConnection]` — Fuerza `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION`, `PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC`, `PDO::ATTR_EMULATE_PREPARES => false` y `SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci`.
- `[PDOConnection.php:PDOConnection::getConnection]` — Ante fallos de conexión (`PDOException`), solo expone el mensaje original si `Config::isDebug()` es `true`; en caso contrario lanza una `PDOException` genérica con código `500`.
- `[BaseRepository.php:BaseRepository::enforceTenantContext]` — Lanza `Exception("Security violation: Tenant context is missing for this operation.")` si `TenantContext::getTenantId() === null` y `!TenantContext::isSuperAdmin()`.
- `[BaseRepository.php:BaseRepository::$isTenantTable / $table]` — Toda subclase concreta debe definir `$table`; por defecto `$isTenantTable = true`, asumiendo que la tabla posee columna `organizacion_id`. El nombre `$this->table` se interpola directamente en las sentencias SQL.

## Efectos Secundarios (Side Effects)
- `[PDOConnection.php:PDOConnection::getConnection]` — Abre una conexión de red TCP/IP contra el servidor MySQL, ejecuta `SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci` y almacena la instancia en `PDOConnection::$pdo`.
- `[BaseRepository.php:BaseRepository::findById / all / deleteById]` — Ejecuta consultas `SELECT` y mutaciones `DELETE` directamente contra la base de datos MySQL vía `PDO`.

## Verificación
- Ejecutar: `vendor/bin/phpunit`
