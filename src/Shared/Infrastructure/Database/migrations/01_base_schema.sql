-- ============================================================================
-- CRM Territorial — Canonical Base Schema (Fresh Install)
-- ============================================================================
-- Consolidated InnoDB / utf8mb4_unicode_ci schema covering all 44 tables
-- (equivalent to legacy migrations 02..09 plus untracked runtime tables).
-- Compatible with Hostinger Shared Hosting (MariaDB 10.6+/10.11 & MySQL 8.0+).
--
-- Fresh install order (phpMyAdmin / MySQL CLI):
--   1. Import this file: 01_base_schema.sql
--   2. Import production catalog seed: 01b_catalog_seed.sql
--   3. Do NOT run legacy migrations 02_..09_ on top of this file.
--      Future incremental migrations start at 10_*.sql.
-- ============================================================================

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
-- Table: organizaciones
CREATE TABLE IF NOT EXISTS `organizaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cuit` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `direccion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` enum('activo','suspendido') COLLATE utf8mb4_unicode_ci DEFAULT 'activo',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `plan_id` tinyint(1) unsigned NOT NULL DEFAULT 1 COMMENT '1=Starter 2=Profesional 3=Elite',
  `ia_daily_limit` smallint(5) unsigned NOT NULL DEFAULT 0 COMMENT '0=IA deshabilitada',
  `gemini_api_key` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Key propia de la org (cifrada), NULL=usa key global',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: barrios
CREATE TABLE IF NOT EXISTS `barrios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) DEFAULT NULL,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `localidad` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_barrios_organizacion` (`organizacion_id`),
  CONSTRAINT `fk_barrios_organizacion` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: estados_gestion
CREATE TABLE IF NOT EXISTS `estados_gestion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: tipos_visita
CREATE TABLE IF NOT EXISTS `tipos_visita` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: permisos
CREATE TABLE IF NOT EXISTS `permisos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `categoria` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: sedes
CREATE TABLE IF NOT EXISTS `sedes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `nombre` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `direccion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `organizacion_id` (`organizacion_id`),
  CONSTRAINT `sedes_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: roles
CREATE TABLE IF NOT EXISTS `roles` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `organizacion_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`),
  KEY `fk_roles_organizacion` (`organizacion_id`),
  CONSTRAINT `fk_roles_organizacion` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: rol_permiso
CREATE TABLE IF NOT EXISTS `rol_permiso` (
  `rol_id` int(11) NOT NULL,
  `permiso_id` int(11) NOT NULL,
  PRIMARY KEY (`rol_id`,`permiso_id`),
  KEY `permiso_id` (`permiso_id`),
  CONSTRAINT `rol_permiso_ibfk_1` FOREIGN KEY (`rol_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `rol_permiso_ibfk_2` FOREIGN KEY (`permiso_id`) REFERENCES `permisos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: usuarios
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `sede_id` int(11) DEFAULT NULL,
  `rol_id` int(11) NOT NULL,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `apellido` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `usuario` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `debe_cambiar_password` tinyint(1) DEFAULT 1,
  `estado` enum('activo','inactivo') COLLATE utf8mb4_unicode_ci DEFAULT 'activo',
  `session_version` int(10) unsigned NOT NULL DEFAULT 1,
  `ultimo_acceso` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `usuario` (`usuario`),
  KEY `fk_usuario_organizacion` (`organizacion_id`),
  KEY `fk_usuario_sede` (`sede_id`),
  KEY `fk_usuario_rol` (`rol_id`),
  CONSTRAINT `fk_usuario_organizacion` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`),
  CONSTRAINT `fk_usuario_rol` FOREIGN KEY (`rol_id`) REFERENCES `roles` (`id`),
  CONSTRAINT `fk_usuario_sede` FOREIGN KEY (`sede_id`) REFERENCES `sedes` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: tipos_gestion
CREATE TABLE IF NOT EXISTS `tipos_gestion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) DEFAULT NULL,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `plantilla_nota_pedido` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_tipos_gestion_org` (`organizacion_id`),
  CONSTRAINT `fk_tipos_gestion_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: auditoria
CREATE TABLE IF NOT EXISTS `auditoria` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `usuario_id` int(11) DEFAULT NULL,
  `accion` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tabla_afectada` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `registro_id` bigint(20) DEFAULT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ip` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_auditoria_org` (`organizacion_id`),
  KEY `fk_auditoria_usuario` (`usuario_id`),
  CONSTRAINT `fk_auditoria_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`),
  CONSTRAINT `fk_auditoria_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: ia_usage_diario
CREATE TABLE IF NOT EXISTS `ia_usage_diario` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `fecha` date NOT NULL,
  `requests_hoy` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_usuario_fecha` (`usuario_id`,`fecha`),
  KEY `fk_ia_org` (`organizacion_id`),
  CONSTRAINT `fk_ia_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ia_user` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: padrones_importaciones
CREATE TABLE IF NOT EXISTS `padrones_importaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `usuario_id` int(11) DEFAULT NULL,
  `nombre_archivo` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `localidad` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `alcance` enum('localidad','parcial') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'localidad',
  `sobreescribir_domicilios` tinyint(1) NOT NULL DEFAULT 0,
  `total_filas` int(11) NOT NULL DEFAULT 0,
  `importados` int(11) NOT NULL DEFAULT 0,
  `actualizados` int(11) NOT NULL DEFAULT 0,
  `domicilios_protegidos` int(11) NOT NULL DEFAULT 0,
  `bajas` int(11) NOT NULL DEFAULT 0,
  `errores` int(11) NOT NULL DEFAULT 0,
  `estado` enum('en_proceso','completado','error') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'en_proceso',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `finished_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `usuario_id` (`usuario_id`),
  KEY `idx_padrones_org_fecha` (`organizacion_id`,`created_at`),
  CONSTRAINT `padrones_importaciones_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `padrones_importaciones_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: escuelas_votacion
CREATE TABLE IF NOT EXISTS `escuelas_votacion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `nombre` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `direccion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `localidad` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `latitud` decimal(10,8) DEFAULT NULL,
  `longitud` decimal(11,8) DEFAULT NULL,
  `activa` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_org_escuela` (`organizacion_id`,`nombre`,`localidad`),
  CONSTRAINT `escuelas_votacion_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: personas
CREATE TABLE IF NOT EXISTS `personas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `dni` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `dni_normalizado` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `apellido` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_nacimiento` date DEFAULT NULL,
  `sexo` enum('M','F','X') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `observaciones` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `escuela_votacion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mesa_votacion` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `circuito_votacion` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `es_puntero` tinyint(1) DEFAULT 0,
  `puntero_id` int(11) DEFAULT NULL,
  `origen` enum('sistema','padron') COLLATE utf8mb4_unicode_ci DEFAULT 'sistema',
  `estado_padron` enum('activo','baja_padron','manual') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'manual',
  `ultimo_padron_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_dni` (`dni`),
  KEY `idx_apellido` (`apellido`),
  KEY `idx_nombre` (`nombre`),
  KEY `idx_personas_puntero` (`puntero_id`),
  KEY `idx_personas_dni_norm` (`organizacion_id`,`dni_normalizado`),
  KEY `idx_personas_estado_padron` (`organizacion_id`,`estado_padron`),
  KEY `fk_personas_ultimo_padron` (`ultimo_padron_id`),
  CONSTRAINT `fk_persona_organizacion` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`),
  CONSTRAINT `fk_personas_puntero` FOREIGN KEY (`puntero_id`) REFERENCES `personas` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_personas_ultimo_padron` FOREIGN KEY (`ultimo_padron_id`) REFERENCES `padrones_importaciones` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: domicilios
CREATE TABLE IF NOT EXISTS `domicilios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `persona_id` int(11) NOT NULL,
  `calle` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `numero` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `barrio_id` int(11) DEFAULT NULL,
  `localidad` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitud` decimal(10,8) DEFAULT NULL,
  `longitud` decimal(11,8) DEFAULT NULL,
  `origen` enum('sistema','padron') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'sistema',
  `editado_manual` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_domicilio_persona` (`persona_id`),
  KEY `fk_domicilio_barrio` (`barrio_id`),
  CONSTRAINT `fk_domicilio_barrio` FOREIGN KEY (`barrio_id`) REFERENCES `barrios` (`id`),
  CONSTRAINT `fk_domicilio_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: familias
CREATE TABLE IF NOT EXISTS `familias` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `nombre_familia` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_familia_organizacion` (`organizacion_id`),
  CONSTRAINT `fk_familia_organizacion` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: familia_persona
CREATE TABLE IF NOT EXISTS `familia_persona` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `familia_id` int(11) NOT NULL,
  `persona_id` int(11) NOT NULL,
  `parentesco` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_fp_familia` (`familia_id`),
  KEY `fk_fp_persona` (`persona_id`),
  CONSTRAINT `fk_fp_familia` FOREIGN KEY (`familia_id`) REFERENCES `familias` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_fp_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: etiquetas
CREATE TABLE IF NOT EXISTS `etiquetas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_etiqueta_org` (`organizacion_id`),
  CONSTRAINT `fk_etiqueta_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: persona_etiqueta
CREATE TABLE IF NOT EXISTS `persona_etiqueta` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `persona_id` int(11) NOT NULL,
  `etiqueta_id` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_pe_persona` (`persona_id`),
  KEY `fk_pe_etiqueta` (`etiqueta_id`),
  CONSTRAINT `fk_pe_etiqueta` FOREIGN KEY (`etiqueta_id`) REFERENCES `etiquetas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pe_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: beneficios
CREATE TABLE IF NOT EXISTS `beneficios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `nombre` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_beneficio_organizacion` (`organizacion_id`),
  CONSTRAINT `fk_beneficio_organizacion` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: entregas_beneficios
CREATE TABLE IF NOT EXISTS `entregas_beneficios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `persona_id` int(11) NOT NULL,
  `beneficio_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `observacion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_entrega` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_entrega_org` (`organizacion_id`),
  KEY `fk_entrega_persona` (`persona_id`),
  KEY `fk_entrega_beneficio` (`beneficio_id`),
  KEY `fk_entrega_usuario` (`usuario_id`),
  CONSTRAINT `fk_entrega_beneficio` FOREIGN KEY (`beneficio_id`) REFERENCES `beneficios` (`id`),
  CONSTRAINT `fk_entrega_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`),
  CONSTRAINT `fk_entrega_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`),
  CONSTRAINT `fk_entrega_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: referentes
CREATE TABLE IF NOT EXISTS `referentes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `apellido` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `telefono` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `barrio_id` int(11) DEFAULT NULL,
  `observaciones` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` enum('activo','inactivo') COLLATE utf8mb4_unicode_ci DEFAULT 'activo',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_referente_org` (`organizacion_id`),
  KEY `fk_referente_barrio` (`barrio_id`),
  CONSTRAINT `fk_referente_barrio` FOREIGN KEY (`barrio_id`) REFERENCES `barrios` (`id`),
  CONSTRAINT `fk_referente_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: referente_persona
CREATE TABLE IF NOT EXISTS `referente_persona` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `referente_id` int(11) NOT NULL,
  `persona_id` int(11) NOT NULL,
  `fecha_asignacion` datetime DEFAULT current_timestamp(),
  `observaciones` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_rp_referente` (`referente_id`),
  KEY `fk_rp_persona` (`persona_id`),
  CONSTRAINT `fk_rp_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rp_referente` FOREIGN KEY (`referente_id`) REFERENCES `referentes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: notas_persona
CREATE TABLE IF NOT EXISTS `notas_persona` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `persona_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `nota` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_nota_org` (`organizacion_id`),
  KEY `fk_nota_persona` (`persona_id`),
  KEY `fk_nota_usuario` (`usuario_id`),
  CONSTRAINT `fk_nota_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`),
  CONSTRAINT `fk_nota_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`),
  CONSTRAINT `fk_nota_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: visitas
CREATE TABLE IF NOT EXISTS `visitas` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `persona_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `referente_id` int(11) DEFAULT NULL,
  `fecha_visita` datetime DEFAULT current_timestamp(),
  `observacion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitud` decimal(10,8) DEFAULT NULL,
  `longitud` decimal(11,8) DEFAULT NULL,
  `resultado` enum('contactado','ausente','rechazado','reprogramar') COLLATE utf8mb4_unicode_ci DEFAULT 'contactado',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `tipo_visita_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_visita_org` (`organizacion_id`),
  KEY `fk_visita_persona` (`persona_id`),
  KEY `fk_visita_usuario` (`usuario_id`),
  KEY `fk_visita_referente` (`referente_id`),
  KEY `fk_visita_tipo` (`tipo_visita_id`),
  CONSTRAINT `fk_visita_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`),
  CONSTRAINT `fk_visita_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`),
  CONSTRAINT `fk_visita_referente` FOREIGN KEY (`referente_id`) REFERENCES `referentes` (`id`),
  CONSTRAINT `fk_visita_tipo` FOREIGN KEY (`tipo_visita_id`) REFERENCES `tipos_visita` (`id`),
  CONSTRAINT `fk_visita_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: archivos
CREATE TABLE IF NOT EXISTS `archivos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `persona_id` int(11) NOT NULL,
  `nombre_archivo` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ruta` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tipo` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_subida` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_archivo_org` (`organizacion_id`),
  KEY `fk_archivo_persona` (`persona_id`),
  CONSTRAINT `fk_archivo_org` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`),
  CONSTRAINT `fk_archivo_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: gestiones
CREATE TABLE IF NOT EXISTS `gestiones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `persona_id` int(11) NOT NULL,
  `tipo_gestion_id` int(11) NOT NULL,
  `estado_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_gestion` datetime DEFAULT current_timestamp(),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_gestion_organizacion` (`organizacion_id`),
  KEY `fk_gestion_persona` (`persona_id`),
  KEY `fk_gestion_tipo` (`tipo_gestion_id`),
  KEY `fk_gestion_estado` (`estado_id`),
  KEY `fk_gestion_usuario` (`usuario_id`),
  CONSTRAINT `fk_gestion_estado` FOREIGN KEY (`estado_id`) REFERENCES `estados_gestion` (`id`),
  CONSTRAINT `fk_gestion_organizacion` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`),
  CONSTRAINT `fk_gestion_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`),
  CONSTRAINT `fk_gestion_tipo` FOREIGN KEY (`tipo_gestion_id`) REFERENCES `tipos_gestion` (`id`),
  CONSTRAINT `fk_gestion_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: notas_gestion
CREATE TABLE IF NOT EXISTS `notas_gestion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `gestion_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `nota` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `gestion_id` (`gestion_id`),
  KEY `usuario_id` (`usuario_id`),
  KEY `idx_notas_gestion_org` (`organizacion_id`,`gestion_id`),
  CONSTRAINT `notas_gestion_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `notas_gestion_ibfk_2` FOREIGN KEY (`gestion_id`) REFERENCES `gestiones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `notas_gestion_ibfk_3` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: archivos_gestion
CREATE TABLE IF NOT EXISTS `archivos_gestion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `gestion_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `nombre_original` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ruta_almacenamiento` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tamanio` int(11) NOT NULL,
  `tipo_mime` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `gestion_id` (`gestion_id`),
  KEY `usuario_id` (`usuario_id`),
  KEY `idx_archivos_gestion_org` (`organizacion_id`,`gestion_id`),
  CONSTRAINT `archivos_gestion_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `archivos_gestion_ibfk_2` FOREIGN KEY (`gestion_id`) REFERENCES `gestiones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `archivos_gestion_ibfk_3` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: agenda_eventos
CREATE TABLE IF NOT EXISTS `agenda_eventos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `titulo` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_hora` datetime NOT NULL,
  `tipo` enum('reunion','recordatorio','gestion','otro') COLLATE utf8mb4_unicode_ci DEFAULT 'reunion',
  `gestion_id` int(11) DEFAULT NULL,
  `usuario_id` int(11) DEFAULT NULL,
  `persona_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `gestion_id` (`gestion_id`),
  KEY `idx_agenda_org` (`organizacion_id`),
  KEY `idx_agenda_fecha` (`fecha_hora`),
  KEY `fk_agenda_persona` (`persona_id`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `agenda_eventos_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `agenda_eventos_ibfk_2` FOREIGN KEY (`gestion_id`) REFERENCES `gestiones` (`id`) ON DELETE SET NULL,
  CONSTRAINT `agenda_eventos_ibfk_3` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_agenda_persona` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: encuestas
CREATE TABLE IF NOT EXISTS `encuestas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `titulo` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` enum('borrador','activa','finalizada','archivada') COLLATE utf8mb4_unicode_ci DEFAULT 'borrador',
  `fecha_inicio` date DEFAULT NULL,
  `fecha_fin` date DEFAULT NULL,
  `usuario_id` int(11) NOT NULL,
  `campana_id` int(11) DEFAULT NULL,
  `anonima` tinyint(1) DEFAULT 1,
  `limitar_respuestas` tinyint(1) DEFAULT 1,
  `observaciones` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `organizacion_id` (`organizacion_id`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `encuestas_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `encuestas_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: preguntas_encuesta
CREATE TABLE IF NOT EXISTS `preguntas_encuesta` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `encuesta_id` int(11) NOT NULL,
  `tipo` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pregunta` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `orden` int(11) DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `encuesta_id` (`encuesta_id`),
  CONSTRAINT `preguntas_encuesta_ibfk_1` FOREIGN KEY (`encuesta_id`) REFERENCES `encuestas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: opciones_pregunta
CREATE TABLE IF NOT EXISTS `opciones_pregunta` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `pregunta_id` int(11) NOT NULL,
  `opcion` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `orden` int(11) DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `pregunta_id` (`pregunta_id`),
  CONSTRAINT `opciones_pregunta_ibfk_1` FOREIGN KEY (`pregunta_id`) REFERENCES `preguntas_encuesta` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: respuestas_encuesta
CREATE TABLE IF NOT EXISTS `respuestas_encuesta` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `encuesta_id` int(11) NOT NULL,
  `organizacion_id` int(11) NOT NULL,
  `persona_id` int(11) DEFAULT NULL,
  `nombre` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `dni` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitud` decimal(10,8) DEFAULT NULL,
  `longitud` decimal(11,8) DEFAULT NULL,
  `encuestador_id` int(11) DEFAULT NULL,
  `offline` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `encuesta_id` (`encuesta_id`),
  KEY `organizacion_id` (`organizacion_id`),
  KEY `persona_id` (`persona_id`),
  KEY `encuestador_id` (`encuestador_id`),
  CONSTRAINT `respuestas_encuesta_ibfk_1` FOREIGN KEY (`encuesta_id`) REFERENCES `encuestas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `respuestas_encuesta_ibfk_2` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `respuestas_encuesta_ibfk_3` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`) ON DELETE SET NULL,
  CONSTRAINT `respuestas_encuesta_ibfk_4` FOREIGN KEY (`encuestador_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: respuestas_detalle
CREATE TABLE IF NOT EXISTS `respuestas_detalle` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `respuesta_id` int(11) NOT NULL,
  `pregunta_id` int(11) NOT NULL,
  `opcion_id` int(11) DEFAULT NULL,
  `respuesta_texto` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `respuesta_id` (`respuesta_id`),
  KEY `pregunta_id` (`pregunta_id`),
  CONSTRAINT `respuestas_detalle_ibfk_1` FOREIGN KEY (`respuesta_id`) REFERENCES `respuestas_encuesta` (`id`) ON DELETE CASCADE,
  CONSTRAINT `respuestas_detalle_ibfk_2` FOREIGN KEY (`pregunta_id`) REFERENCES `preguntas_encuesta` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: encuestas_importadas
CREATE TABLE IF NOT EXISTS `encuestas_importadas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `encuesta_id` int(11) DEFAULT NULL,
  `nombre_archivo` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cant_respuestas` int(11) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `organizacion_id` (`organizacion_id`),
  KEY `encuesta_id` (`encuesta_id`),
  CONSTRAINT `encuestas_importadas_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `encuestas_importadas_ibfk_2` FOREIGN KEY (`encuesta_id`) REFERENCES `encuestas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: campanas
CREATE TABLE IF NOT EXISTS `campanas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `organizacion_id` int(11) NOT NULL,
  `nombre` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` enum('planificacion','activa','pausada','finalizada','archivada') COLLATE utf8mb4_unicode_ci DEFAULT 'planificacion',
  `fecha_inicio` date DEFAULT NULL,
  `fecha_fin` date DEFAULT NULL,
  `usuario_id` int(11) NOT NULL,
  `campana_padre_id` int(11) DEFAULT NULL,
  `color_id` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT '#6366f1',
  `observaciones` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `organizacion_id` (`organizacion_id`),
  KEY `usuario_id` (`usuario_id`),
  KEY `campana_padre_id` (`campana_padre_id`),
  CONSTRAINT `campanas_ibfk_1` FOREIGN KEY (`organizacion_id`) REFERENCES `organizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `campanas_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `campanas_ibfk_3` FOREIGN KEY (`campana_padre_id`) REFERENCES `campanas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: campanas_objetivos
CREATE TABLE IF NOT EXISTS `campanas_objetivos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `campana_id` int(11) NOT NULL,
  `tipo` enum('electoral','territorial','militancia','comunicacion') COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `meta_numerica` int(11) NOT NULL DEFAULT 0,
  `avance_numerico` int(11) NOT NULL DEFAULT 0,
  `fecha_limite` date DEFAULT NULL,
  `usuario_id` int(11) DEFAULT NULL,
  `estado` enum('pendiente','en_progreso','cumplido','vencido') COLLATE utf8mb4_unicode_ci DEFAULT 'pendiente',
  PRIMARY KEY (`id`),
  KEY `campana_id` (`campana_id`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `campanas_objetivos_ibfk_1` FOREIGN KEY (`campana_id`) REFERENCES `campanas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `campanas_objetivos_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: campanas_segmentos
CREATE TABLE IF NOT EXISTS `campanas_segmentos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `campana_id` int(11) NOT NULL,
  `filtro_tipo` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `campo` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `valor` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `campana_id` (`campana_id`),
  CONSTRAINT `campanas_segmentos_ibfk_1` FOREIGN KEY (`campana_id`) REFERENCES `campanas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: campanas_equipos
CREATE TABLE IF NOT EXISTS `campanas_equipos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `campana_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `rol_campana` enum('coordinador','referente','militante','fiscal') COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `campana_id` (`campana_id`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `campanas_equipos_ibfk_1` FOREIGN KEY (`campana_id`) REFERENCES `campanas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `campanas_equipos_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: campanas_actividades
CREATE TABLE IF NOT EXISTS `campanas_actividades` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `campana_id` int(11) NOT NULL,
  `tipo` enum('caminata','timbreo','reunion','acto','encuesta','capacitacion','evento','visita','llamada','whatsapp','redes') COLLATE utf8mb4_unicode_ci NOT NULL,
  `fecha` date NOT NULL,
  `hora` time DEFAULT NULL,
  `lugar` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `usuario_id` int(11) NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resultado` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `campana_id` (`campana_id`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `campanas_actividades_ibfk_1` FOREIGN KEY (`campana_id`) REFERENCES `campanas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `campanas_actividades_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: campanas_contactos
CREATE TABLE IF NOT EXISTS `campanas_contactos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `campana_id` int(11) NOT NULL,
  `persona_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `medio` enum('visita','llamada','whatsapp','redes','encuesta') COLLATE utf8mb4_unicode_ci NOT NULL,
  `resultado` enum('interesado','simpatizante','indeciso','opositor','no_responde','seguimiento') COLLATE utf8mb4_unicode_ci NOT NULL,
  `voto_comprometido` enum('confirmado','probable','indeciso','opositor') COLLATE utf8mb4_unicode_ci DEFAULT 'indeciso',
  `observacion` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `campana_id` (`campana_id`),
  KEY `persona_id` (`persona_id`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `campanas_contactos_ibfk_1` FOREIGN KEY (`campana_id`) REFERENCES `campanas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `campanas_contactos_ibfk_2` FOREIGN KEY (`persona_id`) REFERENCES `personas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `campanas_contactos_ibfk_3` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: campanas_alertas
CREATE TABLE IF NOT EXISTS `campanas_alertas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `campana_id` int(11) NOT NULL,
  `tipo` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mensaje` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` enum('pendiente','leida') COLLATE utf8mb4_unicode_ci DEFAULT 'pendiente',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `campana_id` (`campana_id`),
  CONSTRAINT `campanas_alertas_ibfk_1` FOREIGN KEY (`campana_id`) REFERENCES `campanas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
