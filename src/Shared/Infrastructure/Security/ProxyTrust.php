<?php

namespace App\Shared\Infrastructure\Security;

class ProxyTrust
{
    private const IPV4_MAPPED_IPV6_PREFIX = "\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xff\xff";

    /**
     * Parses a comma-separated list of trusted proxy IPs/CIDRs.
     * Trims entries and drops empty strings or wildcard "*" entries.
     *
     * @return string[]
     */
    public static function parseTrustedProxies(?string $raw): array
    {
        if ($raw === null || trim($raw) === '') {
            return [];
        }

        $entries = [];
        foreach (explode(',', $raw) as $token) {
            $trimmed = trim($token);
            if ($trimmed === '' || $trimmed === '*') {
                continue;
            }
            $entries[] = $trimmed;
        }

        return $entries;
    }

    /**
     * Checks whether an IP address matches any trusted proxy exact IP or CIDR range.
     * Normalizes IPv4-mapped IPv6 addresses (::ffff:a.b.c.d) to IPv4 and silently
     * ignores malformed trusted proxy entries.
     *
     * @param string[] $trustedProxies
     */
    public static function isTrustedProxy(string $ip, array $trustedProxies): bool
    {
        if ($trustedProxies === []) {
            return false;
        }

        $ipBin = self::normalizeIpToBinary($ip);
        if ($ipBin === null) {
            return false;
        }

        foreach ($trustedProxies as $entry) {
            if (!is_string($entry)) {
                continue;
            }

            $trimmed = trim($entry);
            if ($trimmed === '' || $trimmed === '*') {
                continue;
            }

            if (str_contains($trimmed, '/')) {
                if (self::matchesCidr($ipBin, $trimmed)) {
                    return true;
                }
                continue;
            }

            $entryBin = self::normalizeIpToBinary($trimmed);
            if ($entryBin !== null && $ipBin === $entryBin) {
                return true;
            }
        }

        return false;
    }

    /**
     * Resolves the real client IP address from server variables, only trusting
     * X-Forwarded-For when REMOTE_ADDR belongs to a configured trusted proxy.
     *
     * @param array<string, mixed> $server
     * @param string[] $trustedProxies
     */
    public static function resolveClientIp(array $server, array $trustedProxies): string
    {
        $remoteAddr = isset($server['REMOTE_ADDR']) && is_string($server['REMOTE_ADDR'])
            ? trim($server['REMOTE_ADDR'])
            : '';

        if (filter_var($remoteAddr, FILTER_VALIDATE_IP) === false) {
            return 'unknown';
        }

        if (!self::isTrustedProxy($remoteAddr, $trustedProxies)) {
            return $remoteAddr;
        }

        $xff = isset($server['HTTP_X_FORWARDED_FOR']) && is_string($server['HTTP_X_FORWARDED_FOR'])
            ? trim($server['HTTP_X_FORWARDED_FOR'])
            : '';

        if ($xff === '') {
            return $remoteAddr;
        }

        $tokens = explode(',', $xff);
        $leftmostValidTrusted = null;

        for ($i = count($tokens) - 1; $i >= 0; $i--) {
            $candidate = trim($tokens[$i]);

            if (filter_var($candidate, FILTER_VALIDATE_IP) === false) {
                return $remoteAddr;
            }

            if (self::isTrustedProxy($candidate, $trustedProxies)) {
                $leftmostValidTrusted = $candidate;
                continue;
            }

            return $candidate;
        }

        return $leftmostValidTrusted ?? $remoteAddr;
    }

    /**
     * Determines whether the incoming request is HTTPS, only trusting
     * X-Forwarded-Proto when REMOTE_ADDR is a valid IP in $trustedProxies.
     *
     * @param array<string, mixed> $server
     * @param string[] $trustedProxies
     */
    public static function isHttps(array $server, array $trustedProxies): bool
    {
        if (!empty($server['HTTPS']) && strtolower(trim((string) $server['HTTPS'])) !== 'off') {
            return true;
        }

        $remoteAddr = isset($server['REMOTE_ADDR']) && is_string($server['REMOTE_ADDR'])
            ? trim($server['REMOTE_ADDR'])
            : '';

        if (filter_var($remoteAddr, FILTER_VALIDATE_IP) === false) {
            return false;
        }

        if (!self::isTrustedProxy($remoteAddr, $trustedProxies)) {
            return false;
        }

        $forwardedProto = isset($server['HTTP_X_FORWARDED_PROTO']) && is_string($server['HTTP_X_FORWARDED_PROTO'])
            ? $server['HTTP_X_FORWARDED_PROTO']
            : '';

        if (trim($forwardedProto) === '') {
            return false;
        }

        $firstProto = strtolower(trim(explode(',', $forwardedProto, 2)[0]));
        return $firstProto === 'https';
    }

    private static function normalizeIpToBinary(string $ip): ?string
    {
        $trimmed = trim($ip);
        if ($trimmed === '' || filter_var($trimmed, FILTER_VALIDATE_IP) === false) {
            return null;
        }

        $binary = @inet_pton($trimmed);
        if ($binary === false) {
            return null;
        }

        if (strlen($binary) === 16 && str_starts_with($binary, self::IPV4_MAPPED_IPV6_PREFIX)) {
            return substr($binary, 12, 4);
        }

        return $binary;
    }

    private static function matchesCidr(string $ipBin, string $cidr): bool
    {
        if (substr_count($cidr, '/') !== 1) {
            return false;
        }

        [$subnet, $prefixStr] = explode('/', $cidr, 2);
        $subnet = trim($subnet);
        $prefixStr = trim($prefixStr);

        if ($subnet === '' || $prefixStr === '' || !ctype_digit($prefixStr)) {
            return false;
        }

        if (filter_var($subnet, FILTER_VALIDATE_IP) === false) {
            return false;
        }

        $subnetBin = @inet_pton($subnet);
        if ($subnetBin === false) {
            return false;
        }

        $prefix = (int) $prefixStr;
        $maxBits = strlen($subnetBin) * 8;

        if ($prefix < 0 || $prefix > $maxBits) {
            return false;
        }

        // Normalize IPv4-mapped IPv6 CIDR (e.g. ::ffff:10.0.0.0/104) to IPv4 CIDR
        if (
            strlen($subnetBin) === 16
            && $prefix >= 96
            && str_starts_with($subnetBin, self::IPV4_MAPPED_IPV6_PREFIX)
        ) {
            $subnetBin = substr($subnetBin, 12, 4);
            $prefix -= 96;
        }

        if (strlen($ipBin) !== strlen($subnetBin)) {
            return false;
        }

        $fullBytes = intdiv($prefix, 8);
        $remainingBits = $prefix % 8;

        if ($fullBytes > 0 && substr($ipBin, 0, $fullBytes) !== substr($subnetBin, 0, $fullBytes)) {
            return false;
        }

        if ($remainingBits > 0) {
            $mask = (0xFF << (8 - $remainingBits)) & 0xFF;
            if ((ord($ipBin[$fullBytes]) & $mask) !== (ord($subnetBin[$fullBytes]) & $mask)) {
                return false;
            }
        }

        return true;
    }
}
