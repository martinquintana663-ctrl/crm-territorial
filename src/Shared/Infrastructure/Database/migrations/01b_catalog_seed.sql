-- ============================================================================
-- CRM Territorial — Production-Safe Catalog Seed
-- ============================================================================
-- Populates mandatory global lookup tables (roles, permisos, rol_permiso,
-- estados_gestion, tipos_visita, tipos_gestion) with NO demo organizations
-- and NO default user passwords.
--
-- Safe to import on a fresh Hostinger production database right after
-- 01_base_schema.sql, and safe to re-run (idempotent).
-- ============================================================================

SET NAMES utf8mb4;

-- 1. Global system roles (organizacion_id = NULL)
INSERT INTO roles (id, nombre, descripcion, organizacion_id) VALUES
(1, 'SuperAdmin', 'Administrador global de la plataforma SaaS', NULL),
(2, 'Administrador', 'Administrador general de la organización', NULL),
(3, 'Coordinador', 'Coordinador territorial y de equipo', NULL),
(4, 'Operador', 'Operador de carga y seguimiento territorial', NULL)
ON DUPLICATE KEY UPDATE
    nombre = VALUES(nombre),
    descripcion = VALUES(descripcion);

-- 2. Base RBAC permissions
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
(10, 'auditoria.ver', 'Ver logs de auditoría de la organización', 'Auditoría'),
(11, 'configuracion.gestionar', 'Administrar tipos de asistencia y parámetros de la organización', 'Configuración'),
(12, 'encuestas.ver', 'Ver encuestas, resultados e importaciones', 'Encuestas'),
(13, 'encuestas.gestionar', 'Crear, editar, eliminar e importar encuestas', 'Encuestas'),
(14, 'campanas.ver', 'Ver campañas, dashboards y comparativas', 'Campañas'),
(15, 'campanas.gestionar', 'Crear, editar, eliminar campañas, objetivos, actividades y contactos', 'Campañas'),
(16, 'agenda.ver', 'Ver eventos de agenda', 'Agenda'),
(17, 'agenda.gestionar', 'Crear, editar y eliminar eventos de agenda', 'Agenda'),
(18, 'ia.usar', 'Usar el chat y los análisis asistidos por IA', 'Inteligencia Artificial')
ON DUPLICATE KEY UPDATE
    descripcion = VALUES(descripcion),
    categoria = VALUES(categoria);

-- 3. Default role-permission assignments
INSERT IGNORE INTO rol_permiso (rol_id, permiso_id)
SELECT 2, id FROM permisos;

INSERT IGNORE INTO rol_permiso (rol_id, permiso_id)
SELECT 3, id FROM permisos
WHERE nombre IN (
    'personas.ver', 'personas.crear', 'gestiones.ver', 'gestiones.crear', 'gestiones.estado', 'usuarios.ver',
    'encuestas.ver', 'encuestas.gestionar', 'campanas.ver', 'campanas.gestionar', 'agenda.ver', 'agenda.gestionar', 'ia.usar'
);

INSERT IGNORE INTO rol_permiso (rol_id, permiso_id)
SELECT 4, id FROM permisos
WHERE nombre IN (
    'personas.ver', 'personas.crear', 'gestiones.ver', 'gestiones.crear', 'gestiones.estado',
    'encuestas.ver', 'campanas.ver', 'agenda.ver', 'agenda.gestionar', 'ia.usar'
);

-- 4. Visit types
INSERT INTO tipos_visita (id, nombre) VALUES
(1, 'Seguimiento'),
(2, 'Encuesta'),
(3, 'Relevamiento'),
(4, 'Entrega de beneficio')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

-- 5. Case statuses (estados_gestion)
INSERT INTO estados_gestion (id, nombre) VALUES
(1, 'Pendiente'),
(2, 'En Proceso'),
(3, 'Resuelto')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

-- 6. Global assistance types (organizacion_id = NULL)
INSERT INTO tipos_gestion (id, organizacion_id, nombre, descripcion, plantilla_nota_pedido) VALUES
(1, NULL, 'Medicamentos', 'Solicitud de medicamentos con receta', 'Solicita provisión de medicamentos según receta médica adjunta.'),
(2, NULL, 'Asistencia Alimentaria', 'Entrega de módulos o bolsones alimentarios', NULL),
(3, NULL, 'Turnos Médicos', 'Gestión de turnos y derivaciones de salud', NULL),
(4, NULL, 'Asesoramiento / Trámites', 'Orientación en trámites administrativos y sociales', NULL)
ON DUPLICATE KEY UPDATE
    nombre = VALUES(nombre),
    descripcion = VALUES(descripcion),
    plantilla_nota_pedido = VALUES(plantilla_nota_pedido);
