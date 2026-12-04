# Modules

## Resumen

Agrupa los módulos de dominio del backend PHP de `crm_territorial`, organizados bajo el espacio de nombres `App\Modules\*`. Cada módulo encapsula su capa de infraestructura HTTP/PDO (y, en el caso de `Social`, su capa de aplicación pura) manteniendo aislamiento multi-tenant por `organizacion_id`, autenticación de sesión y registro de auditoría.

## Subdirectorios y Límites

- **Agenda**: [./Agenda/README.md](./Agenda/README.md) — Gestión CRUD multi-tenant de eventos de agenda (`agenda_eventos`) con control de acceso por rol (`AgendaController`, `EventRepository`).
- **Auth**: [./Auth/README.md](./Auth/README.md) — Autenticación, ciclo de vida de sesión PHP (`$_SESSION`), consulta del usuario autenticado (`me`) y cambio de contraseña propia (`AuthController`).
- **Campanas**: [./Campanas/README.md](./Campanas/README.md) — Planificación, seguimiento territorial, objetivos, segmentos, equipos, actividades, contactos, comparativas y análisis con IA de campañas políticas (`CampanaController`, `CampanaRepository`).
- **Encuestas**: [./Encuestas/README.md](./Encuestas/README.md) — Ciclo de vida de encuestas, captura pública y territorial de respuestas, importación externa, resultados demográficos y análisis con IA (`EncuestaController`, `EncuestaRepository`).
- **Social**: [./Social/README.md](./Social/README.md) — Núcleo de gestión social y padrón: reglas puras de normalización/preservación (`PadronHelper`) e infraestructura HTTP/PDO para ciudadanos, familias, gestiones, adjuntos, punteros, importación CSV de padrón y asistente de IA (`SocialController`, `ImportarPadronController`, `ChatIAController` y repositorios asociados).
- **Tenant**: [./Tenant/README.md](./Tenant/README.md) — Administración multi-tenant de organizaciones, sedes, planes, cuota de IA, usuarios, roles y permisos (`TenantController`, `SuperadminController`, `UserRepository`, `RolesRepository`).
- **Territory**: [./Territory/README.md](./Territory/README.md) — Catálogo global de barrios, domicilios vinculados a personas y consultas geolocalizadas de ciudadanos y escuelas (`TerritoryController`, `BarrioRepository`, `DomicilioRepository`).
