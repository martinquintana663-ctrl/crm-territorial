# Tenant Infrastructure

## Resumen
Capa de infraestructura del módulo `Tenant` (`App\Modules\Tenant\Infrastructure`). Implementa controladores HTTP JSON y repositorios PDO para la administración multi-tenant de organizaciones (`organizaciones`, `sedes`), usuarios (`usuarios`) y control de acceso basado en roles y permisos (`roles`, `permisos`, `rol_permiso`), tanto a nivel de administrador de organización como de SuperAdmin.

## Interfaz (Interface)
- `RolesRepository` (`[RolesRepository.php:RolesRepository]`, extiende `BaseRepository`, tabla `roles`, `$isTenantTable = false`):
  - `listarRoles(int $tenantId): array` (`[RolesRepository.php:listarRoles]`)
  - `listarPermisos(): array` (`[RolesRepository.php:listarPermisos]`)
  - `obtenerRolConPermisos(int $id, int $tenantId): ?array` (`[RolesRepository.php:obtenerRolConPermisos]`)
  - `crearRol(string $nombre, string $descripcion, array $permisoIds, int $tenantId): int` (`[RolesRepository.php:crearRol]`)
  - `actualizarRol(int $id, string $nombre, string $descripcion, array $permisoIds, int $tenantId): bool` (`[RolesRepository.php:actualizarRol]`)
  - `eliminarRol(int $id, int $tenantId): bool` (`[RolesRepository.php:eliminarRol]`)
- `UserRepository` (`[UserRepository.php:UserRepository]`, extiende `BaseRepository`, tabla `usuarios`, `$isTenantTable = true`):
  - `findByEmail(string $email): ?array` (`[UserRepository.php:findByEmail]`)
  - `listarTodos(): array` (`[UserRepository.php:listarTodos]`)
  - `crear(array $data): int` (`[UserRepository.php:crear]`)
  - `actualizarEstado(int $id, string $estado): bool` (`[UserRepository.php:actualizarEstado]`)
  - `findPermissionsByRoleId(int $rolId): array` (`[UserRepository.php:findPermissionsByRoleId]`)
  - `obtenerPorId(int $id): ?array` (`[UserRepository.php:obtenerPorId]`)
  - `actualizarUsuario(int $id, array $data): bool` (`[UserRepository.php:actualizarUsuario]`)
  - `restablecerPassword(int $id, string $nuevaPassword): bool` (`[UserRepository.php:restablecerPassword]`)
  - `cambiarPropiaPassword(int $id, string $nuevaPassword): bool` (`[UserRepository.php:cambiarPropiaPassword]`)
- `TenantController` (`[TenantController.php:TenantController]`):
  - Usuarios: `listarUsuarios()`, `crearUsuario()`, `toggleEstadoUsuario(int $id)`, `obtenerUsuario(int $id)`, `actualizarUsuario(int $id)`, `resetPassword(int $id)` (`[TenantController.php:listarUsuarios]`, `[TenantController.php:crearUsuario]`, `[TenantController.php:actualizarUsuario]`, `[TenantController.php:resetPassword]`).
  - Roles, permisos y sedes: `listarRoles()`, `listarPermisos()`, `listarSedes()`, `obtenerRol(int $id)`, `crearRol()`, `actualizarRol(int $id)`, `eliminarRol(int $id)`, `contarMiembrosRol(int $id)` (`[TenantController.php:listarRoles]`, `[TenantController.php:crearRol]`, `[TenantController.php:eliminarRol]`, `[TenantController.php:contarMiembrosRol]`).
- `SuperadminController` (`[SuperadminController.php:SuperadminController]`):
  - `listarOrganizaciones(): void` (`[SuperadminController.php:listarOrganizaciones]`)
  - `crearOrganizacion(): void` (`[SuperadminController.php:crearOrganizacion]`)
  - `toggleEstadoOrganizacion(int $id): void` (`[SuperadminController.php:toggleEstadoOrganizacion]`)
  - `toggleEstadoUsuario(int $id): void` (`[SuperadminController.php:toggleEstadoUsuario]`)
  - `resetUsuarioPassword(int $id): void` (`[SuperadminController.php:resetUsuarioPassword]`)
  - `actualizarPlanOrganizacion(int $id): void` (`[SuperadminController.php:actualizarPlanOrganizacion]`, documentado como `PUT /api/superadmin/organizaciones/{id}/plan`)

## Invariantes (Invariants)
- `SuperadminController::enforceSuperadmin` exige sesión activa con `(int)$user['rol_id'] === 1`; de lo contrario responde HTTP 403 y termina con `exit` (`[SuperadminController.php:enforceSuperadmin]`).
- `TenantController::enforceAuth` exige sesión activa vía `TenantContext::getCurrentUser()`; de lo contrario responde HTTP 401 y termina con `exit` (`[TenantController.php:enforceAuth]`).
- Los usuarios SuperAdmin (`rol_id = 1`) están protegidos: `UserRepository` los excluye de listados/consultas/ediciones del tenant, prohíbe asignar `rol_id = 1`, y `SuperadminController` impide cambiar estado o restablecer contraseña de usuarios con `rol_id === 1` (`[UserRepository.php:crear]`, `[UserRepository.php:actualizarUsuario]`, `[UserRepository.php:actualizarEstado]`, `[SuperadminController.php:toggleEstadoUsuario]`, `[SuperadminController.php:resetUsuarioPassword]`).
- Un usuario autenticado no puede desactivar su propia cuenta mediante `UserRepository::actualizarEstado` (`[UserRepository.php:actualizarEstado]`).
- `UserRepository::findPermissionsByRoleId(1)` otorga todos los nombres de la tabla `permisos` al SuperAdmin; para otros roles consulta `rol_permiso` (`[UserRepository.php:findPermissionsByRoleId]`).
- Los roles globales (`organizacion_id IS NULL`) son de solo lectura: `RolesRepository::actualizarRol` y `RolesRepository::eliminarRol` rechazan modificarlos o eliminarlos, y tampoco permiten eliminar roles con usuarios asignados (`[RolesRepository.php:actualizarRol]`, `[RolesRepository.php:eliminarRol]`).
- El nombre de rol es único dentro del alcance de la organización más los roles globales; `email` y `usuario` son únicos globalmente en `usuarios`, y `email`/`cuit` (si se informan) son únicos en `organizaciones` (`[RolesRepository.php:crearRol]`, `[UserRepository.php:crear]`, `[SuperadminController.php:crearOrganizacion]`).
- Las contraseñas se almacenan hasheadas con `PASSWORD_BCRYPT`; toda alta de administrador desde `SuperadminController`, actualización con contraseña en `UserRepository::actualizarUsuario` y restablecimiento de contraseña establece `debe_cambiar_password = 1`, mientras que `cambiarPropiaPassword` lo establece en `0` (`[SuperadminController.php:crearOrganizacion]`, `[SuperadminController.php:resetUsuarioPassword]`, `[UserRepository.php:actualizarUsuario]`, `[UserRepository.php:restablecerPassword]`, `[UserRepository.php:cambiarPropiaPassword]`).
- Los planes válidos en `SuperadminController::actualizarPlanOrganizacion` son estrictamente `[1, 2, 3]` (`Starter`, `Profesional`, `Elite`) con `ia_daily_limit >= 0`; los estados válidos son `['activo', 'inactivo', 'suspendido']` para organizaciones y `['activo', 'inactivo']` para usuarios (`[SuperadminController.php:actualizarPlanOrganizacion]`, `[SuperadminController.php:toggleEstadoOrganizacion]`, `[SuperadminController.php:toggleEstadoUsuario]`, `[TenantController.php:toggleEstadoUsuario]`).

## Efectos Secundarios (Side Effects)
- Mutaciones en base de datos sobre `organizaciones`, `sedes`, `usuarios`, `roles` y `rol_permiso` (con transacciones PDO en `SuperadminController::crearOrganizacion`, `RolesRepository::crearRol` y `RolesRepository::actualizarRol`) (`[SuperadminController.php:crearOrganizacion]`, `[RolesRepository.php:crearRol]`, `[RolesRepository.php:actualizarRol]`, `[UserRepository.php:crear]`).
- Al crear una organización en `SuperadminController::crearOrganizacion`, se crean atómicamente una sede por defecto (`'Sede Central'`) y un usuario administrador (`rol_id = 2`) (`[SuperadminController.php:crearOrganizacion]`).
- Registro de auditoría mediante `AuditLogger::log` en creación/modificación/eliminación de organizaciones, usuarios, contraseñas y roles (`[SuperadminController.php:crearOrganizacion]`, `[TenantController.php:crearUsuario]`, `[TenantController.php:crearRol]`).
- Emisión de cabeceras HTTP y respuestas JSON en stdout (`header`, `http_response_code`, `echo`) (`[SuperadminController.php:sendJson]`, `[TenantController.php:sendJson]`).

## Verificación
- Ejecutar: `vendor/bin/phpunit`
