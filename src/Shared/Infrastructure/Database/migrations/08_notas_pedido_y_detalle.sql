-- Migración: 08_notas_pedido_y_detalle.sql
-- Descripción: Agrega plantilla de nota de pedido a tipos_gestion y crea tablas para notas y archivos de gestiones.

-- 1. Añadir columna plantilla_nota_pedido a tipos_gestion
ALTER TABLE tipos_gestion ADD COLUMN plantilla_nota_pedido TEXT NULL AFTER descripcion;

-- Insertar plantilla por defecto para 'Entrega de beneficio' si existe o algún otro. Como es general, podemos actualizar si existe "Medicamentos" o "Entrega de Medicamentos".
UPDATE tipos_gestion SET plantilla_nota_pedido = 'Por medio de la presente, solicito la entrega de medicamentos para el/la ciudadano/a {{NOMBRE}} {{APELLIDO}} con DNI {{DNI}}. Se adjunta la receta médica correspondiente.' WHERE nombre LIKE '%Medicamento%';

-- 2. Crear tabla notas_gestion
CREATE TABLE notas_gestion (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    gestion_id INT NOT NULL,
    usuario_id INT NOT NULL,
    nota TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (gestion_id) REFERENCES gestiones(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    INDEX idx_notas_gestion_org (organizacion_id, gestion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Crear tabla archivos (si no existe ya en la BD, la incluimos)
CREATE TABLE IF NOT EXISTS archivos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizacion_id INT NOT NULL,
    entidad_tipo ENUM('persona', 'gestion', 'visita') NOT NULL,
    entidad_id INT NOT NULL,
    nombre_original VARCHAR(255) NOT NULL,
    ruta_almacenamiento VARCHAR(500) NOT NULL,
    tamanio INT NOT NULL,
    tipo_mimo VARCHAR(100) NOT NULL,
    usuario_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    INDEX idx_archivos_entidad (organizacion_id, entidad_tipo, entidad_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
