# Social

## Resumen
Módulo `Social` (`App\Modules\Social`). Agrupa la lógica de dominio para sincronización del padrón electoral y la infraestructura HTTP/PDO para la gestión de ciudadanos, familias, gestiones sociales, punteros políticos, importación de padrones y asistente de IA.

## Subdirectorios y Límites
- `Application`: [./Application/README.md](./Application/README.md) - Utilidades puras de dominio (`PadronHelper`) para normalización de DNI y reglas de protección/detección de cambios en domicilios durante sincronizaciones del padrón.
- `Infrastructure`: [./Infrastructure/README.md](./Infrastructure/README.md) - Controladores HTTP (`SocialController`, `ImportarPadronController`, `ChatIAController`) y repositorios PDO (`PersonaRepository`, `FamiliaRepository`, `GestionRepository`) con aislamiento multi-tenant, integraciones externas (Gemini y Nominatim) y manejo de archivos adjuntos.
