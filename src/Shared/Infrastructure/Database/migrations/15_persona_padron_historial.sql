-- Migración: 15_persona_padron_historial.sql
-- Ticket: HIST-02
-- Descripción: Crea la tabla histórica persona_padron_historial para versionar
--              circuito, escuela, mesa y estado electoral de cada persona por padrón,
--              e incluye backfill idempotente desde personas.
--              Compatible con MariaDB 10.6+ y MySQL 8.0+.

-- 1. Tabla histórica de pertenencia al padrón por elector
CREATE TABLE IF NOT EXISTS `persona_padron_historial` (
    `id` BIGINT(20) NOT NULL AUTO_INCREMENT,
    `organizacion_id` INT(11) NOT NULL,
    `persona_id` INT(11) NOT NULL,
    `padron_importacion_id` INT(11) DEFAULT NULL,
    `circuito_votacion` VARCHAR(50) DEFAULT NULL,
    `escuela_votacion` VARCHAR(255) DEFAULT NULL,
    `mesa_votacion` VARCHAR(50) DEFAULT NULL,
    `estado_en_padron` ENUM('activo', 'baja_padron') NOT NULL DEFAULT 'activo',
    `vigente_desde` DATETIME NOT NULL,
    `vigente_hasta` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_pph_org_persona_vigencia` (`organizacion_id`, `persona_id`, `vigente_desde`, `vigente_hasta`),
    INDEX `idx_pph_org_vigencia` (`organizacion_id`, `vigente_desde`, `vigente_hasta`),
    INDEX `idx_pph_org_padron` (`organizacion_id`, `padron_importacion_id`),
    INDEX `idx_pph_persona` (`persona_id`),
    CONSTRAINT `fk_pph_organizacion`
        FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_pph_persona`
        FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_pph_padron_importacion`
        FOREIGN KEY (`padron_importacion_id`) REFERENCES `padrones_importaciones` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Backfill idempotente desde los electores actuales en personas
INSERT INTO `persona_padron_historial` (
    `organizacion_id`,
    `persona_id`,
    `padron_importacion_id`,
    `circuito_votacion`,
    `escuela_votacion`,
    `mesa_votacion`,
    `estado_en_padron`,
    `vigente_desde`,
    `vigente_hasta`
)
SELECT
    p.`organizacion_id`,
    p.`id`,
    pi.`id`,
    p.`circuito_votacion`,
    p.`escuela_votacion`,
    p.`mesa_votacion`,
    CASE
        WHEN p.`estado_padron` = 'baja_padron' THEN 'baja_padron'
        ELSE 'activo'
    END AS `estado_en_padron`,
    CASE
        WHEN p.`estado_padron` = 'baja_padron' THEN COALESCE(p.`updated_at`, pi.`finished_at`, pi.`created_at`, p.`created_at`, NOW())
        ELSE COALESCE(pi.`finished_at`, pi.`created_at`, p.`created_at`, NOW())
    END AS `vigente_desde`,
    NULL AS `vigente_hasta`
FROM `personas` p
LEFT JOIN `padrones_importaciones` pi
    ON pi.`id` = p.`ultimo_padron_id`
    AND pi.`organizacion_id` = p.`organizacion_id`
WHERE (
        p.`origen` = 'padron'
        OR p.`estado_padron` IN ('activo', 'baja_padron')
        OR p.`ultimo_padron_id` IS NOT NULL
        OR p.`circuito_votacion` IS NOT NULL
        OR p.`escuela_votacion` IS NOT NULL
        OR p.`mesa_votacion` IS NOT NULL
    )
    AND NOT EXISTS (
        SELECT 1
        FROM `persona_padron_historial` pph
        WHERE pph.`persona_id` = p.`id`
    );
