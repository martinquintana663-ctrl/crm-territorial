-- Migración para soporte de Punteros Políticos y relación autorreferencial en personas
ALTER TABLE personas ADD COLUMN es_puntero TINYINT(1) DEFAULT 0 AFTER circuito_votacion;
ALTER TABLE personas ADD COLUMN puntero_id INT NULL AFTER es_puntero;
ALTER TABLE personas ADD CONSTRAINT fk_personas_puntero FOREIGN KEY (puntero_id) REFERENCES personas(id) ON DELETE SET NULL;
CREATE INDEX idx_personas_puntero ON personas(puntero_id);
