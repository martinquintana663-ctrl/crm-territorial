# Agenda Infrastructure

## Resumen
Capa de infraestructura del módulo `Agenda` encargada de exponer los endpoints HTTP para la gestión de eventos de agenda y de persistirlos en base de datos bajo aislamiento multi-tenant.

## Interfaz (Interface)
- `AgendaController::__construct()` — Inicializa la instancia de `EventRepository` (`[AgendaController.php:__construct]`).
- `AgendaController::listarEventos(): void` — Maneja `GET /api/agenda/eventos` recibiendo opcionalmente `start` y `end` vía `$_GET` (`[AgendaController.php:listarEventos]`).
- `AgendaController::crearEvento(): void` — Maneja `POST /api/agenda/eventos` recibiendo datos vía `$_POST` (`[AgendaController.php:crearEvento]`).
- `AgendaController::actualizarEvento(int $id): void` — Maneja `POST /api/agenda/eventos/{id}` (o `PUT`) recibiendo datos vía `$_POST` (`[AgendaController.php:actualizarEvento]`).
- `AgendaController::eliminarEvento(int $id): void` — Maneja `DELETE /api/agenda/eventos/{id}` (`[AgendaController.php:eliminarEvento]`).
- `EventRepository` (extiende `BaseRepository`, `$table = 'agenda_eventos'`) — Repositorio PDO para operaciones sobre eventos de agenda (`[EventRepository.php:EventRepository]`).
- `EventRepository::listByTenant(string $start, string $end, array $currentUser): array` — Lista eventos en rango de fechas para el tenant activo y rol del usuario (`[EventRepository.php:listByTenant]`).
- `EventRepository::create(array $data): bool` — Inserta un evento asociado al tenant activo (`[EventRepository.php:create]`).
- `EventRepository::update(int $id, array $data): bool` — Actualiza un evento perteneciente al tenant activo (`[EventRepository.php:update]`).

## Invariantes (Invariants)
- Todas las acciones públicas de `AgendaController` requieren usuario autenticado mediante `TenantContext::getCurrentUser()`; si no existe, responden HTTP `401` y detienen la ejecución (`[AgendaController.php:enforceAuth]`).
- `crearEvento` y `actualizarEvento` requieren `titulo` y `fecha_hora` no vacíos en `$_POST`; en caso contrario responden HTTP `400` (`[AgendaController.php:crearEvento]`, `[AgendaController.php:actualizarEvento]`).
- `actualizarEvento` y `eliminarEvento` verifican previamente la existencia y pertenencia del registro con `EventRepository::findById($id)`, respondiendo HTTP `404` si no se encuentra (`[AgendaController.php:actualizarEvento]`, `[AgendaController.php:eliminarEvento]`).
- `EventRepository::listByTenant`, `create` y `update` aplican aislamiento por organización mediante `$this->enforceTenantContext()` sobre la columna `organizacion_id` (`[EventRepository.php:listByTenant]`, `[EventRepository.php:create]`, `[EventRepository.php:update]`).
- En `EventRepository::listByTenant`, los usuarios cuyo `rol_id` no es `1` ni `2` quedan restringidos a los eventos donde `e.usuario_id` coincide con su `id` (`[EventRepository.php:listByTenant]`).
- En `EventRepository::create` y `update`, el campo `tipo` adopta el valor por defecto `'reunion'` cuando no se especifica (`[EventRepository.php:create]`, `[EventRepository.php:update]`).

## Efectos Secundarios (Side Effects)
- Emisión de respuestas HTTP JSON con cabecera `Content-Type: application/json; charset=utf-8` y código de estado HTTP (`[AgendaController.php:sendJson]`).
- Terminación inmediata del script mediante `exit` ante solicitudes no autenticadas (`[AgendaController.php:enforceAuth]`).
- Registro de eventos de auditoría vía `AuditLogger::log` para las acciones `'alta'`, `'modificacion'` y `'eliminacion'` (`[AgendaController.php:crearEvento]`, `[AgendaController.php:actualizarEvento]`, `[AgendaController.php:eliminarEvento]`).
- Consultas SQL de lectura sobre las tablas `agenda_eventos`, `gestiones`, `personas` y `usuarios` (`[EventRepository.php:listByTenant]`).
- Mutaciones SQL (`INSERT`, `UPDATE` y `DELETE` vía `BaseRepository::deleteById`) sobre la tabla `agenda_eventos` (`[EventRepository.php:create]`, `[EventRepository.php:update]`, `[AgendaController.php:eliminarEvento]`).

## Verificación
- Ejecutar: `vendor/bin/phpunit`
