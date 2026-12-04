# src

## Resumen

Código fuente backend PHP (`App\`) del sistema SaaS CRM Territorial y Gestión Social. Se divide en módulos de negocio (`Modules`) y núcleo de infraestructura transversal (`Shared`), autocargado vía PSR-4 desde `composer.json`.

## Subdirectorios y Límites

- **Modules**: [./Modules/README.md](./Modules/README.md) — Módulos funcionales de dominio (`Agenda`, `Auth`, `Campanas`, `Encuestas`, `Social`, `Tenant`, `Territory`) con controladores HTTP JSON, repositorios PDO y utilidades de aplicación.
- **Shared**: [./Shared/README.md](./Shared/README.md) — Infraestructura compartida transversal: carga de configuración `.env` (`Config`), conexión singleton MySQL PDO, repositorio base multi-tenant y migraciones SQL (`Database`), contexto de sesión/tenant (`TenantContext`) y auditoría (`AuditLogger`).
