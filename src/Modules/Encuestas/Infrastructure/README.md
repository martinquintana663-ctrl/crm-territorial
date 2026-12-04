# Encuestas Infrastructure

## Resumen
Capa de infraestructura del módulo `Encuestas` encargada de la administración de encuestas, captura de respuestas públicas y territoriales, importación de encuestas externas, cálculo de resultados estadísticos/demográficos y análisis electoral asistido por IA.

## Interfaz (Interface)
- `EncuestaController::__construct()` — Inicializa `EncuestaRepository` (`[EncuestaController.php:__construct]`).
- `EncuestaController::listar(): void` — Lista todas las encuestas del tenant activo (`[EncuestaController.php:listar]`).
- `EncuestaController::crear(): void` — Crea una encuesta con preguntas y opciones (`[EncuestaController.php:crear]`).
- `EncuestaController::obtener(int $id): void` — Obtiene el detalle de una encuesta del tenant activo (`[EncuestaController.php:obtener]`).
- `EncuestaController::actualizar(int $id): void` — Actualiza una encuesta y reemplaza sus preguntas y opciones (`[EncuestaController.php:actualizar]`).
- `EncuestaController::eliminar(int $id): void` — Elimina una encuesta del tenant activo (`[EncuestaController.php:eliminar]`).
- `EncuestaController::obtenerPublico(int $id): void` — Retorna el esquema público de una encuesta activa sin requerir autenticación (`[EncuestaController.php:obtenerPublico]`).
- `EncuestaController::responderPublico(int $id): void` — Registra una respuesta pública o de relevamiento en territorio (`[EncuestaController.php:responderPublico]`).
- `EncuestaController::resultados(int $id): void` — Retorna resultados agregados y demografía de una encuesta (`[EncuestaController.php:resultados]`).
- `EncuestaController::listarImportadas(): void` — Lista registros de encuestas importadas externamente (`[EncuestaController.php:listarImportadas]`).
- `EncuestaController::importar(): void` — Importa filas tabulares (`$_POST['datos']`) creando encuesta, preguntas, opciones, respuestas y metadatos de importación (`[EncuestaController.php:importar]`).
- `EncuestaController::analizar(int $id): void` — Genera un análisis JSON mediante API de Gemini o respaldo local (`[EncuestaController.php:analizar]`).
- `EncuestaRepository` (extiende `BaseRepository`, `$table = 'encuestas'`, `$isTenantTable = true`) — Repositorio PDO con métodos `listarTodas()`, `crear(array $data)`, `obtenerDetalle(int $id)`, `obtenerPublico(int $id)`, `eliminar(int $id)`, `actualizar(int $id, array $data)`, `registrarRespuesta(int $encuestaId, array $pData, array $respuestas, ?int $encuestadorId = null, bool $offline = false)`, `obtenerResultados(int $encuestaId)`, `listarImportadas()` y `crearImportada(string $nombreArchivo, int $cantRespuestas, ?int $encuestaId = null)` (`[EncuestaRepository.php:EncuestaRepository]`).

## Invariantes (Invariants)
- Los endpoints administrativos (`listar`, `crear`, `obtener`, `actualizar`, `eliminar`, `resultados`, `listarImportadas`, `importar`, `analizar`) exigen autenticación vía `enforceAuth()`, respondiendo HTTP `401` y ejecutando `exit` ante ausencia de usuario (`[EncuestaController.php:enforceAuth]`).
- `obtenerPublico` solo devuelve encuestas con `estado = 'activa'` y omite la validación de contexto de tenant (`[EncuestaRepository.php:obtenerPublico]`).
- `crear` y `actualizar` exigen `titulo` no vacío (HTTP `400`); `responderPublico` exige `respuestas` no vacío (HTTP `400`); `importar` exige `$_POST['datos']` no vacío (HTTP `400`) (`[EncuestaController.php:crear]`, `[EncuestaController.php:actualizar]`, `[EncuestaController.php:responderPublico]`, `[EncuestaController.php:importar]`).
- `EncuestaRepository::crear`, `actualizar` y `registrarRespuesta`, así como `EncuestaController::importar`, ejecutan transacciones PDO (`beginTransaction`, `commit`, `rollBack`); `actualizar` elimina y recrea `preguntas_encuesta` y `opciones_pregunta` (`[EncuestaRepository.php:crear]`, `[EncuestaRepository.php:actualizar]`, `[EncuestaRepository.php:registrarRespuesta]`, `[EncuestaController.php:importar]`).
- En `EncuestaRepository::registrarRespuesta`, cuando `limitar_respuestas === 1`, se rechaza con excepción la duplicación de `dni` o `telefono` para el mismo `encuesta_id`; cuando `anonima === 0`, se intenta asociar automáticamente `persona_id` buscando en `personas` por `dni` o `telefono` dentro de la misma `organizacion_id` (`[EncuestaRepository.php:registrarRespuesta]`).
- En `EncuestaController::analizar`, si `ia_daily_limit === 0` en `organizaciones`, se responde HTTP `403`; si `total_respuestas === 0`, se devuelve un análisis predefinido sin invocar la API externa (`[EncuestaController.php:analizar]`).
- Los métodos administrativos de `EncuestaRepository` (`listarTodas`, `crear`, `obtenerDetalle`, `eliminar`, `actualizar`, `obtenerResultados`, `listarImportadas`, `crearImportada`) aplican aislamiento multi-tenant mediante `$this->enforceTenantContext()` (`[EncuestaRepository.php:EncuestaRepository]`).

## Efectos Secundarios (Side Effects)
- Emisión de respuestas HTTP JSON con cabecera `Content-Type: application/json; charset=utf-8` (`[EncuestaController.php:sendJson]`) y terminación con `exit` en `enforceAuth` (`[EncuestaController.php:enforceAuth]`).
- Registro de auditoría mediante `AuditLogger::log` para acciones `'alta'`, `'modificacion'` y `'eliminacion'` (`[EncuestaController.php:crear]`, `[EncuestaController.php:actualizar]`, `[EncuestaController.php:eliminar]`, `[EncuestaController.php:importar]`).
- Petición HTTP saliente por `cURL` (timeout `12` segundos) a `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent` usando `gemini_api_key` de `organizaciones` o `Config::get('GEMINI_API_KEY')`, con respaldo simulado si falla o no hay clave (`[EncuestaController.php:analizar]`).
- Lecturas y escrituras SQL en las tablas `encuestas`, `preguntas_encuesta`, `opciones_pregunta`, `respuestas_encuesta`, `respuestas_detalle`, `encuestas_importadas`, `organizaciones`, `usuarios`, `personas`, `domicilios` y `barrios` (`[EncuestaRepository.php:EncuestaRepository]`, `[EncuestaController.php:importar]`, `[EncuestaController.php:analizar]`).

## Verificación
- Ejecutar: `vendor/bin/phpunit`
