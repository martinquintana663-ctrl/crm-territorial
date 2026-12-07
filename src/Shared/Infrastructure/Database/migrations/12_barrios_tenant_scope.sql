-- Migración: 12_barrios_tenant_scope.sql
-- Descripción: Agrega organizacion_id NULLABLE a barrios (patrón global/tenant como roles
--              y tipos_gestion) para aislar barrios creados por cada organización (SEC-MED-01).
--              Compatible con MariaDB 10.6+ y MySQL 8.0+.

SET @col_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'barrios'
      AND COLUMN_NAME = 'organizacion_id'
);

SET @ddl_col := IF(
    @col_exists = 0,
    'ALTER TABLE `barrios` ADD COLUMN `organizacion_id` INT(11) DEFAULT NULL AFTER `id`, ADD KEY `fk_barrios_organizacion` (`organizacion_id`), ADD CONSTRAINT `fk_barrios_organizacion` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE',
    'SELECT 1'
);

PREPARE stmt FROM @ddl_col;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
