# Tenant

## Resumen
Módulo `Tenant` (`App\Modules\Tenant`). Centraliza la administración multi-tenant de organizaciones, sedes, planes, usuarios y control de acceso basado en roles y permisos.

## Subdirectorios y Límites
- `Infrastructure`: [./Infrastructure/README.md](./Infrastructure/README.md) - Controladores HTTP (`TenantController`, `SuperadminController`) y repositorios PDO (`UserRepository`, `RolesRepository`) para la gestión de organizaciones, sedes, usuarios, roles personalizados y privilegios de SuperAdmin.
