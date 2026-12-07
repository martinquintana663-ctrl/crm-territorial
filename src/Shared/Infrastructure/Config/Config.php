<?php

namespace App\Shared\Infrastructure\Config;

class Config
{
    private static ?array $env = null;

    /**
     * Load environment variables from a .env file into internal cache.
     *
     * Idempotent: subsequent calls are ignored until reset() is invoked.
     */
    public static function load(string $path): void
    {
        if (self::$env !== null) {
            return;
        }

        self::$env = [];

        if (!is_file($path) || !is_readable($path)) {
            return;
        }

        $content = file_get_contents($path);
        if ($content === false) {
            return;
        }

        // Strip UTF-8 BOM if present
        if (str_starts_with($content, "\xEF\xBB\xBF")) {
            $content = substr($content, 3);
        }

        $lines = preg_split("/\r\n|\n|\r/", $content);
        if ($lines === false) {
            return;
        }

        foreach ($lines as $line) {
            $trimmedLine = ltrim($line);
            if ($trimmedLine === '' || str_starts_with($trimmedLine, '#')) {
                continue;
            }

            // Support optional `export KEY=VALUE` syntax without mangling keys like EXPORT_DIR
            $withoutExport = preg_replace('/^export[ \t]+/', '', $trimmedLine);
            if ($withoutExport === null) {
                continue;
            }

            $eqPos = strpos($withoutExport, '=');
            if ($eqPos === false) {
                continue;
            }

            $key = trim(substr($withoutExport, 0, $eqPos));
            if ($key === '') {
                continue;
            }

            $rawValue = substr($withoutExport, $eqPos + 1);
            self::$env[$key] = self::parseValue($rawValue);
        }
    }

    /**
     * Reset cached environment values (primarily for test isolation).
     */
    public static function reset(): void
    {
        self::$env = null;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        if (self::$env === null) {
            $defaultEnvPath = defined('APP_BASE_PATH')
                ? APP_BASE_PATH . DIRECTORY_SEPARATOR . '.env'
                : dirname(__DIR__, 4) . DIRECTORY_SEPARATOR . '.env';
            self::load($defaultEnvPath);
        }

        if (array_key_exists($key, self::$env)) {
            return self::$env[$key];
        }

        if (array_key_exists($key, $_ENV)) {
            return $_ENV[$key];
        }

        $envValue = getenv($key);
        if ($envValue !== false) {
            return $envValue;
        }

        return $default;
    }

    public static function isDebug(): bool
    {
        return strtolower((string) self::get('APP_DEBUG', 'false')) === 'true';
    }

    private static function parseValue(string $raw): string
    {
        $ltrimmed = ltrim($raw, " \t");
        if ($ltrimmed === '') {
            return '';
        }

        $firstChar = $ltrimmed[0];
        if ($firstChar === '"') {
            return self::parseDoubleQuoted($ltrimmed);
        }

        if ($firstChar === "'") {
            return self::parseSingleQuoted($ltrimmed);
        }

        // Unquoted value: strip inline comment only when `#` is preceded by horizontal whitespace
        if (preg_match('/^(.*?)[ \t]+#.*$/', $raw, $matches)) {
            return trim($matches[1]);
        }

        return trim($raw);
    }

    private static function parseDoubleQuoted(string $value): string
    {
        $len = strlen($value);
        $result = '';
        $closed = false;

        for ($i = 1; $i < $len; $i++) {
            $char = $value[$i];

            if ($char === '\\' && $i + 1 < $len) {
                $next = $value[$i + 1];
                $result .= match ($next) {
                    '"' => '"',
                    '\\' => '\\',
                    'n' => "\n",
                    'r' => "\r",
                    't' => "\t",
                    '$' => '$',
                    default => '\\' . $next,
                };
                $i++;
                continue;
            }

            if ($char === '"') {
                $closed = true;
                break;
            }

            $result .= $char;
        }

        // Fail-safe for malformed unclosed quotes: return trimmed raw value without throwing
        return $closed ? $result : trim($value);
    }

    private static function parseSingleQuoted(string $value): string
    {
        $closingPos = strpos($value, "'", 1);
        if ($closingPos === false) {
            return trim($value);
        }

        return substr($value, 1, $closingPos - 1);
    }
}
