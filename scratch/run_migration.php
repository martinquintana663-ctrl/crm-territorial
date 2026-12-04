<?php
try {
    $db = new PDO('mysql:host=127.0.0.1;port=3307;dbname=crm_territorial', 'root', '');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    $sqlFile = __DIR__ . '/../src/Shared/Infrastructure/Database/migrations/06_encuestas_sondeos.sql';
    if (!file_exists($sqlFile)) {
        throw new Exception("Migration file not found.");
    }
    
    $sql = file_get_contents($sqlFile);
    $db->exec($sql);
    echo "Migration 06_encuestas_sondeos.sql executed successfully!\n";
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
