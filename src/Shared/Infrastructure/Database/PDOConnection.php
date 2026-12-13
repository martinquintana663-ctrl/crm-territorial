<?php

namespace App\Shared\Infrastructure\Database;

use App\Shared\Infrastructure\Config\Config;
use PDO;
use PDOException;
use RuntimeException;

class PDOConnection {
    private static ?PDO $pdo = null;

    private static function mysqlAttr(string $pdoMysqlConst, string $legacyConst): int {
        return (int) (defined($pdoMysqlConst) ? constant($pdoMysqlConst) : constant($legacyConst));
    }

    /**
     * Build MySQL TLS/SSL PDO attributes.
     *
     * Fails closed when DB_SSL is enabled without a readable CA bundle path,
     * and strictly enforces server certificate verification.
     *
     * @return array<int, mixed>
     */
    public static function buildSslOptions(bool $sslEnabled, ?string $sslCaPath): array {
        if (!$sslEnabled) {
            return [];
        }

        $caPath = trim((string) $sslCaPath);
        if ($caPath === '') {
            throw new RuntimeException('DB_SSL is enabled but DB_SSL_CA is not configured.');
        }

        if (!is_file($caPath) || !is_readable($caPath)) {
            throw new RuntimeException('DB_SSL is enabled but DB_SSL_CA is not a readable file.');
        }

        return [
            self::mysqlAttr('Pdo\Mysql::ATTR_SSL_CA', 'PDO::MYSQL_ATTR_SSL_CA') => $caPath,
            self::mysqlAttr('Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT', 'PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT') => true,
        ];
    }

    /**
     * Build the complete PDO options array while preserving integer attribute keys.
     *
     * @return array<int, mixed>
     */
    public static function buildPdoOptions(bool $sslEnabled = false, ?string $sslCaPath = null): array {
        $baseOptions = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            self::mysqlAttr('Pdo\Mysql::ATTR_INIT_COMMAND', 'PDO::MYSQL_ATTR_INIT_COMMAND') => "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
        ];

        return $baseOptions + self::buildSslOptions($sslEnabled, $sslCaPath);
    }

    public static function setConnection(?PDO $pdo): void {
        self::$pdo = $pdo;
    }

    public static function getConnection(): PDO {
        if (self::$pdo !== null) {
            return self::$pdo;
        }

        $host = Config::get('DB_HOST', '127.0.0.1');
        $port = Config::get('DB_PORT', '3306');
        $db   = Config::get('DB_NAME', 'crm_territorial');
        $user = Config::get('DB_USER', 'root');
        $pass = Config::get('DB_PASS', '');

        $dsn = "mysql:host={$host};port={$port};dbname={$db};charset=utf8mb4";

        $sslEnabled = strtolower(trim((string) Config::get('DB_SSL', 'false'))) === 'true';
        $sslCa = Config::get('DB_SSL_CA', null);
        $options = self::buildPdoOptions($sslEnabled, is_string($sslCa) ? $sslCa : null);

        try {
            self::$pdo = new PDO($dsn, $user, $pass, $options);
            return self::$pdo;
        } catch (PDOException $e) {
            // In local/debug environment, show full exception. In prod, show clean error.
            if (Config::isDebug()) {
                throw new PDOException("Database connection error: " . $e->getMessage(), (int)$e->getCode());
            } else {
                throw new PDOException("Database error occurred. Please try again later.", 500);
            }
        }
    }
}
