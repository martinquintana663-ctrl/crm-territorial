# Security (`App\Shared\Infrastructure\Security`)

## Resumen
Centraliza el contexto de seguridad y multi-tenancy en memoria para la solicitud actual (`TenantContext`) y el registro persistente de eventos de auditoría (`AuditLogger`).

## Interfaz (Interface)
- `[TenantContext.php:TenantContext::setTenantId(?int $tenantId): void]` — Establece manualmente el identificador de organización activo (`self::$tenantId`).
- `[TenantContext.php:TenantContext::getTenantId(): ?int]` — Devuelve el identificador de organización activo o `null`.
- `[TenantContext.php:TenantContext::setCurrentUser(?array $user): void]` — Almacena el arreglo del usuario autenticado en `self::$user` y sincroniza `self::$tenantId` con `(int)$user['organizacion_id']` si está definido, o `null` en caso contrario.
- `[TenantContext.php:TenantContext::getCurrentUser(): ?array]` — Retorna el arreglo completo del usuario actual o `null`.
- `[TenantContext.php:TenantContext::getCurrentUserId(): ?int]` — Retorna `$user['id']` o `null`.
- `[TenantContext.php:TenantContext::getCurrentUserRol(): ?string]` — Retorna `$user['rol_nombre']` o `null`.
- `[TenantContext.php:TenantContext::isSuperAdmin(): bool]` — Evalúa si `getCurrentUserRol() === 'SuperAdmin'`.
- `[TenantContext.php:TenantContext::isAdmin(): bool]` — Evalúa si `getCurrentUserRol() === 'Administrador'`.
- `[TenantContext.php:TenantContext::isCoordinador(): bool]` — Evalúa si `getCurrentUserRol() === 'Coordinador'`.
- `[TenantContext.php:TenantContext::isOperador(): bool]` — Evalúa si `getCurrentUserRol() === 'Operador'`.
- `[AuditLogger.php:AuditLogger::log(string $category, string $details): void]` — Inserta un registro de auditoría en la tabla `auditoria` usando el contexto activo de tenant y usuario.

## Invariantes (Invariants)
- `[TenantContext.php:TenantContext::setCurrentUser]` — Al asignar un usuario mediante `setCurrentUser()`, el `tenantId` siempre se sobrescribe según la presencia de `$user['organizacion_id']`; si `$user` es `null` o carece de `organizacion_id`, `self::$tenantId` pasa a ser `null`.
- `[TenantContext.php:TenantContext::isSuperAdmin / isAdmin / isCoordinador / isOperador]` — La comprobación de roles se basa en comparación estricta (`===`) contra las cadenas exactas `'SuperAdmin'`, `'Administrador'`, `'Coordinador'` y `'Operador'` en `$user['rol_nombre']`.
- `[AuditLogger.php:AuditLogger::log]` — Nunca propaga excepciones hacia el flujo principal: cualquier `\Throwable` durante la conexión o inserción es capturado y enviado a `error_log()`.
- `[AuditLogger.php:AuditLogger::log]` — Si `$_SERVER['HTTP_X_FORWARDED_FOR']` contiene una lista separada por comas, se toma únicamente la primera IP (`explode(',', $ip)[0]`), con fallback a `$_SERVER['REMOTE_ADDR']` y finalmente `'127.0.0.1'`.

## Efectos Secundarios (Side Effects)
- `[TenantContext.php:TenantContext::$tenantId / $user]` — Muta estado estático global en memoria compartido durante el ciclo de vida del proceso PHP.
- `[AuditLogger.php:AuditLogger::log]` — Lee las superglobales `$_SERVER['HTTP_X_FORWARDED_FOR']` y `$_SERVER['REMOTE_ADDR']`, abre o reutiliza la conexión MySQL vía `PDOConnection::getConnection()`, y ejecuta `INSERT INTO auditoria (organizacion_id, usuario_id, accion, descripcion, ip)`.
- `[AuditLogger.php:AuditLogger::log]` — Escribe en el registro de errores de PHP mediante `error_log()` cuando ocurre una excepción.

## Verificación
- Ejecutar: `vendor/bin/phpunit`
