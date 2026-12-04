# Social Infrastructure

## Resumen
Capa de infraestructura del módulo `Social` (`App\Modules\Social\Infrastructure`). Implementa controladores HTTP JSON y repositorios PDO con aislamiento multi-tenant para ciudadanos (`personas`), grupos familiares (`familias`, `familia_persona`), gestiones sociales (`gestiones`, `notas_gestion`, `archivos_gestion`, `tipos_gestion`), historial/interacciones (`notas_persona`, `visitas`, `entregas_beneficios`, `etiquetas`), importación por lotes del padrón electoral (`padrones_importaciones`, `escuelas_votacion`) y el asistente de IA (`ia_usage_diario`).

## Interfaz (Interface)
- `ChatIAController` (`[ChatIAController.php:ChatIAController]`):
  - `chatIA(): void` (`[ChatIAController.php:chatIA]`): procesa consultas del asistente de IA usando métricas de la organización, consulta la API de Google Gemini (`gemini-2.0-flash`) si hay clave y cuota disponible, o responde con un asesor local basado en reglas.
  - `getQuota(): void` (`[ChatIAController.php:getQuota]`): devuelve el consumo diario de consultas IA (`ia_enabled`, `used`, `limit`, `remaining`, `fecha`) del usuario autenticado (`GET /api/social/ia-quota`).
- `FamiliaRepository` (`[FamiliaRepository.php:FamiliaRepository]`, extiende `BaseRepository`, tabla `familias`):
  - `createFamily(string $nombreFamilia): int` (`[FamiliaRepository.php:createFamily]`)
  - `listAll(): array` (`[FamiliaRepository.php:listAll]`)
  - `findById(int $id): ?array` (`[FamiliaRepository.php:findById]`)
  - `findMembers(int $familiaId): array` (`[FamiliaRepository.php:findMembers]`)
  - `addMember(int $familiaId, int $personaId, string $parentesco): bool` (`[FamiliaRepository.php:addMember]`)
  - `removeMember(int $familiaId, int $personaId): bool` (`[FamiliaRepository.php:removeMember]`)
  - `findByPersona(int $personaId): ?array` (`[FamiliaRepository.php:findByPersona]`)
- `GestionRepository` (`[GestionRepository.php:GestionRepository]`, extiende `BaseRepository`, tabla `gestiones`):
  - `listarPorPersona(int $personaId): array` (`[GestionRepository.php:listarPorPersona]`)
  - `crear(int $personaId, int $tipoGestionId, string $descripcion, int $usuarioId): bool` (`[GestionRepository.php:crear]`)
  - `listarTodas(): array` (`[GestionRepository.php:listarTodas]`)
  - `actualizarEstado(int $id, int $estadoId): bool` (`[GestionRepository.php:actualizarEstado]`)
  - `obtenerDetalle(int $id): array` (`[GestionRepository.php:obtenerDetalle]`)
  - `crearNota(int $gestionId, int $usuarioId, string $nota): bool` (`[GestionRepository.php:crearNota]`)
  - `registrarArchivo(int $gestionId, int $usuarioId, string $nombreOriginal, string $ruta, int $tamanio, string $tipoMime): int` (`[GestionRepository.php:registrarArchivo]`)
  - `obtenerArchivo(int $archivoId): ?array` (`[GestionRepository.php:obtenerArchivo]`)
- `ImportarPadronController` (`[ImportarPadronController.php:ImportarPadronController]`):
  - `iniciarImportacion(): void` (`[ImportarPadronController.php:iniciarImportacion]`): registra un lote en `padrones_importaciones` con estado `'en_proceso'`.
  - `importarCSV(): void` (`[ImportarPadronController.php:importarCSV]`): procesa un archivo CSV (`$_FILES['archivo']`) de padrón por filas con creación/actualización de `personas`, `domicilios`, `barrios` y `escuelas_votacion`, aplicando reglas de `PadronHelper`.
  - `finalizarImportacion(): void` (`[ImportarPadronController.php:finalizarImportacion]`): cierra un lote (`'completado'` o `'error'`), marca bajas (`estado_padron = 'baja_padron'`) si `alcance === 'localidad'` y actualiza el estado `activa` de `escuelas_votacion`.
  - `listarHistorial(): void` (`[ImportarPadronController.php:listarHistorial]`): lista los últimos 20 lotes de `padrones_importaciones` de la organización.
- `PersonaRepository` (`[PersonaRepository.php:PersonaRepository]`, extiende `BaseRepository`, tabla `personas`):
  - `listSimple(): array` (`[PersonaRepository.php:listSimple]`)
  - `listAll(array $filters = []): array` (`[PersonaRepository.php:listAll]`)
  - `findByIdWithDomicilio(int $id): ?array` (`[PersonaRepository.php:findByIdWithDomicilio]`)
  - `existsDniInOrg(string $dni, int $orgId, ?int $excludeId = null): bool` (`[PersonaRepository.php:existsDniInOrg]`)
  - `create(array $data): int` (`[PersonaRepository.php:create]`)
  - `update(int $id, array $data): bool` (`[PersonaRepository.php:update]`)
  - `delete(int $id): bool` (`[PersonaRepository.php:delete]`)
  - `listPunteros(): array` (`[PersonaRepository.php:listPunteros]`)
- `SocialController` (`[SocialController.php:SocialController]`):
  - Ciudadanos: `listarPersonasSimple()`, `listarPersonas()`, `obtenerPersona(int $id)`, `crearPersona()`, `actualizarPersona(int $id)`, `eliminarPersona(int $id)` (`[SocialController.php:listarPersonasSimple]`, `[SocialController.php:crearPersona]`, `[SocialController.php:actualizarPersona]`, `[SocialController.php:eliminarPersona]`).
  - Familias: `crearFamilia()`, `asociarMiembroFamilia(int $id)`, `desasociarMiembroFamilia(int $id, int $personaId)` (`[SocialController.php:crearFamilia]`, `[SocialController.php:asociarMiembroFamilia]`, `[SocialController.php:desasociarMiembroFamilia]`).
  - Gestiones y archivos: `listarGestionesPersona(int $personaId)`, `crearGestionPersona(int $personaId)`, `listarTodasGestiones()`, `actualizarEstadoGestion(int $id)`, `obtenerGestionDetalle(int $id)`, `crearNotaGestion(int $id)`, `subirArchivoGestion(int $id)`, `descargarArchivo(int $id)` (`[SocialController.php:crearGestionPersona]`, `[SocialController.php:subirArchivoGestion]`, `[SocialController.php:descargarArchivo]`).
  - Tipos de gestión: `listarTiposGestion()`, `crearTipoGestion()`, `actualizarTipoGestion(int $id)`, `eliminarTipoGestion(int $id)` (`[SocialController.php:listarTiposGestion]`, `[SocialController.php:crearTipoGestion]`, `[SocialController.php:actualizarTipoGestion]`, `[SocialController.php:eliminarTipoGestion]`).
  - Punteros y territorio político: `listarPunteros()`, `listarVotantesPuntero(int $id)`, `actualizarRolPuntero(int $id)`, `actualizarPunteroAsignado(int $id)`, `listarCircuitos()`, `obtenerEstadisticasDashboard()`, `obtenerEstadisticasEscuelas()` (`[SocialController.php:actualizarRolPuntero]`, `[SocialController.php:actualizarPunteroAsignado]`, `[SocialController.php:obtenerEstadisticasDashboard]`).
  - Interacciones y etiquetas: `obtenerTimeline(int $id)`, `crearNotaPersona(int $id)`, `crearVisitaPersona(int $id)`, `listarEtiquetas()` (`[SocialController.php:obtenerTimeline]`, `[SocialController.php:crearNotaPersona]`, `[SocialController.php:crearVisitaPersona]`).

## Invariantes (Invariants)
- Todos los endpoints de `ChatIAController`, `ImportarPadronController` y `SocialController` requieren usuario autenticado mediante `enforceAuth()` (`TenantContext::getCurrentUser()`); ante ausencia de sesión devuelven HTTP 401 y finalizan con `exit` (`[ChatIAController.php:enforceAuth]`, `[ImportarPadronController.php:enforceAuth]`, `[SocialController.php:enforceAuth]`).
- Todos los repositorios (`FamiliaRepository`, `GestionRepository`, `PersonaRepository`) aplican `enforceTenantContext()` y filtran consultas y escrituras por `organizacion_id` (`[FamiliaRepository.php:findById]`, `[GestionRepository.php:listarTodas]`, `[PersonaRepository.php:listAll]`).
- Una persona solo puede pertenecer a un único grupo familiar a la vez; `FamiliaRepository::addMember` valida pertenencia al tenant de familia y persona, no duplicidad y exclusividad en `familia_persona` (`[FamiliaRepository.php:addMember]`).
- Toda gestión creada vía `GestionRepository::crear` valida que la persona pertenezca al tenant y que `tipo_gestion_id` exista, e inicializa `estado_id = 1` (`Pendiente`) (`[GestionRepository.php:crear]`).
- El DNI (y su forma normalizada `dni_normalizado` vía `PadronHelper::normalizeDni`) debe ser único dentro de cada organización (`[PersonaRepository.php:existsDniInOrg]`, `[PersonaRepository.php:create]`, `[SocialController.php:crearPersona]`, `[SocialController.php:actualizarPersona]`).
- El campo `sexo` de una persona solo acepta `'M'`, `'F'` o `'X'` (`[SocialController.php:crearPersona]`, `[SocialController.php:actualizarPersona]`, `[ImportarPadronController.php:importarCSV]`).
- En `SocialController::crearPersona` y `SocialController::actualizarPersona`, si `es_puntero = 1` el propio `puntero_id` se fuerza a `null`; una persona no puede asignarse a sí misma como `puntero_id` (`[SocialController.php:crearPersona]`, `[SocialController.php:actualizarPersona]`, `[SocialController.php:actualizarPunteroAsignado]`). En `SocialController::actualizarRolPuntero`, promover a `es_puntero = 1` conserva el `puntero_id` existente (`CASE WHEN ? = 1 THEN puntero_id ELSE NULL END`), mientras que degradar a `es_puntero = 0` limpia `puntero_id = NULL` tanto en la persona como en todos sus votantes asignados (`[SocialController.php:actualizarRolPuntero]`).
- Los `tipos_gestion` globales (`organizacion_id IS NULL`) o de otras organizaciones no pueden editarse ni eliminarse; tampoco pueden eliminarse tipos con gestiones asociadas (`[SocialController.php:actualizarTipoGestion]`, `[SocialController.php:eliminarTipoGestion]`).
- En `ChatIAController::chatIA`, si `organizaciones.ia_daily_limit === 0` se rechaza con HTTP 403 (`ia_disabled: true`); si se alcanza el límite diario en `ia_usage_diario`, no se invoca Gemini y se usa la respuesta simulada (`[ChatIAController.php:chatIA]`, `[ChatIAController.php:checkAndIncrementUsage]`).
- En `ImportarPadronController::importarCSV`, los domicilios existentes protegidos según `PadronHelper::shouldPreserveDomicilio` no se sobrescriben; la detección de bajas en `finalizarImportacion` solo se ejecuta cuando `$estadoFinal === 'completado'` y `$batch['alcance'] === 'localidad'` sobre personas con `origen = 'padron'` y `estado_padron = 'activo'` (`[ImportarPadronController.php:importarCSV]`, `[ImportarPadronController.php:finalizarImportacion]`).

## Efectos Secundarios (Side Effects)
- Mutaciones en base de datos sobre `personas`, `domicilios`, `barrios`, `familias`, `familia_persona`, `gestiones`, `notas_gestion`, `archivos_gestion`, `tipos_gestion`, `notas_persona`, `visitas`, `padrones_importaciones`, `escuelas_votacion` e `ia_usage_diario` (incluyendo transacciones PDO en `SocialController` e `ImportarPadronController`) (`[SocialController.php:crearPersona]`, `[SocialController.php:eliminarPersona]`, `[ImportarPadronController.php:importarCSV]`, `[ChatIAController.php:checkAndIncrementUsage]`).
- Llamadas HTTP salientes vía cURL hacia Google Gemini API (`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent`) en `ChatIAController::chatIA` y hacia Nominatim OpenStreetMap (`https://nominatim.openstreetmap.org/search`, con `usleep(300000)` entre consultas no cacheadas) en `ImportarPadronController::geocodeAddress` (`[ChatIAController.php:chatIA]`, `[ImportarPadronController.php:geocodeAddress]`, `[ImportarPadronController.php:resolveCoordinates]`).
- Escritura en logs de error PHP mediante `error_log` ante fallos de la API de Gemini (`[ChatIAController.php:chatIA]`).
- Lectura, creación de directorios, escritura y borrado de archivos en disco bajo `storage/uploads/{tenantId}/gestiones/` en `SocialController::subirArchivoGestion` y lectura directa con `readfile` en `SocialController::descargarArchivo`, además de lectura de archivos temporales subidos (`$_FILES['archivo']['tmp_name']`) en `ImportarPadronController::importarCSV` (`[SocialController.php:subirArchivoGestion]`, `[SocialController.php:descargarArchivo]`, `[ImportarPadronController.php:importarCSV]`).
- Registro de eventos de auditoría mediante `AuditLogger::log` en altas, modificaciones y eliminaciones (`[SocialController.php:crearPersona]`, `[ImportarPadronController.php:finalizarImportacion]`).
- Emisión de cabeceras HTTP y salida JSON o binaria directa a stdout (`header`, `http_response_code`, `echo`, `readfile`) (`[ChatIAController.php:sendJson]`, `[ImportarPadronController.php:sendJson]`, `[SocialController.php:sendJson]`, `[SocialController.php:descargarArchivo]`).

## Verificación
- Ejecutar: `vendor/bin/phpunit`
