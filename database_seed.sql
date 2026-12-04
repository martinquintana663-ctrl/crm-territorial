-- SEED DATA FOR CRM TERRITORIAL

-- 1. Organizaciones
INSERT INTO organizaciones (id, nombre, cuit, telefono, email, direccion, estado, plan_id, ia_daily_limit, gemini_api_key) 
VALUES (1, 'Fundación Esperanza', '30-12345678-9', '3814556677', 'contacto@esperanza.org', 'Av. Sarmiento 123', 'activo', 1, 0, NULL)
ON DUPLICATE KEY UPDATE nombre=VALUES(nombre), cuit=VALUES(cuit);

-- 2. Sedes
INSERT INTO sedes (id, organizacion_id, nombre, direccion, telefono) 
VALUES (1, 1, 'Sede Central', 'Av. Sarmiento 123', '3814556677')
ON DUPLICATE KEY UPDATE nombre=VALUES(nombre), direccion=VALUES(direccion);

-- 3. Usuarios (Password is 'admin123' for both)
INSERT INTO usuarios (id, organizacion_id, sede_id, rol_id, nombre, apellido, email, password_hash, estado) 
VALUES (1, 1, 1, 2, 'Martín', 'Administrador', 'admin@esperanza.org', '$2y$10$9/sc3cIP1VgQInFI3I3PyufoDxYy/l1qulf0QMrmg53ZOIC7ii6zi', 'activo')
ON DUPLICATE KEY UPDATE email=VALUES(email), password_hash=VALUES(password_hash);

INSERT INTO usuarios (id, organizacion_id, sede_id, rol_id, nombre, apellido, email, password_hash, estado) 
VALUES (2, 1, 1, 4, 'Juan', 'Operador', 'juan@esperanza.org', '$2y$10$9/sc3cIP1VgQInFI3I3PyufoDxYy/l1qulf0QMrmg53ZOIC7ii6zi', 'activo')
ON DUPLICATE KEY UPDATE email=VALUES(email), password_hash=VALUES(password_hash);

-- 4. Barrios catalog (matching database schema columns: id, nombre, localidad)
INSERT INTO barrios (id, nombre, localidad) VALUES 
(1, 'Barrio Norte', 'San Miguel de Tucumán'),
(2, 'Barrio Sur', 'San Miguel de Tucumán'),
(3, 'Centro', 'San Miguel de Tucumán'),
(4, 'Yerba Buena', 'Yerba Buena'),
(5, 'Aguilares Centro', 'Aguilares')
ON DUPLICATE KEY UPDATE nombre=VALUES(nombre), localidad=VALUES(localidad);

-- 5. Tipos de Visita
INSERT INTO tipos_visita (id, nombre) VALUES 
(1, 'Seguimiento'),
(2, 'Encuesta'),
(3, 'Relevamiento'),
(4, 'Entrega de beneficio')
ON DUPLICATE KEY UPDATE nombre=VALUES(nombre);

-- 6. Estados de Gestion
INSERT INTO estados_gestion (id, nombre) VALUES 
(1, 'Pendiente'),
(2, 'En Proceso'),
(3, 'Resuelto')
ON DUPLICATE KEY UPDATE nombre=VALUES(nombre);
