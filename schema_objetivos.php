<?php
require __DIR__ . '/src/Core/Database.php';
$db = \Core\Database::getInstance()->getConnection();
$stmt = $db->query("DESCRIBE campanas_objetivos");
print_r($stmt->fetchAll(PDO::FETCH_ASSOC));
