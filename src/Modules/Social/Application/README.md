# Social Application

## Resumen
Capa de aplicación del módulo `Social` (`App\Modules\Social\Application`). Provee utilidades puras de dominio para la sincronización del padrón electoral, normalización de documentos y reglas de protección/detección de cambios en domicilios.

## Interfaz (Interface)
- `PadronHelper` (`[PadronHelper.php:PadronHelper]`):
  - `PadronHelper::normalizeDni(?string $rawDni): string` (`[PadronHelper.php:normalizeDni]`): elimina caracteres no numéricos y ceros a la izquierda; devuelve `'0'` si la entrada contiene únicamente ceros y `''` si es nula o carece de dígitos.
  - `PadronHelper::shouldPreserveDomicilio(?array $existingDomicilio, bool $sobreescribirDomicilios): bool` (`[PadronHelper.php:shouldPreserveDomicilio]`): determina si un domicilio existente debe protegerse ante una sobrescritura del padrón.
  - `PadronHelper::hasDomicilioAddressChanged(array $existingDomicilio, string $calle, ?string $numero, int $barrioId, string $localidad): bool` (`[PadronHelper.php:hasDomicilioAddressChanged]`): compara atributos de dirección (`calle`, `numero`, `barrio_id`, `localidad`) de forma insensible a mayúsculas y espacios en los extremos.
  - `PadronHelper::hasManualDomicilioChanged(?array $existingDomicilio, bool $hasDomicilioInput, string $calle, ?string $numero, int $barrioId, string $localidad, ?float $latitud, ?float $longitud): bool` (`[PadronHelper.php:hasManualDomicilioChanged]`): evalúa si una edición manual de domicilio difiere del registro almacenado en dirección o coordenadas redondeadas a 6 decimales.

## Invariantes (Invariants)
- `normalizeDni` preserva `'0'` cuando todos los dígitos presentes son ceros y devuelve `''` cuando no hay dígitos o el argumento es `null` (`[PadronHelper.php:normalizeDni]`).
- Un domicilio existente se protege de la sobrescritura del padrón cuando `$sobreescribirDomicilios` es `false` y el registro tiene `editado_manual === 1` o `origen === 'sistema'` (valor por defecto si `origen` no está definido) (`[PadronHelper.php:shouldPreserveDomicilio]`).
- La comparación de coordenadas en `hasManualDomicilioChanged` utiliza redondeo a 6 decimales (`round(..., 6)`) para latitud y longitud (`[PadronHelper.php:hasManualDomicilioChanged]`).

## Efectos Secundarios (Side Effects)
- Ninguno.

## Verificación
- Ejecutar: `vendor/bin/phpunit`
