<?php
try {
    $db = new PDO('mysql:host=127.0.0.1;port=3307;dbname=crm_territorial', 'root', '');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    $password = 'admin123';
    $hash = password_hash($password, PASSWORD_BCRYPT);
    
    $stmt = $db->prepare("UPDATE usuarios SET password_hash = ? WHERE email = ?");
    $stmt->execute([$hash, 'admin@esperanza.org']);
    echo "Password updated for admin@esperanza.org successfully to admin123!\n";
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
