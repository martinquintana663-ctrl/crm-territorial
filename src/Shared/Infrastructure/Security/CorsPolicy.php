<?php

declare(strict_types=1);

namespace App\Shared\Infrastructure\Security;

/**
 * Strict CORS policy helper (SEC-MED-04).
 *
 * Replaces wildcard Access-Control-Allow-Origin: * with exact origin matching
 * against same-origin (server origin) and an explicit CORS_ALLOWED_ORIGINS list.
 */
class CorsPolicy
{
    /**
     * Normalize an origin string to scheme://host[:port].
     * Rejects wildcards, paths, queries, fragments, credentials, or non-http(s) schemes.
     */
    public static function normalizeOrigin(string $origin): ?string
    {
        $origin = trim($origin);
        if ($origin === '' || $origin === '*') {
            return null;
        }

        // Remove trailing slash only if it is the sole path char (e.g. from env config)
        $origin = rtrim($origin, '/');

        $parts = parse_url($origin);
        if (!is_array($parts)) {
            return null;
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));
        if (!in_array($scheme, ['http', 'https'], true) || $host === '') {
            return null;
        }

        // Reject paths, queries, fragments, or userinfo in Origin
        if (
            isset($parts['path']) && $parts['path'] !== ''
            || isset($parts['query'])
            || isset($parts['fragment'])
            || isset($parts['user'])
            || isset($parts['pass'])
        ) {
            return null;
        }

        $port = isset($parts['port']) ? (int) $parts['port'] : null;
        if ($port !== null && ($port < 1 || $port > 65535)) {
            return null;
        }

        // Strip default ports
        if (($scheme === 'http' && $port === 80) || ($scheme === 'https' && $port === 443)) {
            $port = null;
        }

        return $scheme . '://' . $host . ($port !== null ? ':' . $port : '');
    }

    /**
     * Parse comma-separated CORS_ALLOWED_ORIGINS env value.
     * Wildcard "*" entries are explicitly ignored.
     *
     * @return list<string>
     */
    public static function parseAllowedOrigins(?string $raw): array
    {
        if ($raw === null || trim($raw) === '') {
            return [];
        }

        $result = [];
        foreach (explode(',', $raw) as $entry) {
            $normalized = self::normalizeOrigin($entry);
            if ($normalized !== null && !in_array($normalized, $result, true)) {
                $result[] = $normalized;
            }
        }
        return $result;
    }

    /**
     * Derive the server's own origin from HTTP_HOST and HTTPS status.
     */
    public static function resolveServerOrigin(array $server, bool $isHttps): ?string
    {
        $host = strtolower(trim((string) ($server['HTTP_HOST'] ?? '')));
        if ($host === '') {
            return null;
        }

        // Allow standard hostnames, IPv4, or bracketed IPv6 with optional :port
        $validHost = preg_match('/^([a-z0-9.\-]+|\[[0-9a-f:]+\])(:\d{1,5})?$/i', $host) === 1;
        if (!$validHost) {
            return null;
        }

        $scheme = $isHttps ? 'https' : 'http';
        return self::normalizeOrigin($scheme . '://' . $host);
    }

    /**
     * Check whether a request Origin is allowed (exact match against serverOrigin or allowedOrigins).
     *
     * @param list<string> $allowedOrigins
     */
    public static function isOriginAllowed(string $origin, array $allowedOrigins, ?string $serverOrigin): bool
    {
        $normalized = self::normalizeOrigin($origin);
        if ($normalized === null) {
            return false;
        }

        if ($serverOrigin !== null && $normalized === $serverOrigin) {
            return true;
        }

        return in_array($normalized, $allowedOrigins, true);
    }
}
