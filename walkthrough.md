# Walkthrough: Arquitectura Base & Sprint 2 (Gestión Territorial & Ficha del Ciudadano)

Hemos completado e integrado con éxito el **Sprint 1 (Core & Auth)** para el **CRM Territorial y Gestión Social SaaS**. A continuación, detallamos la estructura, las medidas de seguridad implementadas, el seeding de base de datos y cómo verificar el funcionamiento.

---

## 1. Cambios Realizados y Archivos Creados

### Configuración del Entorno & Base de Datos
* [`.env`](file:///d:/XAMPP/htdocs/crm_territorial/.env): Archivo de variables de entorno con credenciales de base de datos seguras y modo debug.
* [`database_seed.sql`](file:///d:/XAMPP/htdocs/crm_territorial/database_seed.sql): Script de inserción inicial para parametricas territoriales, organización de prueba ("Fundación Esperanza"), sede central y dos usuarios de rol Administrador y Operador con la contraseña encriptada `admin123`.

### Arquitectura Core PHP & Multi-tenancy
* [`composer.json`](file:///d:/XAMPP/htdocs/crm_territorial/composer.json): Configuración de autocarga de clases PSR-4 (`App\\` -> `src/`) y router `nikic/fast-route`.
* [`src/Shared/Infrastructure/Config/Config.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Shared/Infrastructure/Config/Config.php): Cargador de configuración dinámico y tipado desde el archivo `.env`.
* [`src/Shared/Infrastructure/Database/PDOConnection.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Shared/Infrastructure/Database/PDOConnection.php): Factoría PDO de conexión a base de datos robusta, con soporte para UTF-8 completo (`utf8mb4`).
* [`src/Shared/Infrastructure/Security/TenantContext.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Shared/Infrastructure/Security/TenantContext.php): Contenedor del contexto de petición activo. Almacena en memoria el `organizacion_id` y los roles del usuario autenticado para que las capas inferiores lo recuperen.
* [`src/Shared/Infrastructure/Database/BaseRepository.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Shared/Infrastructure/Database/BaseRepository.php): Repositorio genérico que intercepta operaciones CRUD básicas y obliga a aplicar el `organizacion_id` activo, impidiendo accesos no autorizados a datos de otros clientes.
* [`src/Shared/Infrastructure/Security/AuditLogger.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Shared/Infrastructure/Security/AuditLogger.php): Logger automático en base de datos de eventos operativos que almacena IP, endpoint, verbo HTTP, detalles, ID de organización e ID de usuario.

### API REST
* [`src/Modules/Tenant/Infrastructure/UserRepository.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Tenant/Infrastructure/UserRepository.php): Consultas seguras a usuarios y sus roles asociados.
* [`src/Modules/Auth/Infrastructure/AuthController.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Auth/Infrastructure/AuthController.php): Controlador de autenticación con verificación mediante `password_verify` y protección contra usuarios inactivos o tenants suspendidos.
* [`public/index.php`](file:///d:/XAMPP/htdocs/crm_territorial/public/index.php): Front Controller del backend, gestiona CORS, decodifica payloads JSON, inicia sesiones seguras y enruta las peticiones de la API.

### Enrutamiento de Servidor
* [`.htaccess`](file:///d:/XAMPP/htdocs/crm_territorial/.htaccess): Redireccionador transparente de la raíz del proyecto a la carpeta `public/`.
* [`public/.htaccess`](file:///d:/XAMPP/htdocs/crm_territorial/public/.htaccess): Enrutamiento limpio hacia `index.php` para URLs amigables.

### Frontend SPA Premium (AntiGravity Engine)
* [`public/index.html`](file:///d:/XAMPP/htdocs/crm_territorial/public/index.html): HTML base con tipografía moderna Outfit e Inter, e iconos vectoriales Lucide.
* [`public/css/index.css`](file:///d:/XAMPP/htdocs/crm_territorial/public/css/index.css): Sistema de diseño en base a variables HSL, scrollbars personalizados y gradientes oscuros obsidian premium.
* [`public/css/components.css`](file:///d:/XAMPP/htdocs/crm_territorial/public/css/components.css): Estructuras reutilizables (Toasts premium con animaciones, inputs con brillos dinámicos en foco, botones degradados).
* [`public/css/views.css`](file:///d:/XAMPP/htdocs/crm_territorial/public/css/views.css): Diseños de vistas específicas, incluyendo esferas flotantes animadas y el contenedor centrado del Login.
* [`public/js/store.js`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/store.js): Store reactivo que unifica y comunica cambios en la sesión del usuario.
* [`public/js/components/toast.js`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/components/toast.js): Notificador en pantalla con soporte para animaciones de entrada, salida e iconografía contextual.
* [`public/js/router.js`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/router.js): Enrutador cliente SPA con soporte para subcarpetas locales en XAMPP, interceptación de clics, cargas dinámicas de módulos y **Route Guards** de seguridad.
* [`public/js/app.js`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/app.js): Script inicializador. Realiza un query silencioso a `/api/auth/me` para recuperar la sesión si existe y evitar recargas abruptas, luego arranca el router.
* [`public/js/views/login.js`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/login.js): Controlador del login glassmorphism, procesa el envío asíncrono y gestiona alertas de error.
* [`public/js/views/dashboard.js`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/dashboard.js): Vista de dashboard interactiva que muestra los datos del usuario autenticado, su rol, sede, organización y posee un botón funcional para el cierre de sesión (`/api/auth/logout`).

---

## 2. Pruebas y Validación Realizadas

### Inserción de Datos Exitoso:
El script `database_seed.sql` se ejecutó correctamente sobre la base de datos de XAMPP, inicializando los parámetros y configurando los siguientes accesos:
* **Admin User:** `admin@esperanza.org` / `admin123`
* **Operator User:** `juan@esperanza.org` / `admin123`

### Estructura de Rutas y Soporte XAMPP:
El router SPA y el front-controller de PHP fueron diseñados específicamente para resolver la ruta base `/crm_territorial/public` de forma automática, garantizando que el sistema funcione a la perfección en un entorno de desarrollo XAMPP convencional sin necesidad de configurar VirtualHosts complejos.

---

## 3. Cómo Probar el Sistema en Navegador

1. Asegúrate de tener Apache y MySQL activos en tu panel de control de XAMPP.
2. Navegá a `http://localhost/crm_territorial/` desde tu navegador.
3. Serás redirigido automáticamente a la pantalla de Login glassmorphic con partículas flotantes.
4. Ingresá las credenciales:
   * **Usuario:** `admin@esperanza.org`
   * **Contraseña:** `admin123`
5. El sistema procesará el login, mostrará un Toast animado de éxito y te redigirá al Dashboard interactivo donde podrás visualizar tu perfil, rol y sede asignada.
6. Hacé clic en el botón rojo de la esquina inferior izquierda (icono de salida) para cerrar la sesión de forma segura y verificar el ciclo de vida completo de autenticación y redireccionamiento automático.

---

## 4. Sprint 2: Gestión Territorial & Ficha del Ciudadano

Hemos implementado de forma completa el **Sprint 2**, integrando toda la capa de persistencia con control estricto de multi-tenancy y las vistas del frontend.

### Módulos del Backend desarrollados:
* **Barrio & Domicilio:**
  * [`BarrioRepository.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Territory/Infrastructure/BarrioRepository.php): Consultas con buscador predictivo del catálogo global de barrios.
  * [`DomicilioRepository.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Territory/Infrastructure/DomicilioRepository.php): ABM de domicilios, filtrado por organización de manera segura y transparente.
  * [`TerritoryController.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Territory/Infrastructure/TerritoryController.php): Endpoints para búsqueda y creación de barrios y domicilios.
* **Ficha del Ciudadano & Familias:**
  * [`PersonaRepository.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/PersonaRepository.php): ABM de personas con validación de DNI único por organización y buscador general.
  * [`FamiliaRepository.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/FamiliaRepository.php): Gestión de grupos familiares y relaciones de parentesco (`familia_persona`), protegiendo la visibilidad a través de inquilinos (tenants).
  * [`SocialController.php`](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php): Controladores y endpoints para el registro atómico de personas (con transacción SQL que registra Domicilio y Persona), y para la administración de integrantes de familias.

### Vistas del Frontend implementadas:
* [`territorio.js`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/territorio.js): Formulario de registro de domicilios con autocompletado interactivo de barrios, y tabla con los domicilios asignados de la organización.
* [`personas.js`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/personas.js): Ficha detallada del ciudadano. Permite:
  * Buscar ciudadanos y listar sus fichas con DNI, teléfono y dirección.
  * Registrar ciudadanos asignándoles calle, número, barrio y coordenadas de forma atómica.
  * Administrar su grupo familiar (crear grupo e integrar personas como jefes de hogar o agregar miembros con parentesco dinámico desde un modal de selección).
  * Eliminar fichas de ciudadanos de forma segura.

---

## 5. Resolución de Errores Críticos (Bugs Solucionados)

1. **Ruta del CSS hardcodeada (Bloqueo de seguridad):**
   * **Problema:** En el archivo `public/index.html` existía una etiqueta `<link>` apuntando a una ruta local `file:///C:/Users/...` perteneciente a la sesión de un agente anterior. Esto provocaba un error de seguridad en el navegador (`Not allowed to load local resource`) y el dashboard se mostraba sin estilos.
   * **Solución:** Se removió la etiqueta con la ruta absoluta y se mantuvieron las rutas relativas oficiales (`./css/index.css`, etc.) para cargar la UI obsidian premium.
2. **Error de sintaxis en `personas.js` (Fallo en carga de pantalla):**
   * **Problema:** Al hacer clic en "Personas", la pantalla mostraba un error indicando que no se podía inicializar la vista. Al analizar el código, en la línea 721 del controlador `personas.js` se utilizaba una conversión de tipo inválida para Javascript: `const isMe = (int)m.persona_id === (int)personaId;` (sintaxis de casting heredada de lenguajes como PHP/C).
   * **Solución:** Se corrigió reemplazando la conversión por la función estándar de Javascript: `const isMe = parseInt(m.persona_id, 10) === parseInt(personaId, 10);`. Esto restauró la carga y funcionamiento total de la vista.
3. **Restablecimiento del acceso local (Login fallido):**
   * **Problema:** El hash almacenado para el usuario operador (`juan@esperanza.org`) en la base de datos no correspondía a la clave `martin123`.
   * **Solución:** Se corrió un script PHP para actualizar la columna `password_hash` del usuario en la base de datos con el hash correcto generado por `password_hash('martin123', PASSWORD_BCRYPT)`.
4. **Error al cargar vista de Personas en transiciones de navegación (Subvista persistente):**
   * **Problema:** Cada vez que el usuario ingresaba a la sección "Personas" después de haber visitado previamente el detalle de un ciudadano (subvista `detail`), la pantalla fallaba al cargar mostrando un error de conexión/ruteo general. Esto ocurría porque el estado de la subvista (`currentSubView = 'detail'`) persistía en la memoria de la SPA al ser cargado como módulo ES6, intentando volver a cargar el detalle con un ID de ciudadano nulo.
   * **Solución:** Se modificó la función inicial `render()` en [personas.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/personas.js) para limpiar y resetear las variables de navegación a sus valores por defecto (`currentSubView = 'list'`, `selectedPersonaId = null`) en cada nueva renderización, garantizando que el usuario siempre ingrese a la lista de ciudadanos sin requerir recargas físicas del navegador.

---

## 6. Sprint 3: Corrección de Estados (PUT) y Búsqueda Inteligente

### Cambios Realizados

1. **Parsee de Datos PUT/DELETE/PATCH:**
   * Modificamos [index.php](file:///d:/XAMPP/htdocs/crm_territorial/public/index.php) para interceptar globalmente las peticiones `PUT`, `DELETE` y `PATCH` con tipo de contenido `application/x-www-form-urlencoded`. Ahora, los parámetros en el cuerpo se decodifican y se inyectan en `$_POST`.
   * Esto resolvió el error *"El ID de estado es obligatorio y debe ser válido."* al actualizar el estado de gestiones o de usuarios.

2. **Búsqueda Inteligente en Base de Datos (Backend):**
   * Modificamos la función `listAll` en [PersonaRepository.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/PersonaRepository.php) para limpiar la cadena de búsqueda eliminando comas y puntos, separar la consulta en palabras clave individuales y aplicar filtros `LIKE` por cada palabra en las columnas `nombre`, `apellido` y `dni`.
   * Esto permite búsquedas insensibles al orden, la puntuación y los acentos en el listado de personas del backend.

3. **Búsqueda Inteligente en Frontend (Javascript):**
   * Implementamos la función helper `normalizeText(str)` en [gestiones.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/gestiones.js) y [territorio.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/territorio.js). Esta función limpia diacríticos, convierte a minúsculas y elimina comas y puntos.
   * Actualizamos el filtrado local del listado de gestiones y las sugerencias/búsquedas en el mapa territorial para usar la normalización de texto y dividir la búsqueda en palabras clave (order-independent).

4. **Integración de Información Electoral (Opcional):**
   * Agregamos soporte para registrar y mostrar la escuela, mesa y circuito de votación del ciudadano en la base de datos (columnas `escuela_votacion`, `mesa_votacion`, y `circuito_votacion`).
   * Modificamos [PersonaRepository.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/PersonaRepository.php) y [SocialController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Social/Infrastructure/SocialController.php) para persistir estos nuevos parámetros al crear o actualizar un ciudadano.
   * Diseñamos e inyectamos los campos de entrada opcionales en el formulario de alta y actualizamos la vista detallada ([personas.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/personas.js)) para pintar una sección dinámica premium de **Información Electoral** si el ciudadano posee dichos datos cargados.

### Verificación y Validación Realizadas
* **Actualización de Estado de Gestión:** Se modificó con éxito el estado de una asistencia a *"Resuelto"* en la vista de gestiones; se persistió de forma correcta en la base de datos y se actualizó la interfaz.
* **Búsquedas Inteligentes:** Se verificó que buscando `"maria perez"` (sin tilde y orden invertido) se encuentra `"Pérez, María"` en gestiones, y buscando `"fabricio sosa"` (sin coma) se localiza correctamente a `"SOSA, FABRICIO"` en el mapa territorial de manera inmediata.
* **Información Electoral en Ficha:** Registramos a un ciudadano de prueba ("Test Electoral") con Escuela: *"Escuela Primaria N 123"*, Mesa: *"456"* y Circuito: *"78"*. El sistema guardó correctamente los datos y, al acceder a la Ficha del Ciudadano, la sección se renderizó con total fidelidad.

---

## 7. Dashboard Inteligente (Inicio)

Hemos completado el desarrollo del **Dashboard Inteligente** en la pantalla de inicio, consolidando las métricas territoriales y sociales clave con un diseño premium y reactivo.

### Nuevas Características:
1. **API de Métricas Integradas (`/api/social/dashboard-kpis`):** Agregamos un endpoint robusto que agrupa de manera transaccional:
   * KPIs generales (votos totales, cobertura social, gestiones activas y resueltas).
   * Datos demográficos agregados (desglose por género y rangos de edad electoral).
   * Cobertura de asistencia clasificada por Circuito Electoral.
   * Ranking de tipologías de asistencia más solicitadas.
   * Registro histórico de los últimos 5 pedidos cargados en el sistema.
2. **Interfaz de Control Premium:**
   * **Tarjetas KPI**: Diseñadas con glassmorphism, micro-animaciones en hover y bordes de colores temáticos distintivos.
   * **Sección de Cobertura por Circuito**: Tabla con barras de progreso fluidas para visualizar rápidamente la asistencia en cada zona.
   * **Tipos de Ayuda**: Un ranking dinámico representado por barras de carga de color púrpura que indica cuáles son los pedidos más urgentes.
   * **Estructura Demográfica**: Panel de distribución horizontal que divide de forma proporcional los géneros (M, F, X) y una lista badgeada de rangos de edad.
   * **Historial de Solicitudes**: Un listado de solicitudes recientes mostrando DNI, nombre, tipo de pedido y etiquetas de estado dinámicas (Pendiente, En Proceso, Resuelto).

### Captura de Pantalla del Dashboard Inteligente:
![Smart Dashboard View](/c/Users/Martin/.gemini/antigravity-ide/brain/2437d537-769d-45c5-890c-395d8be36b25/dashboard_overview_1780678916152.png)

---

## 8. Sección de Configuración y Buscador de Asistencias Autocomplete

Hemos completado el desarrollo del panel de **Configuración** de la aplicación y la mejora en la carga de asistencias (gestiones) usando un buscador autocomplete dinámico.

### Nuevas Características:
1. **Base de Datos (`tipos_gestion`):**
   * Añadimos la columna `organizacion_id` (clave foránea a `organizaciones` con borrado en cascada) y la columna `descripcion` (VARCHAR 255) para soportar tipos de gestión específicos por tenant.
   * Los registros donde `organizacion_id IS NULL` se tratan como tipos de asistencia globales de solo lectura del sistema.
2. **Endpoints API de Configuración:**
   * Registramos el CRUD completo bajo `/api/social/tipos-gestion`:
     * `GET`: Lista los tipos de asistencia combinados (globales + propios de la organización).
     * `POST`: Crea un tipo de asistencia personalizado para la organización activa.
     * `PUT`: Actualiza la descripción del tipo de asistencia si es propiedad de la organización activa.
     * `DELETE`: Elimina el tipo de asistencia personalizado si pertenece a la organización activa.
3. **Vista de Configuración (`configuracion.js`):**
   * Vista de diseño premium estructurada en pestañas (Tipos de Gestión, Información de la Organización).
   * Tabla interactiva para la creación, edición y eliminación de tipos de asistencia locales con validaciones y toasts reactivos.
   * Agregada al menú de navegación (sidebar) en todas las vistas principales de la SPA.
4. **Autocomplete Dinámico en el Alta de Asistencia (`personas.js`):**
   * Reemplazamos la lista desplegable estática (`<select>`) del modal de agregar gestión en la ficha de personas por un buscador autocomplete dinámico.
   * Utiliza la librería de alertas `SweetAlert2` con un input de texto interactivo que consulta en tiempo real al servidor filtrando coincidencias de forma inteligente.
5. **Filtros Dinámicos en Gestiones (`gestiones.js`):**
   * El filtro superior por "Tipo de Asistencia" ahora recupera dinámicamente el catálogo unificado (global + tenant) desde el backend en lugar de utilizar valores predefinidos en duro.

### Captura de Pantalla del Catálogo de Configuración:
![Configuración de Tipos de Asistencia](/c/Users/Martin/.gemini/antigravity-ide/brain/2437d537-769d-45c5-890c-395d8be36b25/config_final_view_1780680385405.png)

### Video Demostrativo del Buscador Autocomplete:
![Autocomplete Demo](/c/Users/Martin/.gemini/antigravity-ide/brain/2437d537-769d-45c5-890c-395d8be36b25/configuracion_autocomplete_demo_1780679901974.webp)

---

## 9. Sprint 3: Sistema de Roles, Permisos y Gestión Avanzada de Usuarios (RBAC & Seguridad)

Hemos implementado de forma completa el **Sprint 3 (RBAC & Seguridad)**, logrando un control de accesos granular a nivel de servidor y cliente, y agregando las vistas de administración para organizaciones (SaaS) y gestión de roles/usuarios (Tenant).

### Arquitectura de Base de Datos y Backend (RBAC & Seguridad)
* **Actualización del Esquema SQL ([02_rbac_schema.sql](file:///d:/XAMPP/htdocs/crm_territorial/src/Shared/Infrastructure/Database/migrations/02_rbac_schema.sql)):**
  * Modificamos la tabla `roles` para añadir `descripcion` y `organizacion_id` (para soportar roles personalizados por organización).
  * Creamos la tabla de `permisos` (con permisos granulares como `personas.ver`, `personas.crear`, `usuarios.crear`, etc.) y la tabla de relación muchos a muchos `rol_permiso`.
  * Agregamos la columna `debe_cambiar_password TINYINT(1) DEFAULT 1` a `usuarios` para forzar a los usuarios a cambiar su contraseña provisoria al ingresar por primera vez.
* **Controladores y Repositorios:**
  * **[UserRepository.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Tenant/Infrastructure/UserRepository.php):** Carga los permisos del usuario mediante joins al iniciar sesión, implementa la actualización total de perfiles por parte del administrador y soporta la renovación/reseteo de contraseñas.
  * **[RolesRepository.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Tenant/Infrastructure/RolesRepository.php):** Gestor CRUD para roles personalizados del tenant, sincronizando permisos y protegiendo roles globales del sistema contra borrados o modificaciones accidentales.
  * **[AuthController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Auth/Infrastructure/AuthController.php):** Añadido el endpoint `POST /api/auth/change-password` para que el propio usuario cambie su clave temporal, y actualizados los payloads JSON de login/me para retornar el estado del flag y la lista de permisos del usuario.
* **Enrutamiento y Guardas Centrales ([index.php](file:///d:/XAMPP/htdocs/crm_territorial/public/index.php)):**
  * Diseñamos un interceptor de seguridad para usuarios que tengan `debe_cambiar_password = 1`, bloqueando cualquier petición API (excepto cambio de clave y logout).
  * Creamos una matriz de permisos requeridos por cada endpoint (por ej. crear persona requiere `personas.crear`, CRUD de roles requiere `roles.gestionar`). Los usuarios normales son evaluados contra sus permisos cargados en sesión, mientras que el **SuperAdmin** (`rol_id = 1`) posee bypass automático.

### Frontend SPA (AntiGravity Engine)
* **Enrutador con Guardas de Seguridad ([router.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/router.js)):**
  * **Intercepción por Clave Temporal:** Si el store detecta que el usuario tiene `debe_cambiar_password === 1`, el router renderiza una pantalla premium de cambio obligatorio de contraseña, bloqueando el resto de las vistas de la SPA.
  * **Filtros Dinámicos del Menú:** Se agregó la función `filterSidebarLinks()` que se ejecuta automáticamente tras renderizar cualquier vista, ocultando los enlaces a módulos que el usuario no tiene permisos de ver.
  * **Protección de Rutas (Guards):** Si un usuario intenta tipear manualmente una URL para la cual no tiene permisos (por ejemplo, `/usuarios` siendo operador), el router lo redirige de inmediato a la página de inicio (`/dashboard`).
* **Vista de SuperAdministrador ([superadmin.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/superadmin.js)):**
  * Panel global para el administrador de la plataforma SaaS (rol `SuperAdmin`).
  * Permite listar todas las organizaciones clientes, visualizando los datos y el estado de acceso de su **Administrador Principal**.
  * Permite crear nuevas organizaciones haciendo el CUIT y teléfono completamente opcionales, solicitando directamente los datos del Administrador de la organización (Nombre, Apellido, Email y Contraseña) para crearlos en una única transacción de base de datos junto con su sede inicial.
  * Habilita botones para suspender/rehabilitar la organización o alternar el estado de acceso del usuario administrador directamente de forma individual.
* **Panel de Control Tabular de Accesos ([usuarios.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/usuarios.js)):**
  * Estructurado en dos pestañas dinámicas con transiciones limpias:
    * **Pestaña Usuarios:** Listado de operadores y administradores. Permite dar de alta usuarios cargando roles dinámicos, editar sus datos personales, suspender/activar su acceso, y restablecer su contraseña (lo que marca `debe_cambiar_password = 1` obligándolo a cambiarla en su próximo inicio).
    * **Pestaña Roles y Permisos:** Listado de roles del sistema. Muestra roles globales (de solo lectura con badge "Global") y permite crear, editar o eliminar roles personalizados de la organización seleccionando individualmente sus permisos mediante checkboxes clasificados por categorías.

---

## 10. Cómo Probar el Sistema (Guía de Verificación)

### Credenciales de Prueba seeded en Base de Datos:
1. **Superadministrador (SaaS Global):**
   * **Usuario/Email:** `superadmin@system.org`
   * **Contraseña:** `superadmin123`
2. **Administrador de Organización (Fundación Esperanza):**
   * **Usuario/Email:** `admin@esperanza.org`
   * **Contraseña:** `admin123`
3. **Operador de Organización (Fundación Esperanza):**
   * **Usuario/Email:** `operador_test@esperanza.org`
   * **Contraseña:** `admin123`

### Pasos de Verificación:

1. **Flujo de Cambio Obligatorio de Contraseña (Primer Ingreso):**
   * Iniciá sesión como Administrador (`admin@esperanza.org` / `admin123`).
   * Al hacer login, el sistema detectará que requiere cambio de clave y te bloqueará en la vista **Actualizar Contraseña**.
   * Intentá escribir contraseñas que no coincidan o menores a 6 caracteres para validar las alertas premium.
   * Introducí la nueva contraseña y confirmá. Se guardará en el servidor, tu flag cambiará a `0` y serás redirigido automáticamente al **Dashboard**.

2. **Administración de Usuarios y Roles (Nivel Administrador):**
   * Ingresá a la sección **Usuarios** en la barra lateral.
   * En la pestaña **Roles y Permisos**, creá un nuevo rol, por ejemplo: `"Recepcionista Oficina"`, con descripción `"Atiende público y sólo ve personas"` y tildá únicamente los permisos `personas.ver` y `personas.crear` (dejando sin tildar gestiones, roles, usuarios, etc.).
   * En la pestaña **Usuarios**, hacé clic en **Registrar Usuario**. Completá los datos, seleccioná el rol creado `"Recepcionista Oficina"`, definí la contraseña temporal y registralo.
   * Modificá los datos de algún usuario existente haciendo clic en el botón de edición.
   * Hacé clic en el botón con forma de llave de cualquier usuario para restablecer su contraseña temporalmente.

3. **Restricción de Accesos en Tiempo Real (Nivel Operador):**
   * Cerrá sesión e iniciá sesión con el nuevo usuario Recepcionista que creaste.
   * Completá el cambio de contraseña obligatorio correspondiente al primer ingreso.
   * Observá la barra lateral: las secciones **Usuarios** y **Configuración** han desaparecido porque no posee los permisos `usuarios.ver` o `roles.gestionar`.
   * Intentá navegar ingresando `http://localhost/crm_territorial/usuarios` en la barra de direcciones del navegador. Verás que el router SPA intercepta la URL y te redirige de inmediato a `/dashboard` por falta de permisos.

4. **Panel de Control SaaS (Nivel SuperAdmin):**
   * Iniciá sesión con el usuario global `superadmin@system.org` / `superadmin123`.
   * Completá el cambio obligatorio de contraseña inicial.
   * Observá que, por ser SuperAdmin, el router te confina estrictamente a la sección de **Superadministración** (`/superadmin`), impidiéndote interactuar con las tablas internas del inquilino (Fundación Esperanza).
   * Registrá una nueva organización de prueba y editá el estado de la organización para habilitar o suspender su acceso al sistema en tiempo real.

---

## 11. Ajustes y Correcciones en Creación de Usuarios (Sede Dinámica y Filtrado de SuperAdmin)

Hemos resuelto dos fallos claves de usabilidad y seguridad dentro del panel de administración del Tenant al crear o editar usuarios:

1. **Sedes Dinámicas:** Se eliminó la opción harcodeada `Sede Central (value="1")` de los dropdowns de creación y edición. Ahora se consumen dinámicamente las sedes correspondientes al tenant activo desde el endpoint `/api/tenant/sedes`.
2. **Sede por Defecto:** Al abrir el modal de registro de usuario, el selector de sede preselecciona de forma automática la sede correspondiente al Administrador que realiza la acción (`user.sede_id`). Al abrir el modal de edición, se preselecciona la sede actual del usuario editado.
3. **Seguridad en Roles (Exclusión de SuperAdmin):** Tanto en la UI (JS) como en el backend (`UserRepository.php`), se bloqueó la asignación y visualización del rol de **SuperAdmin** (`rol_id = 1`) para evitar escalamiento de privilegios por parte de administradores de tenants.
4. **Codificación de Archivos (UTF-8 sin BOM):** Se convirtieron todos los archivos del código fuente (`.js`, `.css`, `.html`, `.php`) de codificación por defecto Windows/ANSI a UTF-8 sin BOM, solucionando definitivamente los problemas de visualización de acentos (á, é, í, ó, ú), eñes (ñ) y signos de exclamación/interrogación en el navegador.

---

## 12. Paginación Reutilizable y Autocompletado Predictivo (Sprint 5)

Hemos implementado mejoras críticas de performance y usabilidad para optimizar el manejo de grandes volúmenes de datos:

1. **Paginación Cliente Reutilizable:** Diseñamos el componente [`Pagination`](file:///d:/XAMPP/htdocs/crm_territorial/public/js/components/pagination.js) para paginar colecciones de datos del lado del cliente sin modificar los contratos REST API. Permite seleccionar tamaños de página de 10 (por defecto), 50, 100, 1000 o "Todos". Se integró con éxito en las tablas de:
   * **Configuración:** Tablas de *Tipos de Asistencia* y *Punteros Políticos*.
   * **Personas:** Listado general de ciudadanos.
   * **Gestiones:** Bandeja general de gestiones.
   * **Usuarios:** Tablas de *Usuarios* y *Roles*.
   * **SuperAdmin:** Panel global de *Organizaciones SaaS*.

2. **Autocompletado de Ciudadanos en Tiempo Real:** Reemplazamos el pesado selector estático de ciudadanos en el modal "Promover Ciudadano a Puntero" con un buscador predictivo que realiza peticiones asíncronas con debounce (demora inteligente) a la base de datos a medida que el usuario escribe, soportando búsquedas por nombre, apellido o DNI.

### Capturas y Pruebas Visuales:

* **Paginación en Tablas de Configuración:**
  ![Paginación de Asistencias](C:/Users/Martin/.gemini/antigravity-ide/brain/20b62101-4947-4a64-9a1e-941a3d9a8643/asistencias_pagination_1780880297174.png)

* **Autocompletado de Ciudadanos al buscar "sosa":**
  ![Resultados de Autocompletado](C:/Users/Martin/.gemini/antigravity-ide/brain/20b62101-4947-4a64-9a1e-941a3d9a8643/autocomplete_results_1780880412987.png)

* **Video de Demostración del Flujo Completo:**
  ![Grabación de Verificación](C:/Users/Martin/.gemini/antigravity-ide/brain/20b62101-4947-4a64-9a1e-941a3d9a8643/verify_pagination_search_1780880279057.webp)

---

## 13. Sprint 6: Nuevas Características e Integración de Asistente de IA (Gemini)

Hemos implementado por completo las mejoras de integración solicitadas:

1. **Selector de Permisos Premium**: En la sección de creación y edición de roles, rediseñamos los checkboxes a switches premium de vidrio esmerilado agrupados por módulos.
2. **Restablecimiento de Contraseñas desde Superadmin**: El superadministrador ahora puede cambiar la contraseña de cualquier administrador/usuario desde su panel de control con SweetAlert2.
3. **Punteros Políticos - Asignaciones Directas**: Desde la configuración de punteros, se pueden agregar votantes del padrón a cargo de un puntero específico con buscador autocomplete, y ver el listado de asociados para desvincularlos de forma atómica.
4. **Leyenda de Colores en el Mapa**: Implementamos un control de referencias flotante de Leaflet con fondo de vidrio oscuro en la esquina inferior derecha, y actualizamos los pines por prioridades (Verde: con gestiones; Amarillo: con puntero sin gestiones; Gris: otros).
5. **Agenda y Actividades - Autocomplete de Ciudadanos**: El título del módulo se renombró a "Agenda y Actividades" y se añadió la opción de asociar un ciudadano del padrón directamente al evento por medio de autocompletado en SweetAlert2.
6. **Pantalla de Inicio con Chat IA (Gemini)**:
   - Nueva ruta `/inicio` con saludo personalizado: "Hola, {nombre}. ¿En qué te puedo ayudar hoy?".
   - Panel de Chat Obsidian integrado con Gemini 1.5 Flash (y fallback local con estadísticas).
   - Sidebar interactivo que consume `/api/social/dashboard-kpis` mostrando estadísticas globales en tiempo real.
   - Modificados todos los sidebars de la SPA para incluir "Inicio" y renombrar el dashboard anterior a "Dashboard / Métricas".

### Pruebas de Funcionamiento:
- Ejecutamos `scratch/test_chat_ia.php` obteniendo la respuesta del asistente basada en estadísticas en formato JSON.
- Ejecutamos `scratch/test_superadmin_pwd.php` confirmando la actualización del hash de la contraseña y la asignación correcta del flag `debe_cambiar_password = 1`.

