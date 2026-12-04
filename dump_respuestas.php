<?php
require __DIR__ . '/src/Core/Database.php';
$db = \Core\Database::getInstance()->getConnection();
$stmt = $db->query("SELECT * FROM respuestas_detalle ORDER BY id DESC LIMIT 10");
print_r($stmt->fetchAll(PDO::FETCH_ASSOC));
