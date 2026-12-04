# Campanas Infrastructure

## Resumen
Capa de infraestructura del módulo `Campanas` que expone la API HTTP y la persistencia PDO para la gestión integral de campañas políticas, objetivos, segmentos, equipos, actividades territoriales, contactos, métricas de dashboard, comparativas históricas y análisis estratégico asistido por IA.

## Interfaz (Interface)
- `CampanaController::__construct()` — Inicializa `CampanaRepository` (`[CampanaController.php:__construct]`).
- `CampanaController::listar(): void` — Lista las campañas del tenant activo (`[CampanaController.php:listar]`).
- `CampanaController::crear(): void` — Crea una nueva campaña asignando el usuario autenticado como `usuario_id` (`[CampanaController.php:crear]`).
- `CampanaController::obtener(int $id): void` — Obtiene el detalle de una campaña por `id` (`[CampanaController.php:obtener]`).
- `CampanaController::actualizar(int $id): void` — Actualiza una campaña existente (`[CampanaController.php:actualizar]`).
- `CampanaController::eliminar(int $id): void` — Elimina una campaña existente (`[CampanaController.php:eliminar]`).
- `CampanaController::registrarActividad(int $id): void` — Registra una actividad territorial asociada a la campaña (`[CampanaController.php:registrarActividad]`).
- `CampanaController::registrarContacto(int $id): void` — Registra un resultado de contacto con una persona en la campaña (`[CampanaController.php:registrarContacto]`).
- `CampanaController::agregarObjetivo(int $id): void` — Agrega un objetivo a una campaña (`[CampanaController.php:agregarObjetivo]`).
- `CampanaController::actualizarObjetivo(int $id, int $objId): void` — Actualiza un objetivo de una campaña (`[CampanaController.php:actualizarObjetivo]`).
- `CampanaController::eliminarObjetivo(int $id, int $objId): void` — Elimina un objetivo de una campaña (`[CampanaController.php:eliminarObjetivo]`).
- `CampanaController::dashboard(int $id): void` — Retorna métricas agregadas de la campaña (`[CampanaController.php:dashboard]`).
- `CampanaController::comparar(int $id): void` — Retorna métricas comparativas contra `$_GET['prev_id']` o la última campaña finalizada (`[CampanaController.php:comparar]`).
- `CampanaController::analizar(int $id): void` — Genera análisis estratégico en JSON mediante API de Gemini o respaldo local (`[CampanaController.php:analizar]`).
- `CampanaRepository` (extiende `BaseRepository`, `$table = 'campanas'`, `$isTenantTable = true`) — Repositorio PDO con métodos `listarTodas()`, `crear(array $data)`, `actualizar(int $id, array $data)`, `obtenerDetalle(int $id)`, `registrarActividad(int $campanaId, array $data)`, `registrarContacto(int $campanaId, array $data)`, `obtenerMétricasDashboard(int $campanaId)`, `obtenerComparativa(int $campanaId, ?int $campanaAnteriorId = null)`, `agregarObjetivo(int $campanaId, array $data)`, `actualizarObjetivo(int $campanaId, int $objId, array $data)`, `eliminarObjetivo(int $campanaId, int $objId)` y `eliminar(int $id)` (`[CampanaRepository.php:CampanaRepository]`).

## Invariantes (Invariants)
- Todas las acciones públicas de `CampanaController` exigen usuario autenticado vía `TenantContext::getCurrentUser()`; ante falta de sesión responden HTTP `401` y ejecutan `exit` (`[CampanaController.php:enforceAuth]`).
- Los endpoints de mutación aceptan `$_POST` o cuerpo JSON crudo (`php://input`) y validan campos obligatorios respondiendo HTTP `400`: `nombre` en `crear` y `actualizar`; `tipo` y `fecha` en `registrarActividad`; `persona_id`, `medio` y `resultado` en `registrarContacto`; `nombre` y `tipo` en `agregarObjetivo` y `actualizarObjetivo` (`[CampanaController.php:crear]`, `[CampanaController.php:actualizar]`, `[CampanaController.php:registrarActividad]`, `[CampanaController.php:registrarContacto]`, `[CampanaController.php:agregarObjetivo]`, `[CampanaController.php:actualizarObjetivo]`).
- `CampanaController::analizar` requiere que `ia_daily_limit` de la organización en la tabla `organizaciones` sea distinto de `0`; si es `0` responde HTTP `403` (`[CampanaController.php:analizar]`).
- `CampanaRepository::crear` y `actualizar` envuelven las mutaciones en transacciones PDO (`beginTransaction`, `commit`, `rollBack`) sobre `campanas`, `campanas_objetivos`, `campanas_segmentos` y `campanas_equipos`; en `actualizar` los registros hijos se reemplazan eliminando los existentes e insertando los nuevos (`[CampanaRepository.php:crear]`, `[CampanaRepository.php:actualizar]`).
- Las operaciones multi-tenant de `CampanaRepository` (`listarTodas`, `crear`, `actualizar`, `obtenerDetalle`, `obtenerMétricasDashboard`, `obtenerComparativa`, `agregarObjetivo`, `actualizarObjetivo`, `eliminarObjetivo`, `eliminar`) invocan `$this->enforceTenantContext()` (`[CampanaRepository.php:listarTodas]`, `[CampanaRepository.php:crear]`, `[CampanaRepository.php:actualizar]`, `[CampanaRepository.php:obtenerDetalle]`, `[CampanaRepository.php:obtenerMétricasDashboard]`, `[CampanaRepository.php:obtenerComparativa]`, `[CampanaRepository.php:agregarObjetivo]`, `[CampanaRepository.php:actualizarObjetivo]`, `[CampanaRepository.php:eliminarObjetivo]`, `[CampanaRepository.php:eliminar]`).
- En `CampanaRepository::obtenerComparativa`, cuando `$campanaAnteriorId` es `null`, se selecciona la campaña más reciente de la misma `organizacion_id` con `estado = 'finalizada'` y distinto `id` (`[CampanaRepository.php:obtenerComparativa]`).

## Efectos Secundarios (Side Effects)
- Emisión de respuestas HTTP JSON con cabecera `Content-Type: application/json; charset=utf-8` (`[CampanaController.php:sendJson]`) y terminación mediante `exit` ante ausencia de autenticación (`[CampanaController.php:enforceAuth]`).
- Registro de auditoría vía `AuditLogger::log` para acciones `'alta'`, `'modificacion'` y `'eliminacion'` (`[CampanaController.php:crear]`, `[CampanaController.php:actualizar]`, `[CampanaController.php:eliminar]`, `[CampanaController.php:registrarActividad]`, `[CampanaController.php:registrarContacto]`, `[CampanaController.php:agregarObjetivo]`, `[CampanaController.php:actualizarObjetivo]`, `[CampanaController.php:eliminarObjetivo]`).
- Petición HTTP saliente por `cURL` (timeout `12` segundos) a `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent` utilizando `gemini_api_key` de `organizaciones` o `Config::get('GEMINI_API_KEY')`, con retorno de análisis simulado como respaldo si falla o no hay clave (`[CampanaController.php:analizar]`).
- Lecturas y escrituras SQL sobre las tablas `campanas`, `campanas_objetivos`, `campanas_segmentos`, `campanas_equipos`, `campanas_actividades`, `campanas_contactos`, `organizaciones`, `usuarios`, `personas`, `domicilios` y `barrios` (`[CampanaRepository.php:CampanaRepository]`, `[CampanaController.php:analizar]`).

## Verificación
- Ejecutar: `vendor/bin/phpunit`
