-- Migración: 11_session_revocation.sql
-- Descripción: Agrega columna session_version en usuarios para revocación inmediata
--              de sesiones activas (SEC-MED-02). Compatible con MariaDB 10.6+ y MySQL 8.0+.

SET @col_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'usuarios'
      AND COLUMN_NAME = 'session_version'
);

SET @ddl := IF(
    @col_exists = 0,
    'ALTER TABLE `usuarios` ADD COLUMN `session_version` INT UNSIGNED NOT NULL DEFAULT 1 AFTER `estado`',
    'SELECT 1'
);

PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
