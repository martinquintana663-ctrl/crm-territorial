<?php

namespace Tests\Unit;

use App\Shared\Infrastructure\Database\PDOConnection;
use PDO;
use PHPUnit\Framework\TestCase;
use RuntimeException;

/**
 * Unit tests for PDOConnection TLS/SSL option construction (SEC-MED-08).
 */
class PDOConnectionTest extends TestCase
{
    private ?string $tmpCa = null;

    protected function setUp(): void
    {
        $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_pdo_ca_test_' . bin2hex(random_bytes(6)) . '.pem';
        file_put_contents($path, "-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----\n");
        $this->tmpCa = $path;
    }

    protected function tearDown(): void
    {
        if ($this->tmpCa !== null && is_file($this->tmpCa)) {
            @unlink($this->tmpCa);
        }
        $this->tmpCa = null;
    }

    private static function mysqlAttr(string $pdoMysqlConst, string $legacyConst): int
    {
        return (int) (defined($pdoMysqlConst) ? constant($pdoMysqlConst) : constant($legacyConst));
    }

    public function test_build_ssl_options_returns_empty_array_when_disabled(): void
    {
        $this->assertSame([], PDOConnection::buildSslOptions(false, null));
        $this->assertSame([], PDOConnection::buildSslOptions(false, '/missing'));
    }

    public function test_build_ssl_options_throws_when_enabled_and_ca_is_null(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('DB_SSL is enabled but DB_SSL_CA is not configured.');

        PDOConnection::buildSslOptions(true, null);
    }

    public function test_build_ssl_options_throws_when_enabled_and_ca_is_empty(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('DB_SSL is enabled but DB_SSL_CA is not configured.');

        PDOConnection::buildSslOptions(true, '');
    }

    public function test_build_ssl_options_throws_when_enabled_and_ca_is_whitespace(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('DB_SSL is enabled but DB_SSL_CA is not configured.');

        PDOConnection::buildSslOptions(true, '   ');
    }

    public function test_build_ssl_options_throws_when_enabled_and_ca_file_does_not_exist(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('DB_SSL is enabled but DB_SSL_CA is not a readable file.');

        PDOConnection::buildSslOptions(true, '/nonexistent.pem');
    }

    public function test_build_ssl_options_throws_when_enabled_and_ca_is_directory(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('DB_SSL is enabled but DB_SSL_CA is not a readable file.');

        PDOConnection::buildSslOptions(true, sys_get_temp_dir());
    }

    public function test_build_ssl_options_trims_ca_path_and_enforces_server_cert_verification(): void
    {
        $sslCaAttr = self::mysqlAttr('Pdo\Mysql::ATTR_SSL_CA', 'PDO::MYSQL_ATTR_SSL_CA');
        $sslVerifyAttr = self::mysqlAttr('Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT', 'PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT');

        $options = PDOConnection::buildSslOptions(true, ' ' . $this->tmpCa . ' ');

        $this->assertSame([
            $sslCaAttr => $this->tmpCa,
            $sslVerifyAttr => true,
        ], $options);
    }

    public function test_build_pdo_options_preserves_integer_keys_without_reindexing(): void
    {
        $initCommandAttr = self::mysqlAttr('Pdo\Mysql::ATTR_INIT_COMMAND', 'PDO::MYSQL_ATTR_INIT_COMMAND');
        $sslCaAttr = self::mysqlAttr('Pdo\Mysql::ATTR_SSL_CA', 'PDO::MYSQL_ATTR_SSL_CA');
        $sslVerifyAttr = self::mysqlAttr('Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT', 'PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT');

        $options = PDOConnection::buildPdoOptions(true, $this->tmpCa);

        $this->assertSame(PDO::ERRMODE_EXCEPTION, $options[PDO::ATTR_ERRMODE] ?? null);
        $this->assertSame(PDO::FETCH_ASSOC, $options[PDO::ATTR_DEFAULT_FETCH_MODE] ?? null);
        $this->assertFalse($options[PDO::ATTR_EMULATE_PREPARES] ?? null);
        $this->assertSame('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci', $options[$initCommandAttr] ?? null);
        $this->assertSame($this->tmpCa, $options[$sslCaAttr] ?? null);
        $this->assertTrue($options[$sslVerifyAttr] ?? null);
        $this->assertCount(6, $options);
    }
}
