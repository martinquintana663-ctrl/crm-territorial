# Documentación Local de `crm_territorial` (`.doc`)

## Resumen

Este directorio centraliza en español el índice de contratos arquitectónicos EGM (*Peanuts & Hay*) generados en todo el repositorio `crm_territorial`. Cada contrato documenta la interfaz pública verificada en código fuente, sus invariantes, efectos secundarios y comando de verificación (`vendor/bin/phpunit`).

## Mapa de Contratos EGM

### Raíz y Entrada Pública
- **Blueprint Raíz**: [../README.md](../README.md)
- **Public (Front Controller + Shell SPA)**: [../public/README.md](../public/README.md)
  - **Núcleo JS SPA**: [../public/js/README.md](../public/js/README.md)
  - **Componentes UI**: [../public/js/components/README.md](../public/js/components/README.md)
  - **Vistas SPA (16 módulos)**: [../public/js/views/README.md](../public/js/views/README.md)
- **Scripts Utilitarios (`scratch`)**: [../scratch/README.md](../scratch/README.md)

### Backend PHP (`src/`)
- **Blueprint `src`**: [../src/README.md](../src/README.md)
- **Módulos de Dominio (`src/Modules`)**: [../src/Modules/README.md](../src/Modules/README.md)
  - **Agenda**: [../src/Modules/Agenda/README.md](../src/Modules/Agenda/README.md) → [Infrastructure](../src/Modules/Agenda/Infrastructure/README.md)
  - **Auth**: [../src/Modules/Auth/README.md](../src/Modules/Auth/README.md) → [Infrastructure](../src/Modules/Auth/Infrastructure/README.md)
  - **Campanas**: [../src/Modules/Campanas/README.md](../src/Modules/Campanas/README.md) → [Infrastructure](../src/Modules/Campanas/Infrastructure/README.md)
  - **Encuestas**: [../src/Modules/Encuestas/README.md](../src/Modules/Encuestas/README.md) → [Infrastructure](../src/Modules/Encuestas/Infrastructure/README.md)
  - **Social**: [../src/Modules/Social/README.md](../src/Modules/Social/README.md) → [Application](../src/Modules/Social/Application/README.md) | [Infrastructure](../src/Modules/Social/Infrastructure/README.md)
  - **Tenant**: [../src/Modules/Tenant/README.md](../src/Modules/Tenant/README.md) → [Infrastructure](../src/Modules/Tenant/Infrastructure/README.md)
  - **Territory**: [../src/Modules/Territory/README.md](../src/Modules/Territory/README.md) → [Infrastructure](../src/Modules/Territory/Infrastructure/README.md)
- **Infraestructura Compartida (`src/Shared`)**: [../src/Shared/README.md](../src/Shared/README.md)
  - **Infrastructure**: [../src/Shared/Infrastructure/README.md](../src/Shared/Infrastructure/README.md)
    - **Config**: [../src/Shared/Infrastructure/Config/README.md](../src/Shared/Infrastructure/Config/README.md)
    - **Database**: [../src/Shared/Infrastructure/Database/README.md](../src/Shared/Infrastructure/Database/README.md) → [migrations](../src/Shared/Infrastructure/Database/migrations/README.md)
    - **Security**: [../src/Shared/Infrastructure/Security/README.md](../src/Shared/Infrastructure/Security/README.md)

## Reportes de Auditoría
- **EGM Drift Report (2026-12-04)**: [./2026-12-04_DRIFT_REPORT.md](./2026-12-04_DRIFT_REPORT.md)

## Reportes de Auditoría (Drift)

- [2026-12-04_DRIFT_REPORT.md](./2026-12-04_DRIFT_REPORT.md) — Auditoría EGM Drift Report sobre los 29 contratos generados.

## Verificación

- Ejecutar pruebas unitarias del proyecto: `vendor/bin/phpunit`
