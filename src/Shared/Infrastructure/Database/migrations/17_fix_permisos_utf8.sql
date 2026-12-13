-- Migración: 17_fix_permisos_utf8.sql
-- Descripción: Corrige acentos y eñes corruptos (mojibake) en la tabla permisos.

SET NAMES utf8mb4;

UPDATE `permisos`
SET `descripcion` = 'Ver bandeja de gestiones y trámites', `categoria` = 'Gestiones'
WHERE `nombre` = 'gestiones.ver';

UPDATE `permisos`
SET `descripcion` = 'Ver listado de usuarios de la organización', `categoria` = 'Usuarios'
WHERE `nombre` = 'usuarios.ver';

UPDATE `permisos`
SET `descripcion` = 'Crear y administrar usuarios de la organización', `categoria` = 'Usuarios'
WHERE `nombre` = 'usuarios.crear';

UPDATE `permisos`
SET `descripcion` = 'Ver logs de auditoría de la organización', `categoria` = 'Auditoría'
WHERE `nombre` = 'auditoria.ver';

UPDATE `permisos`
SET `descripcion` = 'Administrar tipos de asistencia y parámetros de la organización', `categoria` = 'Configuración'
WHERE `nombre` = 'configuracion.gestionar';

UPDATE `permisos`
SET `descripcion` = 'Ver campañas, dashboards y comparativas', `categoria` = 'Campañas'
WHERE `nombre` = 'campanas.ver';

UPDATE `permisos`
SET `descripcion` = 'Crear, editar, eliminar campañas, objetivos, actividades y contactos', `categoria` = 'Campañas'
WHERE `nombre` = 'campanas.gestionar';

UPDATE `permisos`
SET `descripcion` = 'Usar el chat y los análisis asistidos por IA', `categoria` = 'Inteligencia Artificial'
WHERE `nombre` = 'ia.usar';
