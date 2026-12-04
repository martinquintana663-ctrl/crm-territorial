# Auth

## Resumen
Módulo responsable de la autenticación de usuarios, el ciclo de vida de la sesión PHP y el mantenimiento de credenciales propias.

## Subdirectorios y Límites
- `Infrastructure`: [./Infrastructure/README.md](./Infrastructure/README.md) - Controlador HTTP (`AuthController`) que gestiona `login`, `logout`, `me` y `changePassword`, interactuando con `UserRepository`, `TenantContext`, `$_SESSION` y `AuditLogger`.
