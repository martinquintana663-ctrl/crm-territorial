# Plan de Tareas - CRM Territorial & Gestión Social SaaS

## Sprint 1: Arquitectura Base, Multi-tenancy & Seguridad (Core) - [COMPLETADO]

- [x] **Base de Datos & Estructura**
  - [x] Ejecutar esquema DDL en MySQL 8 (creación de tablas base y relaciones)
  - [x] Configurar estructura de carpetas del Backend
  - [x] Inicializar `composer.json` con dependencias mínimas (`fast-route` para ruteo limpio)
- [x] **Seguridad & Multi-tenancy Backend**
  - [x] Implementar `TenantContext` para aislamiento seguro de datos
  - [x] Desarrollar `PDOConnection` y `BaseRepository` que aplique filtros automáticos por `organizacion_id`
  - [x] Crear controlador `AuthController` y endpoints de sesión (Login, Logout, Me)
  - [x] Diseñar el logger de `Auditoria` (registro automático de IP, acción, usuario, tenant)
- [x] **Frontend SPA Engine & Login (AntiGravity UI)**
  - [x] Configurar estructura de carpetas del Frontend (`css/`, `js/`, `views/`)
  - [x] Implementar `router.js` SPA cliente usando History API (con soporte de subcarpetas en XAMPP)
  - [x] Diseñar el sistema base en `index.css` y `components.css` (obsidian theme, toasts, buttons)
  - [x] Crear vista interactiva de `login.js` con estética de cristal (glassmorphism) y alertas premium
  - [x] Conectar formulario de login con backend, almacenar token de sesión e inicializar store de usuario

---

## Sprint 2: Gestión Territorial & Ficha del Ciudadano - [COMPLETADO]

- [x] **Configuración e Interfaces de Carga**
  - [x] Diseñar vistas frontend para la Ficha de Personas
  - [x] Crear buscador predictivo de personas y barrios
- [x] **Módulo Barrios & Domicilios**
  - [x] Desarrollar CRUD y autocompletado del catálogo de Barrios
  - [x] Desarrollar CRUD de Domicilios, integrando guardas de Tenant
- [x] **Módulo Ficha del Ciudadano (Personas)**
  - [x] Crear repositorio y controlador para ABM de Personas (DNI único por organización)
  - [x] Relacionar personas con domicilios de forma atómica
- [x] **Módulo Grupos Familiares**
  - [x] Implementar ABM de Familias y relaciones de parentesco (`familia_persona`)

---

## Sprint 3: Roles, Permisos y Gestión Avanzada de Usuarios (RBAC & Seguridad) - [COMPLETADO]

- [x] **Base de Datos & Backend RBAC**
  - [x] Ejecutar script de base de datos `02_rbac_schema.sql`
  - [x] Crear `RolesRepository` y actualizar `UserRepository`
  - [x] Implementar endpoints de administración de usuarios y roles en `TenantController` y `SuperadminController`
  - [x] Modificar `AuthController` para soportar cambio obligatorio de contraseña y retornar permisos
  - [x] Agregar guardas de seguridad y verificación de permisos en `index.php`
- [x] **Frontend SPA & Control de Acceso**
  - [x] Interceptar en `router.js` usuarios con `debe_cambiar_password = 1` y renderizar pantalla de cambio obligatorio de clave
  - [x] Implementar verificación de permisos en rutas de `router.js` y filtrar enlaces de la barra lateral
  - [x] Crear vista `superadmin.js` para ABM de Organizaciones (SaaS)
  - [x] Actualizar vista `usuarios.js` para soportar ABM de Usuarios (Ver, Editar, Resetear Clave) y pestaña de Gestión de Roles con permisos (checkboxes)
  - [x] Realizar pruebas de flujo completo (Creación de usuario, login inicial obligado a cambiar clave, renovación de clave, y accesos restringidos)
- [x] **Hotfixes: Sede Dinámica y Seguridad de Roles**
  - [x] Consumir dinámicamente `/api/tenant/sedes` en `usuarios.js`
  - [x] Preseleccionar por defecto en modal de alta la sede del administrador activo (`user.sede_id`)
  - [x] Preseleccionar en modal de edición la sede real del usuario
  - [x] Filtrar rol de SuperAdmin (`rol_id = 1`) en dropdown de roles en el frontend
  - [x] Bloquear la asignación del rol de SuperAdmin (`rol_id = 1`) en `UserRepository.php` (métodos `crear` y `actualizarUsuario`)
  - [x] Corregir la codificación de todos los archivos (`.js`, `.css`, `.html`, `.php`) a UTF-8 sin BOM para evitar errores de renderizado de caracteres especiales (acentos, ñ, ¿, ¡)

---

## Sprint 5: Buscador Dinámico & Paginación Reutilizable (UI Performance) - [COMPLETADO]

- [x] **Componente de Paginación**
  - [x] Crear `public/js/components/pagination.js` para manejo de límites dinámicos (10, 50, 100, 1000, todos)
- [x] **Integración de Paginación en Vistas**
  - [x] Integrar paginación en `public/js/views/configuracion.js` (Tipos de Asistencia y Punteros Políticos)
  - [x] Integrar paginación en `public/js/views/personas.js` (Ficha del Ciudadano/Personas)
  - [x] Integrar paginación en `public/js/views/gestiones.js` (Bandeja General de Gestiones)
  - [x] Integrar paginación en `public/js/views/usuarios.js` (Usuarios y Roles)
  - [x] Integrar paginación en `public/js/views/superadmin.js` (Organizaciones SaaS)
- [x] **Buscador Predictivo con Autocompletado API**
  - [x] Modificar modal de alta de punteros en `configuracion.js` para usar un input de autocompletado en tiempo real en lugar del dropdown estático

---

## Sprint 7: Accionabilidad Operativa e Inteligencia Social (Camino Dual) - [EN PROGRESO]

- [x] **Backend: Endpoints & Lógica de Persistencia**
  - [x] Implementar endpoint `GET /api/social/personas/{id}/timeline` para obtener la línea de tiempo unificada en `SocialController`
  - [x] Implementar endpoint `POST /api/social/personas/{id}/notas` en `SocialController`
  - [x] Implementar endpoint `POST /api/social/personas/{id}/visitas` en `SocialController`
  - [x] Implementar endpoint `GET /api/territory/tipos-visita` en `TerritoryController`
  - [x] Implementar endpoint `GET /api/social/etiquetas` en `SocialController`
  - [x] Adaptar `PersonaRepository::listAll` para procesar filtros avanzados de segmentación (circuito, edad, tipo de demanda pendiente, puntero)
  - [x] Registrar las nuevas rutas en `public/index.php`
- [x] **Frontend - Ficha del Ciudadano & Segmentación**
  - [x] Diseñar y renderizar el panel de filtros avanzados en `public/js/views/personas.js`
  - [x] Integrar filtros con la consulta al backend
  - [x] Diseñar y renderizar la "Línea de Tiempo Unificada" en la vista de detalle de persona en `personas.js`
  - [x] Agregar botones y modales interactivos con SweetAlert2 para registrar Notas y Visitas in situ, refrescando el timeline
- [x] **Frontend - Tablero Kanban & WhatsApp**
  - [x] Implementar toggler Tabla/Tablero Kanban en `public/js/views/gestiones.js`
  - [x] Crear la maqueta visual del Tablero Kanban con tres columnas obsidian premium
  - [x] Conectar eventos nativos HTML5 Drag and Drop para cambiar el estado de las gestiones en el servidor
  - [x] Agregar el botón de WhatsApp Web en filas de tabla y tarjetas de Kanban con mensajes automatizados contextualmente




