# Infrastructure (`src/Shared/Infrastructure`)

## Resumen
Agrupa los componentes técnicos transversales de infraestructura compartida: lectura de configuración `.env`, acceso a base de datos MySQL con soporte multi-tenant y migraciones SQL, y servicios de contexto de seguridad y auditoría.

## Subdirectorios y Límites
- `Config`: [./Config/README.md](./Config/README.md) — Carga perezosa y consulta centralizada de variables de entorno desde `.env` (`Config`).
- `Database`: [./Database/README.md](./Database/README.md) — Conexión singleton MySQL (`PDOConnection`), repositorio base multi-tenant (`BaseRepository`) y migraciones incrementales de esquema (`./Database/migrations/README.md`).
- `Security`: [./Security/README.md](./Security/README.md) — Estado en memoria del tenant y usuario actual (`TenantContext`) y registro de auditoría en base de datos (`AuditLogger`).
