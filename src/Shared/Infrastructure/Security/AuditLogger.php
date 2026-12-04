<?php

namespace App\Shared\Infrastructure\Security;

use App\Shared\Infrastructure\Database\PDOConnection;

class AuditLogger {
    /**
     * Logs an action to the audit table.
     * 
     * @param string $category 'login' | 'consulta' | 'alta' | 'modificacion' | 'eliminacion' | 'exportacion'
     * @param string $details Detailed description of the action
     */
    public static function log(string $category, string $details): void {
        try {
            $db = PDOConnection::getConnection();
            
            // Get IP, handling proxy headers if behind Cloudflare/reverse proxy
            $ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
            // Split comma-separated list of IPs if forwarded
            $ip = explode(',', $ip)[0];
            
            $tenantId = TenantContext::getTenantId();
            $userId = TenantContext::getCurrentUserId();

            // Match physical database columns: organizacion_id, usuario_id, accion, descripcion, ip
            $stmt = $db->prepare("
                INSERT INTO auditoria (organizacion_id, usuario_id, accion, descripcion, ip)
                VALUES (?, ?, ?, ?, ?)
            ");
            
            $stmt->execute([
                $tenantId,
                $userId,
                $category,
                $details,
                $ip
            ]);
        } catch (\Throwable $e) {
            // Silently fail or log to standard PHP error log to prevent crashing the main request if logging fails
            error_log("Audit logger error: " . $e->getMessage());
        }
    }
}
