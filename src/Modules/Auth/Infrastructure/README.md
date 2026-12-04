# Auth Infrastructure

## Resumen
Capa de infraestructura del módulo `Auth` responsable de la autenticación de usuarios, la gestión de la sesión PHP y del contexto de tenant, la consulta del perfil autenticado y el cambio de contraseña propia.

## Interfaz (Interface)
- `AuthController::__construct()` — Inicializa la instancia de `UserRepository` (`[AuthController.php:__construct]`).
- `AuthController::login(): void` — Autentica al usuario con `email` y `password` enviados por `$_POST`, inicializa la sesión y retorna el perfil JSON (`[AuthController.php:login]`).
- `AuthController::logout(): void` — Registra el cierre de sesión, limpia `$_SESSION`, invalida la cookie de sesión y destruye la sesión PHP (`[AuthController.php:logout]`).
- `AuthController::me(): void` — Retorna en JSON los datos del usuario autenticado en `TenantContext::getCurrentUser()` (`[AuthController.php:me]`).
- `AuthController::changePassword(): void` — Actualiza la contraseña del usuario autenticado usando `$_POST['password']` (`[AuthController.php:changePassword]`).

## Invariantes (Invariants)
- `login` exige `email` y `password` no vacíos (HTTP `400`), existencia del usuario por `UserRepository::findByEmail` (HTTP `401`), estado de usuario `estado === 'activo'` (HTTP `403`), estado de organización `organizacion_estado === 'activo'` (HTTP `403`) y validación de hash mediante `password_verify` (HTTP `401`) (`[AuthController.php:login]`).
- `me` y `changePassword` exigen un usuario autenticado en `TenantContext::getCurrentUser()`; de lo contrario responden HTTP `401` (`[AuthController.php:me]`, `[AuthController.php:changePassword]`).
- `changePassword` exige que `password` no esté vacío y tenga al menos `6` caracteres; en caso contrario responde HTTP `400` (`[AuthController.php:changePassword]`).

## Efectos Secundarios (Side Effects)
- Escritura y limpieza de estado de sesión en `$_SESSION['user']`, actualización de `TenantContext::setCurrentUser(...)`, invalidación de cookie con `setcookie` y destrucción de sesión mediante `session_destroy()` (`[AuthController.php:login]`, `[AuthController.php:logout]`, `[AuthController.php:changePassword]`).
- Registro de auditoría mediante `AuditLogger::log` para acciones `'login'` (intentos fallidos, inicio exitoso y cierre voluntario) y `'modificacion'` (cambio de contraseña) (`[AuthController.php:login]`, `[AuthController.php:logout]`, `[AuthController.php:changePassword]`).
- Acceso a persistencia a través de `UserRepository::findByEmail` y `UserRepository::cambiarPropiaPassword` (`[AuthController.php:login]`, `[AuthController.php:changePassword]`).
- Emisión de respuestas HTTP JSON con cabecera `Content-Type: application/json; charset=utf-8` (`[AuthController.php:sendJson]`).

## Verificación
- Ejecutar: `vendor/bin/phpunit`
