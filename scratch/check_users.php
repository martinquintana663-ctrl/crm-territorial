<?php
try {
    $db = new PDO('mysql:host=127.0.0.1;port=3307;dbname=crm_territorial', 'root', '');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    echo "--- USERS LIST ---\n";
    $stmt = $db->query("SELECT u.id, u.nombre, u.apellido, u.email, u.password_hash, u.estado, r.nombre AS rol_nombre FROM usuarios u JOIN roles r ON u.rol_id = r.id");
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        print_r($row);
    }
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
