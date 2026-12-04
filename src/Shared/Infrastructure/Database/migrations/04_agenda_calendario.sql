-- Migración para soporte de Agenda de Eventos y Recordatorios
CREATE TABLE agenda_eventos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    titulo VARCHAR(255) NOT NULL,
    descripcion TEXT NULL,
    fecha_hora DATETIME NOT NULL,
    tipo ENUM('reunion', 'recordatorio', 'gestion', 'otro') DEFAULT 'reunion',
    gestion_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (gestion_id) REFERENCES gestiones(id) ON DELETE SET NULL,
    INDEX idx_agenda_org (organizacion_id),
    INDEX idx_agenda_fecha (fecha_hora)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
