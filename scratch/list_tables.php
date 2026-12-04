<?php
$db = new PDO('mysql:host=127.0.0.1;port=3307;dbname=crm_territorial', 'root', '');
foreach (['notas_persona', 'visitas', 'entregas_beneficios'] as $table) {
    echo "--- SCHEMA FOR $table ---\n";
    $q = $db->query("DESCRIBE $table");
    if ($q) {
        print_r($q->fetchAll(PDO::FETCH_ASSOC));
    } else {
        echo "Error or table empty.\n";
    }
}
