-- Migración: 10_rbac_extended_permissions.sql
-- Descripción: Agrega permisos granulares para Configuración, Encuestas, Campañas,
--              Agenda e IA (SEC-MED-01) y realiza backfill idempotente en roles
--              del sistema y roles personalizados existentes.

INSERT IGNORE INTO `permisos` (`nombre`, `descripcion`, `categoria`) VALUES
('configuracion.gestionar', 'Administrar tipos de asistencia y parámetros de la organización', 'Configuración'),
('encuestas.ver', 'Ver encuestas, resultados e importaciones', 'Encuestas'),
('encuestas.gestionar', 'Crear, editar, eliminar e importar encuestas', 'Encuestas'),
('campanas.ver', 'Ver campañas, dashboards y comparativas', 'Campañas'),
('campanas.gestionar', 'Crear, editar, eliminar campañas, objetivos, actividades y contactos', 'Campañas'),
('agenda.ver', 'Ver eventos de agenda', 'Agenda'),
('agenda.gestionar', 'Crear, editar y eliminar eventos de agenda', 'Agenda'),
('ia.usar', 'Usar el chat y los análisis asistidos por IA', 'Inteligencia Artificial');

-- Rol 2 (Administrador): todos los permisos
INSERT IGNORE INTO `rol_permiso` (`rol_id`, `permiso_id`)
SELECT 2, p.id FROM `permisos` p;

-- Rol 3 (Coordinador): Encuestas, Campañas, Agenda e IA (sin configuracion.gestionar)
INSERT IGNORE INTO `rol_permiso` (`rol_id`, `permiso_id`)
SELECT 3, p.id FROM `permisos` p
WHERE p.nombre IN (
    'encuestas.ver', 'encuestas.gestionar',
    'campanas.ver', 'campanas.gestionar',
    'agenda.ver', 'agenda.gestionar',
    'ia.usar'
);

-- Rol 4 (Operador): lectura de encuestas/campañas, uso de agenda e IA
INSERT IGNORE INTO `rol_permiso` (`rol_id`, `permiso_id`)
SELECT 4, p.id FROM `permisos` p
WHERE p.nombre IN (
    'encuestas.ver',
    'campanas.ver',
    'agenda.ver', 'agenda.gestionar',
    'ia.usar'
);

-- Roles personalizados existentes: backfill proporcional para no romper accesos previos
INSERT IGNORE INTO `rol_permiso` (`rol_id`, `permiso_id`)
SELECT DISTINCT r.id, p_new.id
FROM `roles` r
INNER JOIN `rol_permiso` rp ON rp.rol_id = r.id
INNER JOIN `permisos` p_old ON p_old.id = rp.permiso_id
INNER JOIN `permisos` p_new ON p_new.nombre = 'configuracion.gestionar'
WHERE r.organizacion_id IS NOT NULL
  AND p_old.nombre = 'roles.gestionar';

INSERT IGNORE INTO `rol_permiso` (`rol_id`, `permiso_id`)
SELECT DISTINCT r.id, p_new.id
FROM `roles` r
INNER JOIN `rol_permiso` rp ON rp.rol_id = r.id
INNER JOIN `permisos` p_old ON p_old.id = rp.permiso_id
INNER JOIN `permisos` p_new ON p_new.nombre IN ('encuestas.ver', 'campanas.ver', 'agenda.ver', 'ia.usar')
WHERE r.organizacion_id IS NOT NULL
  AND p_old.nombre = 'personas.ver';

INSERT IGNORE INTO `rol_permiso` (`rol_id`, `permiso_id`)
SELECT DISTINCT r.id, p_new.id
FROM `roles` r
INNER JOIN `rol_permiso` rp ON rp.rol_id = r.id
INNER JOIN `permisos` p_old ON p_old.id = rp.permiso_id
INNER JOIN `permisos` p_new ON p_new.nombre IN ('encuestas.gestionar', 'campanas.gestionar', 'agenda.gestionar')
WHERE r.organizacion_id IS NOT NULL
  AND p_old.nombre = 'personas.crear';
