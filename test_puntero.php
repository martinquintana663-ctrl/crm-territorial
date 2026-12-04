<?php
require 'vendor/autoload.php';
require 'src/Shared/Infrastructure/Config/Config.php';
use App\Shared\Infrastructure\Config\Config;
use App\Shared\Infrastructure\Database\Database;
Config::load('.env');
$db = Database::getInstance()->getConnection();
$stmt = $db->query("SELECT id, nombre, apellido, es_puntero FROM personas WHERE es_puntero = 1 OR es_puntero = '1' OR es_puntero = TRUE");
print_r($stmt->fetchAll(PDO::FETCH_ASSOC));
