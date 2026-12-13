# Tickets de Histórico de Padrón Electoral y Dashboard por Fechas (`crm_territorial`)

> **Origen**: Análisis funcional y de arquitectura sobre `01_base_schema.sql`, [ImportarPadronController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/ImportarPadronController.php), [SocialController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php) y [dashboard.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/dashboard.js).
> **Objetivo**: Permitir cambios sucesivos de padrón electoral (2024/2025 -> 2027 -> futuros) sin perder el historial de gestiones ni contar "votos fantasma", y habilitar reportes históricos y en tiempo real por rango de fechas en el Dashboard.
> **Uso**: Marcar `[x]` a medida que cada ticket sea implementado y verificado.

---

## Bloque 1 — Base de Datos y Modelo Histórico del Padrón

- [x] **HIST-01: Agregar metadata de elección a `padrones_importaciones`**
  - **Problema**: Hoy `padrones_importaciones` solo registra `nombre_archivo`, `localidad`, `alcance` y timestamps de carga, sin identificar a qué elección pertenece el corte ni cuál es el padrón vigente de referencia.
  - **Fix**: Crear la migración SQL [14_padron_eleccion_metadata.sql](file:///d:/XAMPP/htdocs/crm_territorial/src/Shared/Infrastructure/Database/migrations/14_padron_eleccion_metadata.sql) que agregue a `padrones_importaciones`:
    - `nombre_eleccion VARCHAR(150) DEFAULT NULL` (ej. `"Municipio J.B. Alberdi - Oct 2025"`, `"Generales 2027"`).
    - `fecha_eleccion DATE DEFAULT NULL`.
    - `es_vigente TINYINT(1) NOT NULL DEFAULT 0` (con backfill idempotente marcando en `1` el último lote `completado` por `(organizacion_id, localidad)`) e índice `idx_padrones_org_vigente`.

- [ ] **HIST-02: Crear tabla `persona_padron_historial` y backfill inicial**
  - **Problema**: `personas` guarda únicamente el último `circuito_votacion`, `escuela_votacion`, `mesa_votacion` y `ultimo_padron_id`, sobreescribiendo el pasado en cada nueva importación.
  - **Fix**: En una nueva migración `15_persona_padron_historial.sql`:
    1. Crear `persona_padron_historial` (`id`, `organizacion_id`, `persona_id`, `padron_importacion_id`, `circuito_votacion`, `escuela_votacion`, `mesa_votacion`, `estado_en_padron ENUM('activo','baja_padron')`, `vigente_desde DATETIME`, `vigente_hasta DATETIME DEFAULT NULL`, `created_at`).
    2. Agregar índices compuestos para consultas rápidas por fecha y tenant: `(organizacion_id, persona_id, vigente_desde, vigente_hasta)` y `(organizacion_id, padron_importacion_id)`.
    3. Incluir un `INSERT ... SELECT` de backfill para poblar el historial inicial a partir de los electores actualmente cargados en `personas`.

---

## Bloque 2 — Sincronización de Padrón (Altas, Cambios y Bajas Limpias)

- [x] **PADRON-01: Versionar historial electoral en `ImportarPadronController`**
  - **Archivo**: [ImportarPadronController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/ImportarPadronController.php)
  - **Problema**: Al importar un padrón nuevo, se pisan `circuito_votacion`, `escuela_votacion` y `mesa_votacion` en `personas` sin dejar registro de la foto anterior.
  - **Fix**:
    1. En `iniciarImportacion()`, aceptar `nombre_eleccion` y `fecha_eleccion` y marcar `es_vigente = 1` (desmarcando el anterior de la misma localidad/organización al finalizar).
    2. En `procesarLote()`, cuando un elector aparece en el padrón nuevo (nuevo o actualizado) y cambió su `circuito_votacion` / `escuela_votacion` / `mesa_votacion` (o estaba en `baja_padron`), cerrar su registro abierto en `persona_padron_historial` (`vigente_hasta = NOW()`) e insertar el nuevo registro vigente.
    3. Si un elector que estaba en `baja_padron` reaparece en un padrón futuro, reactivarlo en `personas` (`estado_padron = 'activo'`) sin duplicar ficha ni perder sus gestiones previas.
    4. Mantener la regla de protección de `domicilios` con `editado_manual = 1`.

- [x] **PADRON-02: Limpiar circuito, escuela y mesa cuando un votante pasa a `baja_padron`**
  - **Archivo**: [ImportarPadronController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/ImportarPadronController.php#L675-L716)
  - **Problema**: `finalizarImportacion()` actualiza `estado_padron = 'baja_padron'`, pero deja cargados `circuito_votacion`, `escuela_votacion` y `mesa_votacion` en `personas`.
  - **Fix**:
    1. Antes de marcar la baja en `personas`, cerrar la fila abierta en `persona_padron_historial` (`vigente_hasta = NOW()`) conservando dónde votaba en el padrón anterior.
    2. En `personas`, actualizar `estado_padron = 'baja_padron'` **y limpiar** `circuito_votacion = NULL`, `escuela_votacion = NULL`, `mesa_votacion = NULL`.
    3. Mantener intactos todos sus registros en `gestiones`, `visitas`, `entregas_beneficios`, `notas_persona` y `domicilios`.
    4. Recalcular `escuelas_votacion.activa` para la localidad sincronizada.

- [x] **PADRON-03: Exponer datos de elección en la UI de importación e historial**
  - **Archivos**: [personas.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/personas.js), [ImportarPadronController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/ImportarPadronController.php#L752-L771)
  - **Fix**:
    1. Agregar campos opcionales `Nombre de elección` y `Fecha de elección` en el modal/flujo de importación de padrón.
    2. Mostrar esa metadata en `listarHistorial()` y en la tabla de historial de sincronizaciones.

---

## Bloque 3 — Dashboard y Reportes por Rango de Fechas (Tiempo Real vs. Histórico)

- [x] **DASH-01: Agregar filtro `fecha_desde` y `fecha_hasta` a `obtenerEstadisticasDashboard()`**
  - **Archivo**: [SocialController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php#L594-L688)
  - **Problema**: El endpoint `/api/social/dashboard-kpis` calcula totales globales sin filtro temporal.
  - **Fix**:
    1. Recibir `fecha_desde`, `fecha_hasta` (opcionales) y `padron_id` (opcional) por query params, validando formato `YYYY-MM-DD`.
    2. Filtrar métricas de actividad territorial por el rango elegido: `gestiones.fecha_gestion`, `visitas.fecha_visita`, `entregas_beneficios.fecha_entrega` y `asistidos` únicos dentro del período.

- [x] **DASH-02: Resolver ubicación electoral al padrón vigente en `fecha_hasta` (regla sin duplicación)**
  - **Archivo**: [SocialController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php)
  - **Problema**: En rangos largos que atraviesan un cambio de padrón (ej. `2025 -> hoy`), si se agrupa por la escuela del momento de cada gestión, una persona que cambió de escuela aparece sumada en dos escuelas a la vez.
  - **Fix**:
    1. Implementar regla explícita: **`fecha_desde` – `fecha_hasta` filtra las acciones** (gestiones/visitas), y **`fecha_hasta` (o `padron_id`) define la foto electoral** desde `persona_padron_historial` (`vigente_desde <= fecha_hasta AND (vigente_hasta IS NULL OR vigente_hasta >= fecha_hasta)`).
    2. Si `fecha_hasta` es hoy (o no se especifica rango), usar el padrón vigente actual; si el rango cierra en una fecha pasada (ej. `2025-12-31`), reconstruir circuitos, escuelas, mesas y bajas tal como estaban en esa fecha.

- [x] **DASH-03: Nuevos KPIs de campaña y cruce contra padrón vigente**
  - **Archivo**: [SocialController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php)
  - **Fix**: Incorporar en la respuesta de `dashboard-kpis` métricas concretas para medir cómo está parado el postulante:
    1. **Votantes alcanzados vigentes**: personas únicas con gestiones/visitas/beneficios en el período que están `activo` en el padrón de referencia.
    2. **Asistidos dados de baja (`baja_padron`)**: personas trabajadas en el período que salieron del padrón nuevo (para no contarlas como votos seguros).
    3. **Votantes nuevos sin cobertura**: electores `activo` del padrón vigente sin gestiones/visitas registradas.
    4. **Movilidad entre padrones**: cantidad de personas asistidas que cambiaron de circuito/escuela/mesa respecto al padrón anterior.

- [x] **DASH-04: Controles de rango de fechas y padrón de referencia en `dashboard.js`**
  - **Archivo**: [dashboard.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/dashboard.js)
  - **Fix**:
    1. Agregar selector de rango de fechas con presets rápidos (*Últimos 30 días*, *Este año*, *Desde padrón anterior*, *Todo el histórico*, *Personalizado*) y selector opcional de *Padrón / Elección de referencia*.
    2. Mostrar badge indicando si el tablero está mostrando **Tiempo Real (Padrón vigente)** o **Corte Histórico (fecha pasada)**, más los nuevos KPIs de bajas y votantes alcanzados reales.

---

## Bloque 4 — Coherencia en Vistas Territoriales y Verificación

- [x] **VER-01: Ajustar vistas y filtros para respetar `baja_padron` sin romper fichas**
  - **Archivos**: [habitantes.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/habitantes.js), [personas.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/personas.js), [territorio.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/territorio.js), [CampanaRepository.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Campanas/Infrastructure/CampanaRepository.php)
  - **Fix**: Verificar que las personas con `estado_padron = 'baja_padron'` sigan siendo consultables en su ficha histórica con badge visible (*"Baja de padrón / No vota"*), pero queden excluidas por defecto de listados operativos de votación activa y segmentación de campañas vigentes.

- [x] **VER-02: Tests unitarios y de integración para sincronización histórica y dashboard**
  - **Ubicación**: `tests/`
  - **Fix**: Cubrir con PHPUnit los escenarios críticos:
    1. Cambio de circuito/escuela/mesa entre dos padrones sin duplicar `personas` ni perder gestiones previas.
    2. Baja de padrón limpiando `circuito_votacion`, `escuela_votacion`, `mesa_votacion` en `personas` y preservando `persona_padron_historial`.
    3. Consulta de dashboard en rango largo (`2025 -> hoy`) vs rango cerrado en el pasado (`2025 -> 2025`), verificando que no haya doble conteo.

Bloque 5 — Ordenamiento de Listados de Personas
PER-01: Ordenar alfabéticamente de A-Z los listados de personas desde el backend
Archivos: Revisar los controladores, servicios y repositorios responsables de devolver listados de personas.
Fix: Modificar las consultas del backend para que todos los listados de personas se devuelvan ordenados alfabéticamente de A-Z por apellido y nombre, priorizando el apellido como primer criterio de ordenamiento.
Criterios de aceptación:
El backend debe devolver los resultados ordenados de forma predeterminada, sin depender del ordenamiento del frontend.
El orden debe ser alfabético ascendente (A-Z) por apellido y luego por nombre.
El ordenamiento debe respetar correctamente los caracteres especiales y acentuados del español.
Aplicar el criterio de ordenamiento en todos los endpoints que devuelvan listados de personas.
Mantener el funcionamiento de los filtros, búsquedas, paginación y demás criterios existentes.
Verificar que el orden se mantenga correctamente al cambiar de página o aplicar filtros.