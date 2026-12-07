<?php

namespace App\Shared\Infrastructure\Storage;

/**
 * Validates uploaded attachments and prepares safe download headers (SEC-HIGH-07).
 *
 * Enforces a server-side size limit, strict extension-to-real-MIME allowlist
 * via finfo (never trusting client Content-Type), CSPRNG storage filenames,
 * and fail-closed download MIME/filename sanitization.
 */
class UploadSecurity
{
    public const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

    /**
     * Allowed extensions mapped to accepted finfo real MIME types.
     * Deliberately excludes HTML, SVG, XML, PHP, and executable formats.
     *
     * @var array<string, list<string>>
     */
    public const ALLOWED_EXTENSION_MIMES = [
        'jpg'  => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'png'  => ['image/png'],
        'webp' => ['image/webp'],
        'gif'  => ['image/gif'],
        'pdf'  => ['application/pdf'],
        'txt'  => ['text/plain'],
        'doc'  => ['application/msword', 'application/CDFV2', 'application/octet-stream'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
        'xls'  => ['application/vnd.ms-excel', 'application/CDFV2', 'application/octet-stream'],
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip'],
    ];

    /**
     * Safe MIME types permitted on download (excludes application/zip & octet-stream fallback).
     *
     * @var list<string>
     */
    public const SAFE_DOWNLOAD_MIMES = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'application/pdf',
        'text/plain',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    /**
     * Validate a temporary uploaded file before moving it into permanent storage.
     *
     * @return array{extension: string, mime: string, storedName: string, safeOriginalName: string, size: int}
     * @throws \InvalidArgumentException On invalid size, extension, or MIME mismatch.
     * @throws \RuntimeException If fileinfo extension is unavailable.
     */
    public static function validateUpload(string $tmpPath, string $originalName, ?int $maxBytes = null): array
    {
        $limit = $maxBytes ?? self::MAX_FILE_SIZE;

        if (!is_file($tmpPath) || !is_readable($tmpPath)) {
            throw new \InvalidArgumentException('El archivo temporal no es accesible.');
        }

        $actualSize = filesize($tmpPath);
        if ($actualSize === false || $actualSize <= 0) {
            throw new \InvalidArgumentException('El archivo está vacío.');
        }
        if ($actualSize > $limit) {
            $maxMb = round($limit / (1024 * 1024), 1);
            throw new \InvalidArgumentException("El archivo supera el tamaño máximo permitido ({$maxMb} MB).");
        }

        $cleanInputName = trim(str_replace("\0", '', $originalName));
        $extension = strtolower((string) pathinfo($cleanInputName, PATHINFO_EXTENSION));
        if ($extension === '' || !isset(self::ALLOWED_EXTENSION_MIMES[$extension])) {
            throw new \InvalidArgumentException('Tipo de archivo no permitido.');
        }

        $detectedMime = self::detectRealMime($tmpPath);
        $allowedMimes = self::ALLOWED_EXTENSION_MIMES[$extension];
        if (!in_array($detectedMime, $allowedMimes, true)) {
            throw new \InvalidArgumentException('El contenido real del archivo no coincide con su extensión permitida.');
        }

        // Canonicalize Office MIME when finfo reports generic ZIP/CDFV2
        $canonicalMime = match ($extension) {
            'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'doc'  => 'application/msword',
            'xls'  => 'application/vnd.ms-excel',
            default => $detectedMime,
        };

        return [
            'extension'        => $extension,
            'mime'             => $canonicalMime,
            'storedName'       => bin2hex(random_bytes(16)) . '.' . $extension,
            'safeOriginalName' => self::sanitizeDownloadFilename($cleanInputName),
            'size'             => $actualSize,
        ];
    }

    /**
     * Resolve a safe Content-Type for downloading a stored file (fail-closed to octet-stream).
     */
    public static function resolveSafeDownloadMime(string $filePath): string
    {
        try {
            $detected = self::detectRealMime($filePath);
            if (in_array($detected, self::SAFE_DOWNLOAD_MIMES, true)) {
                return $detected;
            }
        } catch (\Throwable) {
            // Fall through to fail-closed default
        }

        return 'application/octet-stream';
    }

    /**
     * Sanitize a filename for safe storage and Content-Disposition header emission.
     */
    public static function sanitizeDownloadFilename(string $filename): string
    {
        // Strip path components (both Unix and Windows separators)
        $base = str_replace('\\', '/', $filename);
        $base = basename($base);

        // Strip control characters, quotes, semicolons, and HTML-dangerous chars
        $clean = preg_replace('/[\x00-\x1F\x7F"\\\\;<>`\'&]/', '', $base) ?? '';
        $clean = ltrim(trim($clean), '.');

        if ($clean === '') {
            return 'archivo';
        }

        if (strlen($clean) > 150) {
            $ext = pathinfo($clean, PATHINFO_EXTENSION);
            $stem = pathinfo($clean, PATHINFO_FILENAME);
            $maxStem = $ext !== '' ? max(1, 150 - strlen($ext) - 1) : 150;
            $clean = substr($stem, 0, $maxStem) . ($ext !== '' ? '.' . $ext : '');
        }

        return $clean;
    }

    private static function detectRealMime(string $filePath): string
    {
        if (!class_exists(\finfo::class)) {
            throw new \RuntimeException('La extensión fileinfo de PHP es obligatoria para validar archivos.');
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($filePath);
        if (!is_string($mime) || $mime === '') {
            throw new \RuntimeException('No se pudo detectar el tipo MIME real del archivo.');
        }

        return strtolower(trim(explode(';', $mime, 2)[0]));
    }
}
