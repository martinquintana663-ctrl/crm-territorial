-- Migración: 13_organizacion_modulos_plan.sql
-- Descripción: Agrega columna modulos_habilitados (JSON en TEXT) a organizaciones
--              para habilitar/deshabilitar vistas por organización desde SuperAdmin.
--              Compatible con MariaDB 10.6+ y MySQL 8.0+.

SET @col_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'organizaciones'
      AND COLUMN_NAME = 'modulos_habilitados'
);

SET @ddl := IF(
    @col_exists = 0,
    'ALTER TABLE `organizaciones` ADD COLUMN `modulos_habilitados` TEXT DEFAULT NULL AFTER `plan_id`',
    'SELECT 1'
);

PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
