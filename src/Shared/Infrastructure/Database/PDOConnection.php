<?php

namespace App\Shared\Infrastructure\Database;

use App\Shared\Infrastructure\Config\Config;
use PDO;
use PDOException;

class PDOConnection {
    private static ?PDO $pdo = null;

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

        $initCommandAttr = defined('Pdo\Mysql::ATTR_INIT_COMMAND')
            ? \Pdo\Mysql::ATTR_INIT_COMMAND
            : PDO::MYSQL_ATTR_INIT_COMMAND;

        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            $initCommandAttr             => "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci"
        ];

        if (strtolower((string) Config::get('DB_SSL', 'false')) === 'true') {
            $sslCa = (string) Config::get('DB_SSL_CA', '');
            if ($sslCa !== '') {
                $sslCaAttr = defined('Pdo\Mysql::ATTR_SSL_CA')
                    ? \Pdo\Mysql::ATTR_SSL_CA
                    : PDO::MYSQL_ATTR_SSL_CA;
                $options[$sslCaAttr] = $sslCa;
            } else {
                $sslVerifyAttr = defined('Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT')
                    ? \Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT
                    : PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT;
                $options[$sslVerifyAttr] = false;
            }
        }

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
