-- Gestión de Campañas Políticas Module Schema

CREATE TABLE IF NOT EXISTS campanas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    nombre VARCHAR(255) NOT NULL,
    descripcion TEXT,
    estado ENUM('planificacion', 'activa', 'pausada', 'finalizada', 'archivada') DEFAULT 'planificacion',
    fecha_inicio DATE NULL,
    fecha_fin DATE NULL,
    usuario_id INT NOT NULL, -- Responsable Principal
    campana_padre_id INT NULL, -- Opcional, para subcampañas
    color_id VARCHAR(50) DEFAULT '#6366f1', -- Color identificador visual
    observaciones TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (campana_padre_id) REFERENCES campanas(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campanas_objetivos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    campana_id INT NOT NULL,
    tipo ENUM('electoral', 'territorial', 'militancia', 'comunicacion') NOT NULL,
    nombre VARCHAR(255) NOT NULL,
    meta_numerica INT NOT NULL DEFAULT 0,
    avance_numerico INT NOT NULL DEFAULT 0,
    fecha_limite DATE NULL,
    usuario_id INT NULL, -- Responsable del objetivo
    estado ENUM('pendiente', 'en_progreso', 'cumplido', 'vencido') DEFAULT 'pendiente',
    FOREIGN KEY (campana_id) REFERENCES campanas(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campanas_segmentos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    campana_id INT NOT NULL,
    filtro_tipo VARCHAR(50) NOT NULL, -- 'territorial', 'demografico', 'politico'
    campo VARCHAR(100) NOT NULL,      -- 'barrio_id', 'circuito_id', 'edad_min', 'afinidad', etc.
    valor VARCHAR(255) NOT NULL,
    FOREIGN KEY (campana_id) REFERENCES campanas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campanas_equipos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    campana_id INT NOT NULL,
    usuario_id INT NOT NULL,
    rol_campana ENUM('coordinador', 'referente', 'militante', 'fiscal') NOT NULL,
    FOREIGN KEY (campana_id) REFERENCES campanas(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campanas_actividades (
    id INT AUTO_INCREMENT PRIMARY KEY,
    campana_id INT NOT NULL,
    tipo ENUM('caminata', 'timbreo', 'reunion', 'acto', 'encuesta', 'capacitacion', 'evento', 'visita', 'llamada', 'whatsapp', 'redes') NOT NULL,
    fecha DATE NOT NULL,
    hora TIME NULL,
    lugar VARCHAR(255) NULL,
    usuario_id INT NOT NULL, -- Responsable
    descripcion TEXT NULL,
    resultado TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (campana_id) REFERENCES campanas(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campanas_contactos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    campana_id INT NOT NULL,
    persona_id INT NOT NULL, -- Ciudadano
    usuario_id INT NOT NULL, -- Quien contactó
    medio ENUM('visita', 'llamada', 'whatsapp', 'redes', 'encuesta') NOT NULL,
    resultado ENUM('interesado', 'simpatizante', 'indeciso', 'opositor', 'no_responde', 'seguimiento') NOT NULL,
    voto_comprometido ENUM('confirmado', 'probable', 'indeciso', 'opositor') DEFAULT 'indeciso',
    observacion TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (campana_id) REFERENCES campanas(id) ON DELETE CASCADE,
    FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campanas_alertas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    campana_id INT NOT NULL,
    tipo VARCHAR(50) NOT NULL, -- 'vencimiento', 'cobertura', 'inactivo', 'pendiente'
    mensaje TEXT NOT NULL,
    estado ENUM('pendiente', 'leida') DEFAULT 'pendiente',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (campana_id) REFERENCES campanas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
