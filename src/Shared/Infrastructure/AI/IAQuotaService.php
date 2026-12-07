<?php

namespace App\Shared\Infrastructure\AI;

use App\Shared\Infrastructure\Database\PDOConnection;
use PDO;

class IAQuotaService
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? PDOConnection::getConnection();
    }

    /**
     * Atomically check and consume 1 daily AI request for the given user.
     *
     * @return array{allowed: bool, used: int, limit: int}
     */
    public function consume(int $tenantId, int $userId, int $dailyLimit, ?string $todayYmd = null): array
    {
        if ($dailyLimit <= 0) {
            return [
                'allowed' => false,
                'used' => 0,
                'limit' => 0,
            ];
        }

        $today = $todayYmd ?? date('Y-m-d');
        $driver = (string) $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
        $insertKeyword = ($driver === 'sqlite') ? 'INSERT OR IGNORE' : 'INSERT IGNORE';

        $stmtInsert = $this->db->prepare(
            "{$insertKeyword} INTO ia_usage_diario (organizacion_id, usuario_id, fecha, requests_hoy) VALUES (?, ?, ?, 0)"
        );
        $stmtInsert->execute([$tenantId, $userId, $today]);

        $stmtUpdate = $this->db->prepare(
            "UPDATE ia_usage_diario SET requests_hoy = requests_hoy + 1 WHERE usuario_id = ? AND fecha = ? AND requests_hoy < ?"
        );
        $stmtUpdate->execute([$userId, $today, $dailyLimit]);
        $allowed = ($stmtUpdate->rowCount() === 1);

        $stmtRead = $this->db->prepare(
            "SELECT requests_hoy FROM ia_usage_diario WHERE usuario_id = ? AND fecha = ?"
        );
        $stmtRead->execute([$userId, $today]);
        $used = (int) ($stmtRead->fetchColumn() ?: 0);

        return [
            'allowed' => $allowed,
            'used' => $used,
            'limit' => $dailyLimit,
        ];
    }

    /**
     * Return current daily AI quota status for the given user without consuming a request.
     *
     * @return array{used: int, limit: int, remaining: int, enabled: bool}
     */
    public function getStatus(int $tenantId, int $userId, int $dailyLimit, ?string $todayYmd = null): array
    {
        if ($dailyLimit <= 0) {
            return [
                'used' => 0,
                'limit' => 0,
                'remaining' => 0,
                'enabled' => false,
            ];
        }

        $today = $todayYmd ?? date('Y-m-d');
        $stmt = $this->db->prepare(
            "SELECT requests_hoy FROM ia_usage_diario WHERE usuario_id = ? AND fecha = ?"
        );
        $stmt->execute([$userId, $today]);
        $used = (int) ($stmt->fetchColumn() ?: 0);

        return [
            'used' => $used,
            'limit' => $dailyLimit,
            'remaining' => max(0, $dailyLimit - $used),
            'enabled' => true,
        ];
    }
}
