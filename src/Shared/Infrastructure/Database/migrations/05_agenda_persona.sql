-- Migración para soporte de vinculación directa entre Agenda y Personas (Padrón)
ALTER TABLE agenda_eventos 
ADD COLUMN persona_id INT NULL AFTER gestion_id,
ADD CONSTRAINT fk_agenda_persona FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE SET NULL;
