-- 1. Modificar tabla roles para soportar roles específicos por organización
ALTER TABLE roles ADD COLUMN descripcion VARCHAR(255) NULL AFTER nombre, ADD COLUMN organizacion_id INT NULL AFTER descripcion;
ALTER TABLE roles ADD CONSTRAINT fk_roles_organizacion FOREIGN KEY (organizacion_id) REFERENCES organizaciones(id) ON DELETE CASCADE;

-- 2. Modificar tabla usuarios para el control de contraseñas obligatorias
ALTER TABLE usuarios ADD COLUMN debe_cambiar_password TINYINT(1) DEFAULT 1 AFTER password_hash;

-- 3. Crear tabla permisos
CREATE TABLE permisos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) UNIQUE NOT NULL, -- Ej: 'personas.ver', 'gestiones.crear'
    descripcion VARCHAR(255) NOT NULL,
    categoria VARCHAR(50) NOT NULL -- Ej: 'Personas', 'Gestiones', 'Usuarios'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Crear relación muchos a muchos rol_permiso
CREATE TABLE rol_permiso (
    rol_id INT NOT NULL,
    permiso_id INT NOT NULL,
    PRIMARY KEY (rol_id, permiso_id),
    FOREIGN KEY (rol_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permiso_id) REFERENCES permisos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Insertar permisos por defecto del sistema
INSERT INTO permisos (nombre, descripcion, categoria) VALUES
('personas.ver', 'Ver listado y ficha detallada de ciudadanos', 'Personas'),
('personas.crear', 'Registrar nuevos ciudadanos', 'Personas'),
('personas.eliminar', 'Eliminar ciudadanos del sistema', 'Personas'),
('gestiones.ver', 'Ver bandeja de gestiones y trámites', 'Gestiones'),
('gestiones.crear', 'Registrar nuevas asistencias o gestiones', 'Gestiones'),
('gestiones.estado', 'Cambiar estado de las gestiones', 'Gestiones'),
('usuarios.ver', 'Ver listado de usuarios de la organización', 'Usuarios'),
('usuarios.crear', 'Crear y administrar usuarios de la organización', 'Usuarios'),
('roles.gestionar', 'Crear, editar y eliminar roles y permisos', 'Roles'),
('auditoria.ver', 'Ver logs de auditoría de la organización', 'Auditoría');

-- 6. Insertar permisos iniciales para Administrador (rol_id = 2)
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 2, id FROM permisos;

-- 7. Insertar permisos iniciales para Operador (rol_id = 4)
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 4, id FROM permisos WHERE nombre IN ('personas.ver', 'personas.crear', 'gestiones.ver', 'gestiones.crear', 'gestiones.estado');
