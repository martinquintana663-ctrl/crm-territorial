<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Shared\Infrastructure\Config\Config;
use App\Shared\Infrastructure\Security\ErrorResponder;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for ErrorResponder (SEC-LOW-01).
 */
class ErrorResponderTest extends TestCase
{
    private string $tempDir;
    private string $errorLogPath;
    private string|false $previousErrorLog;

    protected function setUp(): void
    {
        Config::reset();
        $this->tempDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_err_responder_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
        $this->errorLogPath = $this->tempDir . DIRECTORY_SEPARATOR . 'php_error.log';
        $this->previousErrorLog = ini_set('error_log', $this->errorLogPath);
    }

    protected function tearDown(): void
    {
        if ($this->previousErrorLog !== false) {
            ini_set('error_log', $this->previousErrorLog);
        }
        Config::reset();
        foreach (scandir($this->tempDir) ?: [] as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            @unlink($this->tempDir . DIRECTORY_SEPARATOR . $item);
        }
        @rmdir($this->tempDir);
    }

    private function loadEnvContent(string $content): void
    {
        Config::reset();
        $envPath = $this->tempDir . DIRECTORY_SEPARATOR . '.env.' . bin2hex(random_bytes(4));
        file_put_contents($envPath, $content);
        Config::load($envPath);
    }

    public function test_masks_exception_message_when_app_debug_is_false(): void
    {
        $this->loadEnvContent("APP_DEBUG=false\n");

        $exception = new \RuntimeException('SQLSTATE[42S02]: Base table or view not found: 1146 Table secret_db.users');

        $message = ErrorResponder::logAndMessage($exception, 'TenantController');
        $payload = ErrorResponder::serverErrorPayload($exception, 'TenantController');

        $this->assertSame('Ocurrió un error interno del servidor.', $message);
        $this->assertSame([
            'success' => false,
            'error' => 'Ocurrió un error interno del servidor.',
        ], $payload);

        $logContent = (string) @file_get_contents($this->errorLogPath);
        $this->assertStringContainsString('[TenantController]', $logContent);
        $this->assertStringContainsString('SQLSTATE[42S02]', $logContent);
    }

    public function test_masks_exception_message_when_app_debug_is_unset(): void
    {
        $prevEnv = $_ENV['APP_DEBUG'] ?? null;
        $prevGetEnv = getenv('APP_DEBUG');
        unset($_ENV['APP_DEBUG']);
        putenv('APP_DEBUG');

        try {
            $this->loadEnvContent("APP_ENV=production\n");

            $exception = new \RuntimeException('Internal path /var/www/html/secrets.php failed');

            $this->assertSame('Ocurrió un error interno del servidor.', ErrorResponder::logAndMessage($exception, 'FrontController'));
            $this->assertSame([
                'success' => false,
                'error' => 'Ocurrió un error interno del servidor.',
            ], ErrorResponder::serverErrorPayload($exception, 'FrontController'));
        } finally {
            if ($prevEnv !== null) {
                $_ENV['APP_DEBUG'] = $prevEnv;
            }
            if ($prevGetEnv !== false) {
                putenv('APP_DEBUG=' . $prevGetEnv);
            }
        }
    }

    public function test_exposes_exact_exception_message_when_app_debug_is_true(): void
    {
        $this->loadEnvContent("APP_DEBUG=true\n");

        $rawMessage = 'SQLSTATE[23000]: Integrity constraint violation on column dni';
        $exception = new \RuntimeException($rawMessage);

        $message = ErrorResponder::logAndMessage($exception, 'SocialController');
        $payload = ErrorResponder::serverErrorPayload($exception, 'SocialController');

        $this->assertSame($rawMessage, $message);
        $this->assertSame([
            'success' => false,
            'error' => $rawMessage,
        ], $payload);

        $logContent = (string) @file_get_contents($this->errorLogPath);
        $this->assertStringContainsString('[SocialController]', $logContent);
        $this->assertStringContainsString($rawMessage, $logContent);
    }
}
