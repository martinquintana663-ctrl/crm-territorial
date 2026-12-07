<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Unit tests for HOST-03 Hostinger public_html architecture & .htaccess hardening.
 */
class HostingerConfigTest extends TestCase
{
    private string $projectRoot;

    protected function setUp(): void
    {
        $this->projectRoot = dirname(__DIR__, 2);
    }

    public function test_root_htaccess_blocks_sensitive_paths_and_disables_indexes(): void
    {
        $content = file_get_contents($this->projectRoot . DIRECTORY_SEPARATOR . '.htaccess');
        $this->assertIsString($content);
        $this->assertStringContainsString('Options -Indexes', $content);
        $this->assertStringContainsString('RewriteRule ^\\.well-known/ - [L,NC]', $content);
        $this->assertStringContainsString('RewriteRule (^|/)\\. - [F,L]', $content);

        $wellKnownPos = strpos($content, 'RewriteRule ^\\.well-known/ - [L,NC]');
        $dotfilePos = strpos($content, 'RewriteRule (^|/)\\. - [F,L]');
        $this->assertIsInt($wellKnownPos);
        $this->assertIsInt($dotfilePos);
        $this->assertLessThan($dotfilePos, $wellKnownPos);
        $this->assertStringContainsString('src|vendor|storage|scratch|tests', $content);
        $this->assertStringContainsString('composer\\.(json|lock)', $content);
    }

    public function test_public_htaccess_sets_security_headers_and_blocks_sensitive_files(): void
    {
        $content = file_get_contents($this->projectRoot . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . '.htaccess');
        $this->assertIsString($content);
        $this->assertStringContainsString('Options -Indexes', $content);
        $this->assertStringContainsString('<IfModule mod_headers.c>', $content);
        $this->assertStringContainsString('X-Content-Type-Options "nosniff"', $content);
        $this->assertStringContainsString('X-Frame-Options "SAMEORIGIN"', $content);
        $this->assertStringContainsString('Referrer-Policy "strict-origin-when-cross-origin"', $content);
        $this->assertStringContainsString('Header setifempty Content-Security-Policy', $content);
        $this->assertStringContainsString('https://tile.openstreetmap.org', $content);
        $this->assertStringContainsString('https://api.qrserver.com', $content);
        $this->assertStringContainsString('!^/\\.well-known/', $content);

        // Blocking rules must come BEFORE the physical file passthrough (-f)
        $dotfilePos = strpos($content, 'RewriteRule (^|/)\\. - [F,L]');
        $filePassthroughPos = strpos($content, 'RewriteCond %{REQUEST_FILENAME} -f');
        $this->assertIsInt($dotfilePos);
        $this->assertIsInt($filePassthroughPos);
        $this->assertLessThan($filePassthroughPos, $dotfilePos);
    }

    public function test_storage_uploads_htaccess_denies_access_and_guards_php_flag(): void
    {
        $path = $this->projectRoot . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . '.htaccess';
        $this->assertFileExists($path);

        $content = file_get_contents($path);
        $this->assertIsString($content);
        $this->assertStringContainsString('Options -Indexes', $content);
        $this->assertStringContainsString('Require all denied', $content);
        $this->assertStringContainsString('<IfModule mod_php.c>', $content);
        $this->assertStringContainsString('php_flag engine off', $content);
        $this->assertStringContainsString('RemoveHandler .php', $content);
    }

    public function test_index_php_fails_closed_when_app_base_path_points_to_missing_vendor(): void
    {
        $indexFile = $this->projectRoot . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'index.php';
        $missingDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_missing_app_' . bin2hex(random_bytes(4));

        $descriptors = [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ];

        $env = array_merge($_ENV, [
            'APP_BASE_PATH' => $missingDir,
            'REQUEST_METHOD' => 'GET',
        ]);

        $process = proc_open([PHP_BINARY, $indexFile], $descriptors, $pipes, $this->projectRoot, $env);
        $this->assertIsResource($process);

        fclose($pipes[0]);
        $stdout = stream_get_contents($pipes[1]);
        $stderr = stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        proc_close($process);

        $this->assertIsString($stdout);
        $decoded = json_decode($stdout, true);
        $this->assertIsArray($decoded);
        $this->assertSame('Application configuration error.', $decoded['error'] ?? null);
        // Must not leak server filesystem path in HTTP body
        $this->assertStringNotContainsString($missingDir, $stdout);
        $this->assertIsString($stderr);
    }

    public function test_dangerous_debug_scripts_are_removed_from_repo(): void
    {
        $removedPaths = [
            'scratch',
            'dump_respuestas.php',
            'schema_objetivos.php',
            'test_puntero.php',
            'fix_escaping.js',
            'fix_punteros.js',
        ];

        foreach ($removedPaths as $relPath) {
            $this->assertFileDoesNotExist(
                $this->projectRoot . DIRECTORY_SEPARATOR . $relPath,
                "Dangerous/debug artifact must not exist: {$relPath}"
            );
        }
    }

    public function test_dockerignore_and_gitattributes_exclude_dev_and_secret_artifacts(): void
    {
        $dockerignore = file_get_contents($this->projectRoot . DIRECTORY_SEPARATOR . '.dockerignore');
        $this->assertIsString($dockerignore);
        foreach (['.env', 'vendor/', 'scratch/', 'tests/', '.doc/', '.agents/', '/database_seed.sql', 'storage/uploads/*', '!storage/uploads/.htaccess'] as $entry) {
            $this->assertStringContainsString($entry, $dockerignore);
        }

        $gitattributes = file_get_contents($this->projectRoot . DIRECTORY_SEPARATOR . '.gitattributes');
        $this->assertIsString($gitattributes);
        foreach (['/scratch export-ignore', '/tests export-ignore', '/.doc export-ignore', '/.agents export-ignore', '/database_seed.sql export-ignore'] as $entry) {
            $this->assertStringContainsString($entry, $gitattributes);
        }
    }
}
