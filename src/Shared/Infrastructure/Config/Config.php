<?php

namespace App\Shared\Infrastructure\Config;

class Config {
    private static ?array $env = null;

    public static function load(string $path): void {
        if (self::$env !== null) {
            return;
        }

        if (!file_exists($path)) {
            self::$env = [];
            return;
        }

        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        self::$env = [];

        foreach ($lines as $line) {
            if (strpos(trim($line), '#') === 0) {
                continue;
            }

            $parts = explode('=', $line, 2);
            if (count($parts) === 2) {
                $key = trim($parts[0]);
                $val = trim($parts[1]);
                self::$env[$key] = $val;
                $_ENV[$key] = $val;
            }
        }
    }

    public static function get(string $key, mixed $default = null): mixed {
        if (self::$env === null) {
            self::load(__DIR__ . '/../../../../.env');
        }
        return self::$env[$key] ?? $_ENV[$key] ?? $default;
    }

    public static function isDebug(): bool {
        return self::get('APP_DEBUG') === 'true';
    }
}
