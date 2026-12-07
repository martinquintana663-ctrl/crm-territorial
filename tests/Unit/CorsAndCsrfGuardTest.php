<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Shared\Infrastructure\Security\CorsPolicy;
use App\Shared\Infrastructure\Security\CsrfGuard;
use PHPUnit\Framework\TestCase;

/**
 * CORS policy, CSRF guard, and php://input fallback removal tests (SEC-MED-04).
 */
class CorsAndCsrfGuardTest extends TestCase
{
    public function test_cors_parse_allowed_origins_ignores_wildcard_and_normalizes(): void
    {
        $origins = CorsPolicy::parseAllowedOrigins('*, https://App.Example.com/, http://localhost:8080/ , https://valid.test:443');
        $this->assertSame([
            'https://app.example.com',
            'http://localhost:8080',
            'https://valid.test',
        ], $origins);
    }

    public function test_cors_is_origin_allowed_matches_exact_origin_only(): void
    {
        $allowed = ['https://app.example.com'];
        $serverOrigin = 'https://crm.example.com';

        $this->assertTrue(CorsPolicy::isOriginAllowed('https://crm.example.com', $allowed, $serverOrigin));
        $this->assertTrue(CorsPolicy::isOriginAllowed('https://app.example.com', $allowed, $serverOrigin));
        $this->assertFalse(CorsPolicy::isOriginAllowed('https://evil-app.example.com', $allowed, $serverOrigin));
        $this->assertFalse(CorsPolicy::isOriginAllowed('http://app.example.com', $allowed, $serverOrigin));
        $this->assertFalse(CorsPolicy::isOriginAllowed('*', $allowed, $serverOrigin));
    }

    public function test_csrf_token_lifecycle_and_validation(): void
    {
        $session = [];
        $token = CsrfGuard::getOrCreateToken($session);

        $this->assertSame(64, strlen($token));
        $this->assertSame($token, CsrfGuard::getOrCreateToken($session));

        $this->assertTrue(CsrfGuard::validateToken($session, ['HTTP_X_CSRF_TOKEN' => $token]));
        $this->assertFalse(CsrfGuard::validateToken($session, []));
        $this->assertFalse(CsrfGuard::validateToken($session, ['HTTP_X_CSRF_TOKEN' => 'wrong']));

        $rotated = CsrfGuard::rotateToken($session);
        $this->assertNotSame($token, $rotated);
        $this->assertFalse(CsrfGuard::validateToken($session, ['HTTP_X_CSRF_TOKEN' => $token]));
        $this->assertTrue(CsrfGuard::validateToken($session, ['HTTP_X_CSRF_TOKEN' => $rotated]));
    }

    public function test_csrf_origin_or_referer_validation_fails_closed(): void
    {
        $allowed = ['https://app.example.com'];
        $serverOrigin = 'https://crm.example.com';

        $this->assertTrue(CsrfGuard::validateOriginOrReferer(
            ['HTTP_ORIGIN' => 'https://crm.example.com'],
            $allowed,
            $serverOrigin
        ));
        $this->assertTrue(CsrfGuard::validateOriginOrReferer(
            ['HTTP_REFERER' => 'https://app.example.com/personas?page=1'],
            $allowed,
            $serverOrigin
        ));
        $this->assertFalse(CsrfGuard::validateOriginOrReferer(
            ['HTTP_ORIGIN' => 'https://attacker.test'],
            $allowed,
            $serverOrigin
        ));
        $this->assertFalse(CsrfGuard::validateOriginOrReferer(
            ['HTTP_REFERER' => 'https://attacker.test/csrf.html'],
            $allowed,
            $serverOrigin
        ));
        $this->assertFalse(CsrfGuard::validateOriginOrReferer([], $allowed, $serverOrigin));
    }

    public function test_no_controller_reads_raw_php_input_directly(): void
    {
        $srcDir = dirname(__DIR__, 2) . '/src';
        $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($srcDir));
        $offenders = [];

        foreach ($iterator as $file) {
            if ($file->isFile() && $file->getExtension() === 'php') {
                $content = file_get_contents($file->getPathname());
                if (is_string($content) && str_contains($content, 'php://input')) {
                    $offenders[] = $file->getPathname();
                }
            }
        }

        $this->assertSame([], $offenders, 'Controllers must not read php://input directly (SEC-MED-04).');
    }
}
