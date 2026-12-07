<?php

namespace App\Shared\Infrastructure\Storage;

use App\Shared\Infrastructure\Config\Config;

/**
 * Resolves and validates local upload storage paths.
 *
 * Centralizes STORAGE_PATH configuration, restricts directory creation
 * permissions to 0750, and prevents path traversal via realpath() containment.
 */
class StoragePath
{
    public const DIR_PERMISSIONS = 0750;

    /**
     * Resolve the base uploads directory.
     *
     * Priority:
     * 1. Explicit $configuredPath (when non-empty)
     * 2. STORAGE_PATH from Config (when $configuredPath is null and env is non-empty)
     * 3. Default: <project_root>/storage/uploads
     *
     * Relative configured paths are resolved against <project_root>, never CWD.
     */
    public static function basePath(?string $configuredPath = null, ?string $projectRoot = null): string
    {
        $root = rtrim($projectRoot ?? dirname(__DIR__, 4), "/\\");
        $raw = $configuredPath !== null ? $configuredPath : Config::get('STORAGE_PATH');
        $trimmed = is_string($raw) ? trim($raw) : '';

        if ($trimmed === '') {
            return $root . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'uploads';
        }

        if (self::isAbsolutePath($trimmed)) {
            $normalized = rtrim($trimmed, "/\\");
            return $normalized !== '' ? $normalized : $trimmed;
        }

        $normalized = rtrim($trimmed, "/\\");
        return $root . DIRECTORY_SEPARATOR . ltrim($normalized, "/\\");
    }

    /**
     * Ensure a relative subdirectory exists under the storage base path with 0750 permissions.
     *
     * @throws \InvalidArgumentException If the relative subdirectory contains traversal or unsafe characters.
     * @throws \RuntimeException If the directory cannot be created or is not writable.
     */
    public static function ensureSubdir(string $relativeSubdir, ?string $basePath = null): string
    {
        if (self::hasUnsafePathChars($relativeSubdir)) {
            throw new \InvalidArgumentException('Invalid storage subdirectory.');
        }

        $base = rtrim($basePath ?? self::basePath(), "/\\");
        $segments = array_values(array_filter(
            preg_split('#[/\\\\]+#', $relativeSubdir) ?: [],
            static fn (string $segment): bool => $segment !== ''
        ));

        foreach ($segments as $segment) {
            if ($segment === '.' || $segment === '..') {
                throw new \InvalidArgumentException('Directory traversal is not allowed in storage subdirectory.');
            }
        }

        $targetDir = $segments === []
            ? $base
            : $base . DIRECTORY_SEPARATOR . implode(DIRECTORY_SEPARATOR, $segments);

        if (!is_dir($targetDir) && !@mkdir($targetDir, self::DIR_PERMISSIONS, true) && !is_dir($targetDir)) {
            throw new \RuntimeException('Unable to create storage directory.');
        }

        if (!is_writable($targetDir)) {
            throw new \RuntimeException('Storage directory is not writable.');
        }

        return $targetDir;
    }

    /**
     * Resolve an existing file path safely inside the storage base path (and optional tenant subdirectory).
     *
     * Returns canonical realpath() string on success, or null if the file does not exist
     * or falls outside the allowed root (fail-closed).
     */
    public static function resolveExisting(
        string $relativePath,
        ?string $basePath = null,
        ?int $tenantId = null
    ): ?string {
        if ($relativePath === '' || self::hasUnsafePathChars($relativePath)) {
            return null;
        }

        if (
            self::isAbsolutePath($relativePath)
            || str_starts_with($relativePath, '/')
            || str_starts_with($relativePath, '\\')
        ) {
            return null;
        }

        $base = $basePath ?? self::basePath();
        $baseReal = realpath($base);
        if ($baseReal === false || !is_dir($baseReal)) {
            return null;
        }

        $normalizedRelative = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $relativePath);
        $candidate = $baseReal . DIRECTORY_SEPARATOR . $normalizedRelative;
        $fileReal = realpath($candidate);

        if ($fileReal === false || !is_file($fileReal)) {
            return null;
        }

        $allowedRoot = rtrim($baseReal, "/\\") . DIRECTORY_SEPARATOR;
        if ($tenantId !== null) {
            $allowedRoot .= $tenantId . DIRECTORY_SEPARATOR;
        }

        if (!str_starts_with($fileReal, $allowedRoot)) {
            return null;
        }

        return $fileReal;
    }

    private static function isAbsolutePath(string $path): bool
    {
        return (bool) preg_match('#^([A-Za-z]:[\\\\/]|/|\\\\\\\\)#', $path);
    }

    private static function hasUnsafePathChars(string $path): bool
    {
        return str_contains($path, "\0");
    }
}
