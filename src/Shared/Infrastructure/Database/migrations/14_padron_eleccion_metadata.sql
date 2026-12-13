-- Migración: 14_padron_eleccion_metadata.sql
-- Ticket: HIST-01
-- Descripción: Agrega metadata de elección (nombre_eleccion, fecha_eleccion, es_vigente)
--              a padrones_importaciones e indexa por (organizacion_id, es_vigente).
--              Compatible con MariaDB 10.6+ y MySQL 8.0+.

-- 1. Columna nombre_eleccion
SET @col_nombre_eleccion := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'padrones_importaciones'
      AND COLUMN_NAME = 'nombre_eleccion'
);

SET @ddl := IF(
    @col_nombre_eleccion = 0,
    'ALTER TABLE `padrones_importaciones` ADD COLUMN `nombre_eleccion` VARCHAR(150) DEFAULT NULL AFTER `localidad`',
    'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Columna fecha_eleccion
SET @col_fecha_eleccion := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'padrones_importaciones'
      AND COLUMN_NAME = 'fecha_eleccion'
);

SET @ddl := IF(
    @col_fecha_eleccion = 0,
    'ALTER TABLE `padrones_importaciones` ADD COLUMN `fecha_eleccion` DATE DEFAULT NULL AFTER `nombre_eleccion`',
    'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3. Columna es_vigente (0 por defecto; solo el último padrón completado por org/localidad queda vigente)
SET @col_es_vigente := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'padrones_importaciones'
      AND COLUMN_NAME = 'es_vigente'
);

SET @ddl := IF(
    @col_es_vigente = 0,
    'ALTER TABLE `padrones_importaciones` ADD COLUMN `es_vigente` TINYINT(1) NOT NULL DEFAULT 0 AFTER `estado`',
    'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 4. Índice para consultar rápidamente el padrón vigente por organización
SET @idx_vigente := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'padrones_importaciones'
      AND INDEX_NAME = 'idx_padrones_org_vigente'
);

SET @ddl := IF(
    @idx_vigente = 0,
    'ALTER TABLE `padrones_importaciones` ADD INDEX `idx_padrones_org_vigente` (`organizacion_id`, `es_vigente`)',
    'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 5. Backfill idempotente: si aún no hay ningún padrón marcado como vigente,
--    marcar como vigente el último lote completado de cada (organizacion_id, localidad).
UPDATE `padrones_importaciones` pi
INNER JOIN (
    SELECT MAX(id) AS latest_id
    FROM `padrones_importaciones`
    WHERE `estado` = 'completado'
    GROUP BY `organizacion_id`, LOWER(TRIM(`localidad`))
) latest ON pi.id = latest.latest_id
SET pi.`es_vigente` = 1
WHERE NOT EXISTS (
    SELECT 1
    FROM (SELECT id FROM `padrones_importaciones` WHERE `es_vigente` = 1 LIMIT 1) existing_vigente
);
