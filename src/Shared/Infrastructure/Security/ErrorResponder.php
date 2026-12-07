<?php

declare(strict_types=1);

namespace App\Shared\Infrastructure\Security;

use App\Shared\Infrastructure\Config\Config;

/**
 * Centralizes server error logging and debug-aware client error messages
 * so raw exception/SQL/path details are never leaked in production.
 */
final class ErrorResponder
{
    public const GENERIC_MESSAGE = 'Ocurrió un error interno del servidor.';

    public static function logAndMessage(\Throwable $e, string $context = 'App'): string
    {
        error_log("[{$context}] " . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());

        return Config::isDebug() ? $e->getMessage() : self::GENERIC_MESSAGE;
    }

    /**
     * @return array{success: false, error: string}
     */
    public static function serverErrorPayload(\Throwable $e, string $context = 'App'): array
    {
        return [
            'success' => false,
            'error' => self::logAndMessage($e, $context),
        ];
    }
}
