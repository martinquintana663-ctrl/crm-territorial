# EGM Drift Report — 2026-12-04

Auditoría de consistencia entre los 29 contratos EGM (`README.md`) generados en `crm_territorial` y el código fuente vivo del repositorio.

## README.md
No se detectó drift.

## public/README.md
No se detectó drift.

## public/js/README.md
No se detectó drift.

## public/js/components/README.md
No se detectó drift.

## public/js/views/README.md
- Invariante impreciso en `[inicio.js:render]`: se afirma que todas las demás vistas autenticadas interrumpen el render mostrando estado de carga cuando falta `user`, pero `public/js/views/gestion-detalle.js:render` no consulta `store.getState().user` ni detiene el render cuando `user` es nulo (solo valida el parámetro query `id`).
- Símbolo incompleto en `[campanas.js:renderSubView]`: `campanas.js:renderSubView` destruye `campanaMap` únicamente al cambiar de sub-vista (`list`, `dashboard`, `editor`); la destrucción de `campanaMap` al cambiar de pestaña ocurre en `public/js/views/campanas.js:loadTabContent`.
- Efecto secundario omitido en `[territorio.js:render]`: `public/js/views/territorio.js` también escribe `window.pendingDetailPersonaId` en el handler `onclick` del popup del mapa (consistente con cómo se documenta esa mutación global en `configuracion.js`, `gestiones.js` y `punteros.js`).

## scratch/README.md
No se detectó drift.

## src/README.md
No se detectó drift.

## src/Shared/README.md
No se detectó drift.

## src/Shared/Infrastructure/README.md
No se detectó drift.

## src/Shared/Infrastructure/Config/README.md
No se detectó drift.

## src/Shared/Infrastructure/Database/README.md
No se detectó drift.

## src/Shared/Infrastructure/Database/migrations/README.md
- La invariante de no idempotencia limita el alcance en `08_` únicamente a los `ALTER TABLE` (`Los scripts 02_, 03_, 04_, 05_ y los ALTER TABLE de 08_ y 09_ no son idempotentes`), omitiendo que `08_notas_pedido_y_detalle.sql:CREATE TABLE notas_gestion` tampoco incluye `IF NOT EXISTS` (a diferencia de `08_notas_pedido_y_detalle.sql:CREATE TABLE IF NOT EXISTS archivos`), por lo que dicha creación de tabla tampoco es idempotente.

## src/Shared/Infrastructure/Security/README.md
No se detectó drift.

## src/Modules/README.md
No se detectó drift.

## src/Modules/Agenda/README.md
No se detectó drift.

## src/Modules/Agenda/Infrastructure/README.md
No se detectó drift.

## src/Modules/Auth/README.md
No se detectó drift.

## src/Modules/Auth/Infrastructure/README.md
No se detectó drift.

## src/Modules/Campanas/README.md
No se detectó drift.

## src/Modules/Campanas/Infrastructure/README.md
No se detectó drift.

## src/Modules/Encuestas/README.md
No se detectó drift.

## src/Modules/Encuestas/Infrastructure/README.md
No se detectó drift.

## src/Modules/Social/README.md
No se detectó drift.

## src/Modules/Social/Application/README.md
No se detectó drift.

## src/Modules/Social/Infrastructure/README.md
- Invariante impreciso sobre `es_puntero` y `puntero_id`: el README afirma que al marcar `es_puntero = 1` se fuerza `puntero_id` a `null` y al degradar a `es_puntero = 0` se limpia `puntero_id = NULL` en la persona y en sus votantes asignados, citando los cuatro métodos. En el código real:
  - En `SocialController.php:actualizarRolPuntero` (línea 967), al promover con `es_puntero = 1` la consulta ejecuta `puntero_id = CASE WHEN ? = 1 THEN puntero_id ELSE NULL END`, por lo que conserva el `puntero_id` existente en lugar de forzarlo a `NULL` (forzar `null` solo ocurre en `SocialController.php:crearPersona` y `SocialController.php:actualizarPersona`).
  - En `SocialController.php:actualizarPersona` (líneas 258-311), degradar a `es_puntero = 0` no limpia `puntero_id = NULL` en los votantes asignados a esa persona ni en la propia persona si se envía `puntero_id` (dicha limpieza solo ocurre en `SocialController.php:actualizarRolPuntero`, líneas 967-974).

## src/Modules/Tenant/README.md
No se detectó drift.

## src/Modules/Tenant/Infrastructure/README.md
No se detectó drift.

## src/Modules/Territory/README.md
No se detectó drift.

## src/Modules/Territory/Infrastructure/README.md
No se detectó drift.
