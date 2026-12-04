<?php
try {
    $db = new PDO('mysql:host=127.0.0.1;port=3307;dbname=crm_territorial', 'root', '');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    $sqlFile = __DIR__ . '/../src/Shared/Infrastructure/Database/migrations/07_campanas_politicas.sql';
    if (!file_exists($sqlFile)) {
        throw new Exception("Migration file not found.");
    }
    
    $sql = file_get_contents($sqlFile);
    $db->exec($sql);
    echo "Migration 07_campanas_politicas.sql executed successfully!\n";
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
