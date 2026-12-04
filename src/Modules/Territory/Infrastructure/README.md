# Territory Infrastructure

## Resumen
Capa de infraestructura del módulo `Territory` (`App\Modules\Territory\Infrastructure`). Gestiona el catálogo global de barrios (`barrios`), los domicilios asociados a personas (`domicilios`) con validación de pertenencia al tenant y los endpoints de datos territoriales/geolocalizados para mapas (`personas`, `escuelas_votacion`, `tipos_visita`).

## Interfaz (Interface)
- `BarrioRepository` (`[BarrioRepository.php:BarrioRepository]`, extiende `BaseRepository`, tabla `barrios`, `$isTenantTable = false`):
  - `searchByName(string $query): array` (`[BarrioRepository.php:searchByName]`): busca hasta 10 barrios cuyo nombre coincida con `LIKE %$query%`.
  - `findByNameAndLocalidad(string $nombre, string $localidad): ?array` (`[BarrioRepository.php:findByNameAndLocalidad]`): búsqueda exacta insensible a mayúsculas por nombre y localidad.
  - `create(string $nombre, string $localidad): int` (`[BarrioRepository.php:create]`): inserta un nuevo barrio global y retorna su ID.
- `DomicilioRepository` (`[DomicilioRepository.php:DomicilioRepository]`, extiende `BaseRepository`, tabla `domicilios`, `$isTenantTable = false`):
  - `create(array $data): int` (`[DomicilioRepository.php:create]`): inserta un domicilio asociado a `persona_id` validando que la persona exista y pertenezca al tenant activo (salvo SuperAdmin).
  - `listAllWithBarrio(): array` (`[DomicilioRepository.php:listAllWithBarrio]`): lista domicilios con datos de `barrios`, filtrados por `personas.organizacion_id` para usuarios no SuperAdmin.
- `TerritoryController` (`[TerritoryController.php:TerritoryController]`):
  - `buscarBarrios(): void` (`[TerritoryController.php:buscarBarrios]`)
  - `crearBarrio(): void` (`[TerritoryController.php:crearBarrio]`)
  - `listarDomicilios(): void` (`[TerritoryController.php:listarDomicilios]`)
  - `crearDomicilio(): void` (`[TerritoryController.php:crearDomicilio]`)
  - `obtenerGeolocalizados(): void` (`[TerritoryController.php:obtenerGeolocalizados]`)
  - `obtenerEscuelas(): void` (`[TerritoryController.php:obtenerEscuelas]`)
  - `listarTiposVisita(): void` (`[TerritoryController.php:listarTiposVisita]`)
  - `listarTodosBarrios(): void` (`[TerritoryController.php:listarTodosBarrios]`)

## Invariantes (Invariants)
- Todos los endpoints de `TerritoryController` exigen usuario autenticado mediante `enforceAuth()`; ante falta de sesión devuelven HTTP 401 y terminan con `exit` (`[TerritoryController.php:enforceAuth]`).
- Aunque `domicilios` no posee columna `organizacion_id` directa (`$isTenantTable = false`), el aislamiento multi-tenant se aplica a través de `personas.organizacion_id` tanto en `DomicilioRepository::create` como en `DomicilioRepository::listAllWithBarrio` (con excepción para `TenantContext::isSuperAdmin()`) (`[DomicilioRepository.php:create]`, `[DomicilioRepository.php:listAllWithBarrio]`).
- Un barrio requiere `nombre` (entre 2 y 100 caracteres) y `localidad` obligatorios, y no puede duplicar un par `(nombre, localidad)` existente (comparación insensible a mayúsculas) (`[TerritoryController.php:crearBarrio]`, `[BarrioRepository.php:findByNameAndLocalidad]`).
- `TerritoryController::crearDomicilio` exige `persona_id > 0`, `calle` y `localidad` no vacíos, y un `barrio_id` existente en `barrios` (`[TerritoryController.php:crearDomicilio]`).
- `TerritoryController::obtenerGeolocalizados` solo devuelve ciudadanos del tenant activo con `estado_padron <> 'baja_padron'` y coordenadas `latitud` y `longitud` no nulas; `obtenerEscuelas` solo devuelve registros de `escuelas_votacion` del tenant con `activa = 1` y coordenadas no nulas (`[TerritoryController.php:obtenerGeolocalizados]`, `[TerritoryController.php:obtenerEscuelas]`).

## Efectos Secundarios (Side Effects)
- Inserciones en base de datos en las tablas `barrios` y `domicilios` (`[BarrioRepository.php:create]`, `[DomicilioRepository.php:create]`).
- Registro de auditoría mediante `AuditLogger::log` al crear barrios y domicilios (`[TerritoryController.php:crearBarrio]`, `[TerritoryController.php:crearDomicilio]`).
- Emisión de cabeceras HTTP y respuestas JSON en stdout (`header`, `http_response_code`, `echo`) (`[TerritoryController.php:sendJson]`).

## Verificación
- Ejecutar: `vendor/bin/phpunit`
