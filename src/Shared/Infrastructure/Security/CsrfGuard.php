<?php

declare(strict_types=1);

namespace App\Shared\Infrastructure\Security;

/**
 * Per-session CSRF token and Origin/Referer validation guard (SEC-MED-04).
 */
class CsrfGuard
{
    public static function getOrCreateToken(array &$session): string
    {
        if (
            !isset($session['csrf_token'])
            || !is_string($session['csrf_token'])
            || strlen($session['csrf_token']) < 64
        ) {
            $session['csrf_token'] = bin2hex(random_bytes(32));
        }

        return $session['csrf_token'];
    }

    public static function rotateToken(array &$session): string
    {
        $session['csrf_token'] = bin2hex(random_bytes(32));
        return $session['csrf_token'];
    }

    public static function validateToken(array $session, array $server): bool
    {
        $expected = $session['csrf_token'] ?? '';
        $provided = trim((string) ($server['HTTP_X_CSRF_TOKEN'] ?? ''));

        if (!is_string($expected) || strlen($expected) < 64 || $provided === '') {
            return false;
        }

        return hash_equals($expected, $provided);
    }

    /**
     * Validate Origin (preferred) or Referer origin against allowed origins + server origin.
     * Fails closed if neither Origin nor Referer is present.
     *
     * @param list<string> $allowedOrigins
     */
    public static function validateOriginOrReferer(
        array $server,
        array $allowedOrigins,
        ?string $serverOrigin
    ): bool {
        $origin = trim((string) ($server['HTTP_ORIGIN'] ?? ''));
        if ($origin !== '') {
            return CorsPolicy::isOriginAllowed($origin, $allowedOrigins, $serverOrigin);
        }

        $referer = trim((string) ($server['HTTP_REFERER'] ?? ''));
        if ($referer !== '') {
            $parts = parse_url($referer);
            if (!is_array($parts)) {
                return false;
            }
            $scheme = strtolower((string) ($parts['scheme'] ?? ''));
            $host = strtolower((string) ($parts['host'] ?? ''));
            if (!in_array($scheme, ['http', 'https'], true) || $host === '') {
                return false;
            }
            $port = isset($parts['port']) ? ':' . (int) $parts['port'] : '';
            $refererOrigin = $scheme . '://' . $host . $port;
            return CorsPolicy::isOriginAllowed($refererOrigin, $allowedOrigins, $serverOrigin);
        }

        return false;
    }
}
