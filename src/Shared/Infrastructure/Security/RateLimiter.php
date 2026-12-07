<?php

namespace App\Shared\Infrastructure\Security;

class RateLimiter
{
    private ?string $storageDir;
    /** @var callable(): float */
    private $clock;

    public function __construct(?string $storageDir = null, ?callable $clock = null)
    {
        $this->clock = $clock ?? static fn (): float => microtime(true);

        if ($storageDir !== null) {
            $this->storageDir = $this->ensureWritableDir($storageDir);
            if ($this->storageDir === null) {
                error_log('[RateLimiter] Storage directory is not writable: ' . $storageDir);
            }
            return;
        }

        $basePath = defined('APP_BASE_PATH') ? APP_BASE_PATH : dirname(__DIR__, 4);
        $defaultDir = $basePath . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'ratelimit';
        $resolved = $this->ensureWritableDir($defaultDir);

        if ($resolved === null) {
            $fallbackDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_territorial_ratelimit';
            $resolved = $this->ensureWritableDir($fallbackDir);
        }

        if ($resolved === null) {
            error_log('[RateLimiter] Unable to initialize writable rate limit storage directory.');
        }

        $this->storageDir = $resolved;
    }

    /**
     * Record a hit for ($namespace, $key) within a sliding window.
     *
     * @return array{allowed: bool, remaining: int, retryAfter: int}
     */
    public function hit(string $namespace, string $key, int $maxAttempts, int $windowSeconds): array
    {
        $maxAttempts = max(1, $maxAttempts);
        $windowSeconds = max(1, $windowSeconds);

        if ($this->storageDir === null) {
            return [
                'allowed' => true,
                'remaining' => max(0, $maxAttempts - 1),
                'retryAfter' => 0,
            ];
        }

        $now = (float) ($this->clock)();
        $filename = hash('sha256', $namespace . ':' . $key) . '.json';
        $path = $this->storageDir . DIRECTORY_SEPARATOR . $filename;

        $fp = @fopen($path, 'c+');
        if ($fp === false) {
            error_log('[RateLimiter] Failed to open rate limit file: ' . $path);
            return [
                'allowed' => true,
                'remaining' => max(0, $maxAttempts - 1),
                'retryAfter' => 0,
            ];
        }

        if (!@flock($fp, LOCK_EX)) {
            fclose($fp);
            error_log('[RateLimiter] Failed to lock rate limit file: ' . $path);
            return [
                'allowed' => true,
                'remaining' => max(0, $maxAttempts - 1),
                'retryAfter' => 0,
            ];
        }

        try {
            rewind($fp);
            $raw = stream_get_contents($fp);
            $decoded = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];

            $cutoff = $now - $windowSeconds;
            $timestamps = [];
            if (is_array($decoded)) {
                foreach ($decoded as $ts) {
                    if (is_int($ts) || is_float($ts)) {
                        $val = (float) $ts;
                        if ($val > $cutoff) {
                            $timestamps[] = $val;
                        }
                    }
                }
            }

            if (count($timestamps) >= $maxAttempts) {
                $oldest = min($timestamps);
                $retryAfter = max(1, (int) ceil($oldest + $windowSeconds - $now));
                return [
                    'allowed' => false,
                    'remaining' => 0,
                    'retryAfter' => $retryAfter,
                ];
            }

            $timestamps[] = $now;
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, (string) json_encode(array_values($timestamps)));
            fflush($fp);

            return [
                'allowed' => true,
                'remaining' => max(0, $maxAttempts - count($timestamps)),
                'retryAfter' => 0,
            ];
        } finally {
            flock($fp, LOCK_UN);
            fclose($fp);
            $this->maybeGarbageCollect();
        }
    }

    private function ensureWritableDir(string $dir): ?string
    {
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }

        if (!is_dir($dir) || !is_writable($dir)) {
            return null;
        }

        return rtrim($dir, "/\\");
    }

    private function maybeGarbageCollect(): void
    {
        if ($this->storageDir === null || mt_rand(1, 100) !== 1) {
            return;
        }

        $entries = @scandir($this->storageDir);
        if (!is_array($entries)) {
            return;
        }

        $checked = 0;
        $expireBefore = time() - 3600;

        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..' || !str_ends_with($entry, '.json')) {
                continue;
            }
            if (++$checked > 200) {
                break;
            }

            $filePath = $this->storageDir . DIRECTORY_SEPARATOR . $entry;
            $mtime = @filemtime($filePath);
            if ($mtime !== false && $mtime < $expireBefore) {
                @unlink($filePath);
            }
        }
    }
}
