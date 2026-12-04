# Agenda

## Resumen
Módulo de dominio encargado de la gestión de eventos de agenda dentro del contexto multi-tenant de cada organización.

## Subdirectorios y Límites
- `Infrastructure`: [./Infrastructure/README.md](./Infrastructure/README.md) - Controlador HTTP (`AgendaController`) y repositorio PDO (`EventRepository`) para listar, crear, actualizar y eliminar eventos de `agenda_eventos` con control de autenticación, permisos por rol y auditoría.
