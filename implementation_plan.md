# Plan de Implementación: CRM Territorial y Gestión Social Multi-Organización (SaaS)

Este plan describe la arquitectura y la estrategia de desarrollo para la Versión 1.0 del **CRM Territorial y Gestión Social SaaS**. Se prioriza la seguridad en la separación de datos (multi-tenancy), la auditabilidad de las operaciones y la modularidad tanto en el backend (PHP 8.3) como en el frontend (Vanilla JS/CSS, optimizado para AntiGravity).

---

## User Review Required

> [!IMPORTANT]
> **Estrategia Crítica de Seguridad (Multi-tenancy):**
> Para garantizar que un operador jamás acceda a datos de otra organización, implementaremos un patrón **Tenant Context** en la capa de datos. En lugar de confiar en que cada programador recuerde agregar `WHERE organizacion_id = ?` en cada consulta manual, encapsularemos esto en un `BaseRepository` y un `QueryBuilder` personalizado que obtenga dinámicamente el `organizacion_id` del contexto del usuario autenticado.

> [!WARNING]
> **Gestión de Archivos:**
> Los archivos adjuntos (DNI, certificados, etc.) se guardarán en un directorio del sistema de archivos del servidor VPS, organizado por `organizacion_id` para aislamiento físico, y solo guardaremos la ruta relativa cifrada o un hash único en la base de datos MySQL. Esto evita colisiones de nombres y accesos cruzados.

---

## Open Questions

> [!IMPORTANT]
> **¿Usaremos un Router de terceros ligero (como AltoRouter o FastRoute) instalado vía Composer, o preferís un Router personalizado nativo en PHP puro para mantener cero dependencias externas?**
> *Recomendación del Arquitecto:* Usar Composer con `fast-route` y un contenedor de DI mínimo (como `PHP-DI`) para no reinventar la rueda y garantizar un ruteo rápido y seguro, manteniendo la arquitectura limpia y profesional.

---

## 1. Arquitectura del Sistema (Backend PHP 8.3)

Aplicaremos una **Arquitectura de Capas Limpia (Hexagonal Lite)** para asegurar desacoplamiento, mantenibilidad y escalabilidad.

### Capas del Backend
```
src/
├── Shared/                     # Código compartido transversal
│   ├── Domain/                 # Excepciones comunes, interfaces base
│   └── Infrastructure/         # Base de Datos (PDO), Router, Contenedor DI, Seguridad (JWT/Session)
└── Modules/                    # Módulos del Dominio (Screaming Architecture)
    ├── Auth/                   # Login, Roles, Permisos
    ├── Tenant/                 # Organizaciones, Sedes, Usuarios
    ├── Social/                 # Personas, Familias, Beneficios, Entregas, Gestiones
    └── Territory/              # Domicilios, Barrios, Referentes, Visitas
```

Cada módulo tendrá internamente:
* `Domain`: Entidades y Reglas de Negocio.
* `Application`: Casos de Uso (ej: `CrearPersona`, `RegistrarVisita`).
* `Infrastructure`: Controladores API, Repositorios específicos (consultas SQL PDO).

### Arquitectura de Multi-tenancy
1. **Resolución del Tenant:** El backend intercepta cada petición a través de un Middleware de Autenticación.
2. **Contexto Global:** Se extrae el `organizacion_id` del token JWT/Sesión y se registra en una clase estática o servicio scoped `TenantContext`.
3. **Filtro Automático:** El `BaseRepository` inyecta automáticamente el filtro `organizacion_id` en todas las consultas SELECT, UPDATE y DELETE, y lo asigna en los INSERT.

---

## 2. Estructura de Base de Datos (MySQL 8)

Diseño robusto con integridad referencial, índices para optimización de consultas de tenants y soporte para auditoría.

```sql
-- 1. ORGANIZACIONES (Tenant raíz)
CREATE TABLE organizaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    cuit VARCHAR(20) UNIQUE NOT NULL,
    telefono VARCHAR(50),
    email VARCHAR(100) UNIQUE NOT NULL,
    direccion VARCHAR(255),
    estado ENUM('activo', 'inactivo', 'suspendido') DEFAULT 'activo',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. SEDES
CREATE TABLE sedes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    direccion VARCHAR(255),
    telefono VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    INDEX idx_sede_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. ROLES (Estáticos)
CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL, -- 'SuperAdmin', 'Administrador', 'Coordinador', 'Operador'
    descripcion VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. USUARIOS
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    sede_id INT NULL,
    rol_id INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    estado ENUM('activo', 'inactivo') DEFAULT 'activo',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (sede_id) REFERENCES sedes(id) ON DELETE SET NULL,
    FOREIGN KEY (rol_id) REFERENCES roles(id),
    INDEX idx_usuario_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. BARRIOS (Compartido territorialmente)
CREATE TABLE barrios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    localidad VARCHAR(100) NOT NULL,
    provincia VARCHAR(100) DEFAULT 'Tucumán'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. DOMICILIOS
CREATE TABLE domicilios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    calle VARCHAR(150) NOT NULL,
    numero VARCHAR(20),
    barrio_id INT NOT NULL,
    localidad VARCHAR(100) NOT NULL,
    latitud DECIMAL(10, 8) NULL,
    longitud DECIMAL(11, 8) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (barrio_id) REFERENCES barrios(id),
    INDEX idx_domicilio_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. PERSONAS
CREATE TABLE personas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    dni VARCHAR(20) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    telefono VARCHAR(50),
    fecha_nacimiento DATE,
    sexo ENUM('M', 'F', 'Otro') NOT NULL,
    domicilio_id INT NULL,
    observaciones TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (domicilio_id) REFERENCES domicilios(id) ON DELETE SET NULL,
    UNIQUE KEY uq_dni_org (organizacion_id, dni), -- DNI único DENTRO de la organización
    INDEX idx_persona_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. FAMILIAS
CREATE TABLE familias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    nombre VARCHAR(150) NOT NULL, -- Ej: "Familia Gómez Pérez"
    observaciones TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    INDEX idx_familia_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. FAMILIA_PERSONA (Relación)
CREATE TABLE familia_persona (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    familia_id INT NOT NULL,
    persona_id INT NOT NULL,
    parentesco VARCHAR(50) NOT NULL, -- 'Padre', 'Madre', 'Hijo/a', 'Abuelo/a', 'Otro'
    es_jefe_hogar TINYINT(1) DEFAULT 0,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (familia_id) REFERENCES familias(id) ON DELETE CASCADE,
    FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE CASCADE,
    UNIQUE KEY uq_fam_pers (organizacion_id, familia_id, persona_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. TIPOS_GESTION (Paramétrica por Org + Global)
CREATE TABLE tipos_gestion (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    descripcion VARCHAR(255),
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    UNIQUE KEY uq_tipogest_org (organizacion_id, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. ESTADOS_GESTION (Estáticos)
CREATE TABLE estados_gestion (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL -- 'Pendiente', 'En Proceso', 'Resuelto'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. GESTIONES
CREATE TABLE gestiones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    persona_id INT NOT NULL,
    tipo_gestion_id INT NOT NULL,
    estado_gestion_id INT NOT NULL,
    descripcion TEXT NOT NULL,
    usuario_responsable_id INT NULL,
    fecha_solicitud DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE CASCADE,
    FOREIGN KEY (tipo_gestion_id) REFERENCES tipos_gestion(id),
    FOREIGN KEY (estado_gestion_id) REFERENCES estados_gestion(id),
    FOREIGN KEY (usuario_responsable_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_gestiones_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. BENEFICIOS
CREATE TABLE beneficios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    stock INT DEFAULT NULL, -- NULL para ilimitados o controlables
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    UNIQUE KEY uq_beneficios_org (organizacion_id, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. ENTREGAS_BENEFICIOS
CREATE TABLE entregas_beneficios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    beneficio_id INT NOT NULL,
    persona_id INT NOT NULL,
    usuario_id INT NOT NULL, -- Quién lo entrega (auditoría)
    cantidad INT DEFAULT 1,
    fecha_entrega TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    observaciones TEXT,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (beneficio_id) REFERENCES beneficios(id),
    FOREIGN KEY (persona_id) REFERENCES personas(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    INDEX idx_entregas_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. REFERENTES
CREATE TABLE referentes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    telefono VARCHAR(50),
    email VARCHAR(100),
    tipo VARCHAR(50) NOT NULL, -- 'Referente Barrial', 'Promotor Social', 'Coordinador Territorial'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    INDEX idx_referentes_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. REFERENTE_PERSONA
CREATE TABLE referente_persona (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    referente_id INT NOT NULL,
    persona_id INT NOT NULL,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (referente_id) REFERENCES referentes(id) ON DELETE CASCADE,
    FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE CASCADE,
    UNIQUE KEY uq_ref_pers (organizacion_id, referente_id, persona_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. TIPOS_VISITA (Estáticos)
CREATE TABLE tipos_visita (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) UNIQUE NOT NULL -- 'Seguimiento', 'Encuesta', 'Relevamiento', 'Entrega de beneficio'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. VISITAS
CREATE TABLE visitas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    persona_id INT NOT NULL,
    usuario_id INT NOT NULL, -- Quién realiza la visita
    referente_id INT NULL,
    tipo_visita_id INT NOT NULL,
    observaciones TEXT NOT NULL,
    fecha_visita TIMESTAMP NOT NULL,
    latitud DECIMAL(10, 8) NULL,
    longitud DECIMAL(11, 8) NULL,
    resultado VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (referente_id) REFERENCES referentes(id) ON DELETE SET NULL,
    FOREIGN KEY (tipo_visita_id) REFERENCES tipos_visita(id),
    INDEX idx_visitas_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. NOTAS_PERSONA
CREATE TABLE notas_persona (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    persona_id INT NOT NULL,
    usuario_id INT NOT NULL,
    nota TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    INDEX idx_notas_org (organizacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. ETIQUETAS
CREATE TABLE etiquetas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    nombre VARCHAR(50) NOT NULL,
    color VARCHAR(10) DEFAULT '#cccccc', -- Hexadecimal para UI
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    UNIQUE KEY uq_etiquetas_org (organizacion_id, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. PERSONA_ETIQUETA
CREATE TABLE persona_etiqueta (
    organizacion_id INT NOT NULL,
    persona_id INT NOT NULL,
    etiqueta_id INT NOT NULL,
    PRIMARY KEY (persona_id, etiqueta_id),
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE CASCADE,
    FOREIGN KEY (etiqueta_id) REFERENCES etiquetas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. ARCHIVOS
CREATE TABLE archivos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    entidad_tipo ENUM('persona', 'gestion', 'visita') NOT NULL,
    entidad_id INT NOT NULL,
    nombre_original VARCHAR(255) NOT NULL,
    ruta_almacenamiento VARCHAR(500) NOT NULL,
    tamanio INT NOT NULL,
    tipo_mimo VARCHAR(100) NOT NULL,
    usuario_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    INDEX idx_archivos_entidad (organizacion_id, entidad_tipo, entidad_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. AUDITORIA
CREATE TABLE auditoria (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NULL, -- NULL para eventos globales como Login Fallido o acciones de SuperAdmin
    usuario_id INT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip VARCHAR(45) NOT NULL,
    endpoint VARCHAR(255) NOT NULL,
    metodo VARCHAR(10) NOT NULL,
    accion_categoria ENUM('login', 'consulta', 'alta', 'modificacion', 'eliminacion', 'exportacion') NOT NULL,
    detalles TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 3. Catálogo de Endpoints REST API

El formato de las respuestas será estrictamente JSON: `{ "success": true/false, "data": ... o "error": ... }`.
Todas las rutas de la API (excepto `/api/auth/login`) requieren Cookie de sesión activa.

### Autenticación (`/api/auth`)
* `POST /api/auth/login` -> Autenticación de usuarios. Retorna el perfil, rol y almacena sesión segura.
* `POST /api/auth/logout` -> Destrucción de la sesión.
* `GET /api/auth/me` -> Obtener datos del usuario logueado en tiempo real.

### SuperAdmin (`/api/superadmin`)
* `GET /api/superadmin/organizaciones` -> Listar todas las organizaciones del SaaS.
* `POST /api/superadmin/organizaciones` -> Crear nueva organización.
* `PUT /api/superadmin/organizaciones/{id}` -> Modificar datos de suscripción/estado.
* `GET /api/superadmin/metricas` -> Resumen global del SaaS para facturación.

### Administrador / Organización (`/api/tenant`)
* `GET /api/tenant/sedes` -> Sedes de la organización.
* `POST /api/tenant/sedes` -> Crear sede.
* `GET /api/tenant/usuarios` -> Usuarios de la organización.
* `POST /api/tenant/usuarios` -> Crear usuario.
* `PUT /api/tenant/usuarios/{id}` -> Cambiar estado o rol de un usuario.

### Personas y Familias (`/api/social`)
* `GET /api/social/personas` -> Obtiene personas filtradas por organización y filtros dinámicos (barrio, etiqueta, edad).
* `POST /api/social/personas` -> Registrar nueva persona y su domicilio (atómico).
* `GET /api/social/personas/{id}` -> Detalle de persona (incluye etiquetas, notas y familiares).
* `PUT /api/social/personas/{id}` -> Actualizar ficha de persona.
* `GET /api/social/familias` -> Listado de agrupaciones familiares.
* `POST /api/social/familias` -> Crear grupo familiar e integrar miembros.

### Beneficios y Gestiones (`/api/benefits` y `/api/gestiones`)
* `GET /api/benefits` -> Catálogo de beneficios disponibles.
* `POST /api/benefits` -> Crear beneficio (módulo alimentario, medicamentos, etc.).
* `GET /api/benefits/entregas` -> Historial de beneficios entregados.
* `POST /api/benefits/entregas` -> Registrar nueva entrega (descuenta stock si corresponde, audita operario).
* `GET /api/gestiones` -> Listado de solicitudes de asistencia.
* `POST /api/gestiones` -> Alta de gestión (medicamento, pensión, etc.) asociada a una persona.
* `PUT /api/gestiones/{id}/estado` -> Cambiar estado de gestión (Pendiente -> En Proceso -> Resuelto).

### Visitas y Referentes (`/api/territory`)
* `GET /api/territory/referentes` -> Listado de referentes territoriales.
* `POST /api/territory/referentes` -> Crear referente.
* `GET /api/territory/visitas` -> Listado de visitas.
* `POST /api/territory/visitas` -> Registrar visita territorial con coordenadas GPS y adjunto si corresponde.

### Auditoría y Archivos (`/api/audit` y `/api/files`)
* `GET /api/audit` -> Ver log de auditoría (solo accesible para Rol Administrador y SuperAdmin).
* `POST /api/files/upload` -> Subir archivo asociado a entidad.
* `GET /api/files/download/{id}` -> Descargar archivo validando que pertenezca a la misma organización del usuario.

---

## 4. Frontend Estructural (AntiGravity Single Page Engine)

Para evitar la complejidad de frameworks pesados pero mantener una interfaz premium tipo Single Page Application (SPA), diseñamos un cargador dinámico de vistas usando Vanilla JS moderno (ES6 modules).

### Estructura de Carpetas Frontend
```
public/
├── index.html                  # Punto de entrada único
├── css/
│   ├── index.css               # Diseño base (paleta de colores HSL, tipografía, reset)
│   ├── components.css          # Estilos premium reutilizables (glassmorphism, botones, tablas)
│   └── views.css               # Estilos específicos de vistas
└── js/
    ├── app.js                  # Inicialización y Router SPA
    ├── router.js               # Enrutador cliente (URLs limpias con History API)
    ├── store.js                # Estado global básico (Usuario logueado, Organización activa)
    ├── components/             # Componentes reusables (Modales, Navbar, Toast)
    └── views/                  # Vistas dinámicas
        ├── dashboard.js
        ├── login.js
        ├── personas/
        │   ├── lista.js
        │   └── detalle.js
        ├── gestiones.js
        └── auditoria.js
```

---

## 5. Cronograma y Orden de Implementación

Desarrollo estructurado en **4 Sprints Incrementales**:

### Sprint 3: Gestión Social, Beneficios & Operatividad Territorial - [COMPLETADO]
* **Objetivos:** CRUD de Demandas (Gestiones) general y por persona, actualización de estados de asistencia en tiempo real, creación y administración de usuarios/operadores de la organización.
* **Estado:** 100% Funcional y verificado.

### Sprint 4: Dashboard Inteligente & Configuración - [COMPLETADO]
* **Objetivos:** Dashboard interactivo con KPIs de cobertura, demografía, filtros por circuito, listado de asistencias y panel de configuración de tipos de asistencia locales/globales.
* **Estado:** 100% Funcional y verificado.

### Sprint 5: Paginación Reutilizable & Autocompletado Predictivo - [COMPLETADO]
* **Objetivos:** Componente de paginación en el cliente para grandes tablas, y autocompletado en modales de alta para optimizar la carga de datos.
* **Estado:** 100% Funcional y verificado.

### Sprint 6: Nuevas Características e Integración de Asistente de IA (Gemini) - [COMPLETADO]
* **Objetivos:** Selector de permisos premium, agenda interactiva con autocomplete, mapa Leaflet con leyenda de prioridad de colores, chat de IA integrado en inicio para consultas analíticas de padrón y gestiones.
* **Estado:** 100% Funcional y verificado.

### Sprint 8: Agenda Interactiva Avanzada y Privacidad - [NUEVO - EN PLANIFICACIÓN]
* **Objetivos:** Permitir registrar visitas/reuniones directamente desde el detalle de la gestión y que se reflejen en la agenda. El calendario debe soportar horarios específicos. Los eventos mostrarán con qué ciudadano y qué usuario es la reunión. Privacidad estricta: los usuarios regulares (Operadores) solo podrán ver sus propios eventos, mientras que los Administradores verán toda la agenda.

---

## 6. Cambios Propuestos (Incluyendo Sprint 7 y 8)

### Base de Datos
#### Modificación en tabla `agenda_eventos`
* Agregar columna `usuario_id` (`INT NULL`) referenciando a `usuarios(id)`. Esto permitirá saber a qué usuario está asignada la visita/reunión.

### Backend PHP 8.3

#### [MODIFY] [EventRepository.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Agenda/Infrastructure/EventRepository.php)
* Modificar `listByTenant()` para recibir el `$currentUser`. Si el rol del usuario no es Administrador ni SuperAdmin, agregar `AND e.usuario_id = ?` para restringir la visibilidad.
* Actualizar `create()` y `update()` para guardar el `usuario_id` enviado desde el frontend.
* Ajustar la consulta SELECT para hacer JOIN con `usuarios` y obtener el nombre del usuario asignado.

#### [MODIFY] [AgendaController.php](file:///d:/XAMPP/htdocs/crm_territorial/src/Modules/Agenda/Infrastructure/AgendaController.php)
* Actualizar validaciones para procesar y enviar el `usuario_id` al repositorio.

### Frontend SPA JS/CSS

#### [MODIFY] [gestion-detalle.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/gestion-detalle.js)
* Integrar un botón de **"Agendar Visita/Reunión"** que abra un modal.
* El modal debe incluir un selector de `datetime-local` para definir fecha y **horario**.
* Incluir un selector de Usuario (si el creador tiene permisos) o asignar automáticamente al usuario logueado.
* Al guardar, disparar la creación en `/api/agenda/eventos` vinculando automáticamente el `gestion_id` y `persona_id`.

#### [MODIFY] [agenda.js](file:///d:/XAMPP/htdocs/crm_territorial/public/js/views/agenda.js)
* Asegurar que la librería de calendario (FullCalendar u otra) renderice los eventos con sus horarios (timeGrid).
* Mostrar en el título o tooltip del evento: `"Reunión de [Nombre Usuario] con [Nombre Persona]"`.
* Los usuarios no administradores no verán los eventos de otros, cumpliendo la regla de privacidad del backend.

---

## 7. Plan de Verificación y Calidad

### Pruebas de Funcionamiento Manual
1. **Línea de Tiempo y Creación de Notas/Visitas:**
   - Ingresar al detalle de una persona de prueba.
   - Presionar "Registrar Nota", agregar un comentario, y verificar que aparezca inmediatamente como el hito más reciente.
   - Presionar "Registrar Visita", seleccionar tipo y resultado, y verificar que se agregue a la línea de tiempo.
2. **Tablero Kanban Drag & Drop:**
   - Ir a la sección "Gestiones" y cambiar a la vista "Tablero".
   - Arrastrar un ticket de la columna "Pendiente" a "En Proceso" y verificar que se actualice la base de datos (y lance un toast exitoso).
3. **Agenda y Privacidad (NUEVO):**
   - Agendar una visita desde el detalle de la gestión asignando un horario.
   - Ir a la Agenda y verificar que el evento aparezca en la hora correcta con el texto "Reunión de X con Y".
   - Iniciar sesión con un usuario "Operador" y verificar que no pueda ver los eventos asignados a los "Administradores".
4. **Mensajes de WhatsApp:**
   - Hacer clic en el botón de WhatsApp de una gestión y verificar que redirija al dominio oficial.



