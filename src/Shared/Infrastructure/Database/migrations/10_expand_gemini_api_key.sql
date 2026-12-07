ALTER TABLE organizaciones MODIFY COLUMN gemini_api_key VARCHAR(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Key propia de la org (cifrada), NULL=usa key global';
