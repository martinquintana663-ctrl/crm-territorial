<?php

namespace App\Shared\Infrastructure\Security;

use App\Shared\Infrastructure\Config\Config;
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
            
            $trustedProxies = ProxyTrust::parseTrustedProxies((string) Config::get('TRUSTED_PROXIES', ''));
            $ip = ProxyTrust::resolveClientIp($_SERVER, $trustedProxies);
            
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
