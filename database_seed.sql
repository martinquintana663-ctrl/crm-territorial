-- DEV-ONLY SEED DATA FOR CRM TERRITORIAL (Compatible with migrations/01_base_schema.sql)
-- WARNING: Do NOT import this file into production (contains known dev password 'admin123').
-- For production installs, import migrations/01_base_schema.sql + migrations/01b_catalog_seed.sql instead.

SET NAMES utf8mb4;

-- 1. Roles globales del sistema (organizacion_id = NULL)
INSERT INTO roles (id, nombre, descripcion, organizacion_id) VALUES
(1, 'SuperAdmin', 'Administrador global de la plataforma SaaS', NULL),
(2, 'Administrador', 'Administrador general de la organización', NULL),
(3, 'Coordinador', 'Coordinador territorial y de equipo', NULL),
(4, 'Operador', 'Operador de carga y seguimiento territorial', NULL)
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), descripcion = VALUES(descripcion);

-- 2. Permisos base RBAC
INSERT INTO permisos (id, nombre, descripcion, categoria) VALUES
(1, 'personas.ver', 'Ver listado y ficha detallada de ciudadanos', 'Personas'),
(2, 'personas.crear', 'Registrar nuevos ciudadanos', 'Personas'),
(3, 'personas.eliminar', 'Eliminar ciudadanos del sistema', 'Personas'),
(4, 'gestiones.ver', 'Ver bandeja de gestiones y trámites', 'Gestiones'),
(5, 'gestiones.crear', 'Registrar nuevas asistencias o gestiones', 'Gestiones'),
(6, 'gestiones.estado', 'Cambiar estado de las gestiones', 'Gestiones'),
(7, 'usuarios.ver', 'Ver listado de usuarios de la organización', 'Usuarios'),
(8, 'usuarios.crear', 'Crear y administrar usuarios de la organización', 'Usuarios'),
(9, 'roles.gestionar', 'Crear, editar y eliminar roles y permisos', 'Roles'),
(10, 'auditoria.ver', 'Ver logs de auditoría de la organización', 'Auditoría')
ON DUPLICATE KEY UPDATE descripcion = VALUES(descripcion), categoria = VALUES(categoria);

-- 3. Asignación de permisos por rol (rol_permiso)
-- Administrador (rol_id = 2): todos los permisos
INSERT IGNORE INTO rol_permiso (rol_id, permiso_id)
SELECT 2, id FROM permisos;

-- Coordinador (rol_id = 3): personas, gestiones y vista de usuarios
INSERT IGNORE INTO rol_permiso (rol_id, permiso_id)
SELECT 3, id FROM permisos
WHERE nombre IN ('personas.ver', 'personas.crear', 'gestiones.ver', 'gestiones.crear', 'gestiones.estado', 'usuarios.ver');

-- Operador (rol_id = 4): carga y seguimiento de personas y gestiones
INSERT IGNORE INTO rol_permiso (rol_id, permiso_id)
SELECT 4, id FROM permisos
WHERE nombre IN ('personas.ver', 'personas.crear', 'gestiones.ver', 'gestiones.crear', 'gestiones.estado');

-- 4. Organizaciones (plan_id = 3 Elite e ia_daily_limit = 15 para habilitar todos los módulos en pruebas)
INSERT INTO organizaciones (id, nombre, cuit, telefono, email, direccion, estado, plan_id, ia_daily_limit, gemini_api_key)
VALUES (1, 'Fundación Esperanza', '30-12345678-9', '3814556677', 'contacto@esperanza.org', 'Av. Sarmiento 123', 'activo', 3, 15, NULL)
ON DUPLICATE KEY UPDATE
    nombre = VALUES(nombre),
    cuit = VALUES(cuit),
    plan_id = VALUES(plan_id),
    ia_daily_limit = VALUES(ia_daily_limit);

-- 5. Sedes
INSERT INTO sedes (id, organizacion_id, nombre, direccion, telefono)
VALUES (1, 1, 'Sede Central', 'Av. Sarmiento 123', '3814556677')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), direccion = VALUES(direccion);

-- 6. Usuarios semilla (Password: 'admin123', debe_cambiar_password = 0 para acceso directo)
INSERT INTO usuarios (id, organizacion_id, sede_id, rol_id, nombre, apellido, usuario, email, password_hash, debe_cambiar_password, estado) VALUES
(1, 1, 1, 2, 'Martín', 'Administrador', 'admin', 'admin@esperanza.org', '$2y$10$9/sc3cIP1VgQInFI3I3PyufoDxYy/l1qulf0QMrmg53ZOIC7ii6zi', 0, 'activo'),
(2, 1, 1, 4, 'Juan', 'Operador', 'juan', 'juan@esperanza.org', '$2y$10$9/sc3cIP1VgQInFI3I3PyufoDxYy/l1qulf0QMrmg53ZOIC7ii6zi', 0, 'activo'),
(3, 1, 1, 1, 'Sistema', 'SuperAdmin', 'superadmin', 'superadmin@crm.org', '$2y$10$9/sc3cIP1VgQInFI3I3PyufoDxYy/l1qulf0QMrmg53ZOIC7ii6zi', 0, 'activo')
ON DUPLICATE KEY UPDATE
    usuario = VALUES(usuario),
    email = VALUES(email),
    password_hash = VALUES(password_hash),
    debe_cambiar_password = VALUES(debe_cambiar_password),
    estado = VALUES(estado);

-- 7. Catálogo de Barrios
INSERT INTO barrios (id, nombre, localidad) VALUES
(1, 'Barrio Norte', 'San Miguel de Tucumán'),
(2, 'Barrio Sur', 'San Miguel de Tucumán'),
(3, 'Centro', 'San Miguel de Tucumán'),
(4, 'Yerba Buena', 'Yerba Buena'),
(5, 'Aguilares Centro', 'Aguilares')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), localidad = VALUES(localidad);

-- 8. Tipos de Visita
INSERT INTO tipos_visita (id, nombre) VALUES
(1, 'Seguimiento'),
(2, 'Encuesta'),
(3, 'Relevamiento'),
(4, 'Entrega de beneficio')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

-- 9. Estados de Gestión
INSERT INTO estados_gestion (id, nombre) VALUES
(1, 'Pendiente'),
(2, 'En Proceso'),
(3, 'Resuelto')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

-- 10. Tipos de Gestión globales (organizacion_id = NULL)
INSERT INTO tipos_gestion (id, organizacion_id, nombre, descripcion, plantilla_nota_pedido) VALUES
(1, NULL, 'Medicamentos', 'Solicitud de medicamentos con receta', 'Solicita provisión de medicamentos según receta médica adjunta.'),
(2, NULL, 'Asistencia Alimentaria', 'Entrega de módulos o bolsones alimentarios', NULL),
(3, NULL, 'Turnos Médicos', 'Gestión de turnos y derivaciones de salud', NULL),
(4, NULL, 'Asesoramiento / Trámites', 'Orientación en trámites administrativos y sociales', NULL)
ON DUPLICATE KEY UPDATE
    nombre = VALUES(nombre),
    descripcion = VALUES(descripcion),
    plantilla_nota_pedido = VALUES(plantilla_nota_pedido);
