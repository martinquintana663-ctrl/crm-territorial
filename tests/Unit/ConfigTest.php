<?php

namespace Tests\Unit;

use App\Shared\Infrastructure\Config\Config;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for Config (.env parser and lookup precedence).
 */
class ConfigTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        Config::reset();
        $this->tempDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_config_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        Config::reset();
        foreach (scandir($this->tempDir) ?: [] as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            @unlink($this->tempDir . DIRECTORY_SEPARATOR . $item);
        }
        @rmdir($this->tempDir);
    }

    private function writeEnv(string $content): string
    {
        $path = $this->tempDir . DIRECTORY_SEPARATOR . '.env';
        file_put_contents($path, $content);
        return $path;
    }

    public function test_parses_bom_crlf_and_export_prefixes(): void
    {
        $path = $this->writeEnv(
            "\xEF\xBB\xBFDB_HOST=127.0.0.1\r\n"
            . "export DB_PORT=3306\r\n"
            . "export\tDB_USER=root\r\n"
            . "EXPORT_DIR=/tmp/exports\r\n"
            . "# Full comment line\r\n"
            . "   # Indented comment\r\n"
            . "=missing_key\r\n"
        );

        Config::load($path);

        $this->assertSame('127.0.0.1', Config::get('DB_HOST'));
        $this->assertSame('3306', Config::get('DB_PORT'));
        $this->assertSame('root', Config::get('DB_USER'));
        $this->assertSame('/tmp/exports', Config::get('EXPORT_DIR'));
        $this->assertNull(Config::get(''));
    }

    public function test_parses_double_quoted_values_with_hashes_and_escapes(): void
    {
        $path = $this->writeEnv(implode("\n", [
            'DB_PASS="P@ss#123!\"quoted\"\\\\end" # inline comment',
            'MULTILINE="line1\nline2\tindented"',
            'LITERAL_BACKSLASH_N="foo\\\\nbar"',
            'DOLLAR_VAL="cost\$100"',
            'WIN_PATH="C:\xampp\htdocs"',
            'UNCLOSED="still_raw',
        ]));

        Config::load($path);

        $this->assertSame('P@ss#123!"quoted"\\end', Config::get('DB_PASS'));
        $this->assertSame("line1\nline2\tindented", Config::get('MULTILINE'));
        $this->assertSame('foo\\nbar', Config::get('LITERAL_BACKSLASH_N'));
        $this->assertSame('cost$100', Config::get('DOLLAR_VAL'));
        $this->assertSame('C:\xampp\htdocs', Config::get('WIN_PATH'));
        $this->assertSame('"still_raw', Config::get('UNCLOSED'));
    }

    public function test_parses_single_quoted_values_literally(): void
    {
        $path = $this->writeEnv(implode("\n", [
            "DB_PASS='P@ss#123!\\n\$raw' # trailing comment",
            "EMPTY_SINGLE=''",
            "UNCLOSED_SINGLE='abc",
        ]));

        Config::load($path);

        $this->assertSame('P@ss#123!\\n$raw', Config::get('DB_PASS'));
        $this->assertSame('', Config::get('EMPTY_SINGLE', 'fallback'));
        $this->assertSame("'abc", Config::get('UNCLOSED_SINGLE'));
    }

    public function test_parses_unquoted_values_and_inline_comments(): void
    {
        $path = $this->writeEnv(implode("\n", [
            'DB_PASS=secret#123',
            'COLOR=#ff0000',
            'DB_PORT=3306 # default mysql port',
            "APP_ENV=production\t# tab comment",
            'EMPTY_WITH_COMMENT= # comment only',
            'EMPTY_PLAIN=',
            'EMPTY_SPACES=   ',
            'EMPTY_DOUBLE=""',
            'DSN=a=1;b=2',
            'B64="abc=="',
        ]));

        Config::load($path);

        $this->assertSame('secret#123', Config::get('DB_PASS'));
        $this->assertSame('#ff0000', Config::get('COLOR'));
        $this->assertSame('3306', Config::get('DB_PORT'));
        $this->assertSame('production', Config::get('APP_ENV'));
        $this->assertSame('', Config::get('EMPTY_WITH_COMMENT', 'fallback'));
        $this->assertSame('', Config::get('EMPTY_PLAIN', 'fallback'));
        $this->assertSame('', Config::get('EMPTY_SPACES', 'fallback'));
        $this->assertSame('', Config::get('EMPTY_DOUBLE', 'fallback'));
        $this->assertSame('a=1;b=2', Config::get('DSN'));
        $this->assertSame('abc==', Config::get('B64'));
    }

    public function test_does_not_fallback_to_server_superglobal(): void
    {
        $path = $this->writeEnv("APP_ENV=testing\n");
        Config::load($path);

        $_SERVER['TEST_SERVER_ONLY_SECRET'] = 'should-not-leak';
        try {
            $this->assertSame('default-val', Config::get('TEST_SERVER_ONLY_SECRET', 'default-val'));
        } finally {
            unset($_SERVER['TEST_SERVER_ONLY_SECRET']);
        }
    }

    public function test_load_does_not_mutate_env_superglobal_and_reset_clears_cache(): void
    {
        $key = 'CRM_TEST_ISOLATION_KEY_' . bin2hex(random_bytes(4));
        $path = $this->writeEnv("{$key}=first\n");

        Config::load($path);
        $this->assertSame('first', Config::get($key));
        $this->assertArrayNotHasKey($key, $_ENV);

        // Second load without reset is a no-op
        $path2 = $this->tempDir . DIRECTORY_SEPARATOR . '.env.second';
        file_put_contents($path2, "{$key}=second\n");
        Config::load($path2);
        $this->assertSame('first', Config::get($key));

        // After reset, new file loads cleanly
        Config::reset();
        Config::load($path2);
        $this->assertSame('second', Config::get($key));
    }

    public function test_is_debug_handles_quoted_and_commented_values(): void
    {
        $path = $this->writeEnv("APP_DEBUG=\"true\" # local dev\n");
        Config::load($path);
        $this->assertTrue(Config::isDebug());

        Config::reset();
        $path2 = $this->tempDir . DIRECTORY_SEPARATOR . '.env.prod';
        file_put_contents($path2, "APP_DEBUG=false # prod\n");
        Config::load($path2);
        $this->assertFalse(Config::isDebug());
    }

    public function test_load_handles_missing_file_or_directory_safely(): void
    {
        Config::load($this->tempDir); // directory, not a file
        $this->assertSame('fallback', Config::get('NON_EXISTENT_KEY', 'fallback'));

        Config::reset();
        Config::load($this->tempDir . DIRECTORY_SEPARATOR . 'does_not_exist.env');
        $this->assertSame('fallback', Config::get('NON_EXISTENT_KEY', 'fallback'));
    }
}
