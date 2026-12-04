# Config (`App\Shared\Infrastructure\Config`)

## Resumen
Provee la carga perezosa y el acceso centralizado a variables de entorno definidas en un archivo `.env` para la infraestructura compartida de la aplicación.

## Interfaz (Interface)
- `[Config.php:Config::load(string $path): void]` — Carga pares `CLAVE=VALOR` desde el archivo indicado en `$path`, ignorando líneas vacías y comentarios iniciados con `#`.
- `[Config.php:Config::get(string $key, mixed $default = null): mixed]` — Obtiene el valor de configuración para `$key` (priorizando la caché interna `self::$env`, luego `$_ENV`, y por último `$default`). Si aún no se cargó la configuración, invoca automáticamente `self::load(__DIR__ . '/../../../../.env')`.
- `[Config.php:Config::isDebug(): bool]` — Devuelve `true` únicamente cuando `self::get('APP_DEBUG') === 'true'`.

## Invariantes (Invariants)
- `[Config.php:Config::$env]` — La carga es idempotente y de una sola ejecución por proceso: si `self::$env !== null`, llamadas posteriores a `Config::load()` retornan inmediatamente sin releer el archivo.
- `[Config.php:Config::load]` — Si el archivo en `$path` no existe, `self::$env` se inicializa como arreglo vacío `[]` sin lanzar excepciones.
- `[Config.php:Config::load]` — Cada línea no comentada se divide con `explode('=', $line, 2)` y solo se procesan líneas que contengan exactamente 2 partes tras la división, aplicando `trim()` a clave y valor.
- `[Config.php:Config::get]` — La ruta por defecto de carga automática resuelve a cuatro niveles por encima de `__DIR__` (`__DIR__ . '/../../../../.env'`).

## Efectos Secundarios (Side Effects)
- `[Config.php:Config::load]` — Realiza lectura de disco mediante `file_exists()` y `file()` sobre `$path`.
- `[Config.php:Config::load]` — Muta el estado estático interno `Config::$env` y escribe cada clave cargada en la superglobal `$_ENV[$key]`.

## Verificación
- Ejecutar: `vendor/bin/phpunit`
