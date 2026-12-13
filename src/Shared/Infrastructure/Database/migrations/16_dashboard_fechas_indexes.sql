-- Migración: 16_dashboard_fechas_indexes.sql
-- Ticket: DASH-01 / DASH-02 / DASH-03
-- Descripción: Agrega índices compuestos por (organizacion_id, fecha_*, persona_id)
--              en gestiones, visitas y entregas_beneficios para optimizar consultas
--              del dashboard por rango de fechas. Compatible con MariaDB 10.6+ y MySQL 8.0+.

-- 1. Índice en gestiones(organizacion_id, fecha_gestion, persona_id)
SET @idx_gestiones := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'gestiones'
      AND INDEX_NAME = 'idx_gestiones_org_fecha_persona'
);
SET @ddl := IF(
    @idx_gestiones = 0,
    'ALTER TABLE `gestiones` ADD INDEX `idx_gestiones_org_fecha_persona` (`organizacion_id`, `fecha_gestion`, `persona_id`)',
    'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Índice en visitas(organizacion_id, fecha_visita, persona_id)
SET @idx_visitas := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'visitas'
      AND INDEX_NAME = 'idx_visitas_org_fecha_persona'
);
SET @ddl := IF(
    @idx_visitas = 0,
    'ALTER TABLE `visitas` ADD INDEX `idx_visitas_org_fecha_persona` (`organizacion_id`, `fecha_visita`, `persona_id`)',
    'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3. Índice en entregas_beneficios(organizacion_id, fecha_entrega, persona_id)
SET @idx_entregas := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'entregas_beneficios'
      AND INDEX_NAME = 'idx_entregas_org_fecha_persona'
);
SET @ddl := IF(
    @idx_entregas = 0,
    'ALTER TABLE `entregas_beneficios` ADD INDEX `idx_entregas_org_fecha_persona` (`organizacion_id`, `fecha_entrega`, `persona_id`)',
    'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
