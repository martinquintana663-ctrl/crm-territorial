-- Migración: 09_padron_sync_inteligente.sql
-- Descripción: Agrega historial de importaciones de padrón, detección de bajas,
--              normalización de DNI y protección de domicilios editados manualmente.

-- 1. Tabla de lotes/versiones de padrón importados
CREATE TABLE IF NOT EXISTS padrones_importaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    usuario_id INT NULL,
    nombre_archivo VARCHAR(255) NOT NULL,
    localidad VARCHAR(150) NOT NULL,
    alcance ENUM('localidad', 'parcial') NOT NULL DEFAULT 'localidad',
    sobreescribir_domicilios TINYINT(1) NOT NULL DEFAULT 0,
    total_filas INT NOT NULL DEFAULT 0,
    importados INT NOT NULL DEFAULT 0,
    actualizados INT NOT NULL DEFAULT 0,
    domicilios_protegidos INT NOT NULL DEFAULT 0,
    bajas INT NOT NULL DEFAULT 0,
    errores INT NOT NULL DEFAULT 0,
    estado ENUM('en_proceso', 'completado', 'error') NOT NULL DEFAULT 'en_proceso',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMP NULL DEFAULT NULL,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_padrones_org_fecha (organizacion_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Columnas de sincronización inteligente en personas
ALTER TABLE personas
    ADD COLUMN dni_normalizado VARCHAR(20) NULL AFTER dni,
    ADD COLUMN estado_padron ENUM('activo', 'baja_padron', 'manual') NOT NULL DEFAULT 'manual' AFTER origen,
    ADD COLUMN ultimo_padron_id INT NULL AFTER estado_padron,
    ADD INDEX idx_personas_dni_norm (organizacion_id, dni_normalizado),
    ADD INDEX idx_personas_estado_padron (organizacion_id, estado_padron),
    ADD CONSTRAINT fk_personas_ultimo_padron FOREIGN KEY (ultimo_padron_id) REFERENCES padrones_importaciones(id) ON DELETE SET NULL;

-- Backfill de personas existentes
UPDATE personas
SET
    dni_normalizado = CASE
        WHEN REGEXP_REPLACE(COALESCE(dni, ''), '[^0-9]', '') = '' THEN NULL
        ELSE COALESCE(NULLIF(TRIM(LEADING '0' FROM REGEXP_REPLACE(dni, '[^0-9]', '')), ''), '0')
    END,
    estado_padron = CASE
        WHEN origen = 'padron' THEN 'activo'
        ELSE 'manual'
    END;

-- 3. Protección de domicilios editados manualmente
ALTER TABLE domicilios
    ADD COLUMN origen ENUM('sistema', 'padron') NOT NULL DEFAULT 'sistema' AFTER longitud,
    ADD COLUMN editado_manual TINYINT(1) NOT NULL DEFAULT 0 AFTER origen;

-- Backfill de domicilios existentes según el origen de la persona
UPDATE domicilios d
INNER JOIN personas p ON d.persona_id = p.id
SET
    d.origen = CASE WHEN p.origen = 'padron' THEN 'padron' ELSE 'sistema' END,
    d.editado_manual = CASE WHEN p.origen = 'padron' THEN 0 ELSE 1 END;

-- 4. Vigencia de escuelas de votación
ALTER TABLE escuelas_votacion
    ADD COLUMN activa TINYINT(1) NOT NULL DEFAULT 1 AFTER longitud;
