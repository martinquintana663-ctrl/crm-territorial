# Territory

## Resumen
Módulo `Territory` (`App\Modules\Territory`). Administra el catálogo global de barrios, los domicilios de ciudadanos y los datos geolocalizados para visualización territorial y escuelas de votación.

## Subdirectorios y Límites
- `Infrastructure`: [./Infrastructure/README.md](./Infrastructure/README.md) - Controlador HTTP (`TerritoryController`) y repositorios PDO (`BarrioRepository`, `DomicilioRepository`) para barrios globales, domicilios con aislamiento por tenant vía `personas` y consultas de mapa/escuelas.
