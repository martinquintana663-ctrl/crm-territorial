<?php

namespace Tests\Unit;

use App\Shared\Infrastructure\Security\ProxyTrust;
use PHPUnit\Framework\TestCase;

class ProxyTrustTest extends TestCase
{
    // -------------------------------------------------------------------------
    // parseTrustedProxies
    // -------------------------------------------------------------------------

    public function test_parse_trusted_proxies_handles_null_and_empty_values(): void
    {
        $this->assertSame([], ProxyTrust::parseTrustedProxies(null));
        $this->assertSame([], ProxyTrust::parseTrustedProxies(''));
        $this->assertSame([], ProxyTrust::parseTrustedProxies('   ,  , '));
    }

    public function test_parse_trusted_proxies_trims_and_drops_wildcards_and_empty_entries(): void
    {
        $parsed = ProxyTrust::parseTrustedProxies(' 127.0.0.1 , *, 10.0.0.0/8, , ::1 , * ');
        $this->assertSame(['127.0.0.1', '10.0.0.0/8', '::1'], $parsed);
    }

    // -------------------------------------------------------------------------
    // isTrustedProxy (IPv4, IPv6, CIDR, IPv4-mapped IPv6, malformed CIDRs)
    // -------------------------------------------------------------------------

    public function test_is_trusted_proxy_matches_ipv4_exact_and_cidrs(): void
    {
        $this->assertTrue(ProxyTrust::isTrustedProxy('10.25.30.40', ['10.0.0.0/8']));
        $this->assertFalse(ProxyTrust::isTrustedProxy('11.0.0.1', ['10.0.0.0/8']));

        $this->assertTrue(ProxyTrust::isTrustedProxy('192.168.1.254', ['192.168.1.0/24']));
        $this->assertFalse(ProxyTrust::isTrustedProxy('192.168.2.1', ['192.168.1.0/24']));

        $this->assertTrue(ProxyTrust::isTrustedProxy('172.16.0.5', ['172.16.0.5/32']));
        $this->assertFalse(ProxyTrust::isTrustedProxy('172.16.0.6', ['172.16.0.5/32']));

        $this->assertTrue(ProxyTrust::isTrustedProxy('203.0.113.10', ['0.0.0.0/0']));
        $this->assertFalse(ProxyTrust::isTrustedProxy('2001:db8::1', ['0.0.0.0/0']));
    }

    public function test_is_trusted_proxy_matches_ipv6_exact_and_cidrs(): void
    {
        $this->assertTrue(ProxyTrust::isTrustedProxy('::1', ['::1']));
        $this->assertTrue(ProxyTrust::isTrustedProxy('0:0:0:0:0:0:0:1', ['::1']));
        $this->assertFalse(ProxyTrust::isTrustedProxy('::2', ['::1']));

        $this->assertTrue(ProxyTrust::isTrustedProxy('fc00::1', ['fc00::/7']));
        $this->assertTrue(ProxyTrust::isTrustedProxy('fd12:3456:789a::1', ['fc00::/7']));
        $this->assertFalse(ProxyTrust::isTrustedProxy('fe80::1', ['fc00::/7']));

        $this->assertTrue(ProxyTrust::isTrustedProxy('2001:db8::1', ['::/0']));
        $this->assertFalse(ProxyTrust::isTrustedProxy('192.168.1.1', ['::/0']));
    }

    public function test_is_trusted_proxy_normalizes_ipv4_mapped_ipv6(): void
    {
        $this->assertTrue(ProxyTrust::isTrustedProxy('::ffff:127.0.0.1', ['127.0.0.1']));
        $this->assertTrue(ProxyTrust::isTrustedProxy('::ffff:127.0.0.1', ['127.0.0.0/8']));
        $this->assertTrue(ProxyTrust::isTrustedProxy('127.0.0.1', ['::ffff:127.0.0.1']));
        $this->assertTrue(ProxyTrust::isTrustedProxy('::ffff:10.1.2.3', ['::ffff:10.0.0.0/104']));
        $this->assertFalse(ProxyTrust::isTrustedProxy('::ffff:192.168.1.1', ['127.0.0.0/8']));
    }

    public function test_is_trusted_proxy_rejects_malformed_cidrs_and_wildcards_silently(): void
    {
        $malformed = [
            '10.0.0.0/33',
            '10.0.0.0/-1',
            '10.0.0.0/abc',
            '10.0.0.0/',
            '10.0.0.0/8/16',
            'fc00::/129',
            '*',
            'not-an-ip/24',
            '',
        ];

        $this->assertFalse(ProxyTrust::isTrustedProxy('10.0.0.1', $malformed));
        $this->assertFalse(ProxyTrust::isTrustedProxy('fc00::1', $malformed));
        $this->assertFalse(ProxyTrust::isTrustedProxy('not-an-ip', ['10.0.0.0/8']));
    }

    // -------------------------------------------------------------------------
    // resolveClientIp
    // -------------------------------------------------------------------------

    public function test_resolve_client_ip_ignores_spoofed_xff_from_untrusted_client(): void
    {
        $server = [
            'REMOTE_ADDR' => '198.51.100.25',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.99, 127.0.0.1',
        ];

        // Empty trusted proxies
        $this->assertSame('198.51.100.25', ProxyTrust::resolveClientIp($server, []));
        // Trusted proxies configured, but REMOTE_ADDR is not among them
        $this->assertSame('198.51.100.25', ProxyTrust::resolveClientIp($server, ['10.0.0.0/8', '127.0.0.1']));
    }

    public function test_resolve_client_ip_walks_right_to_left_through_single_and_multi_hop_proxies(): void
    {
        $trusted = ['10.0.0.0/8', '172.16.0.0/12'];

        // Single hop trusted proxy with spoofed leftmost IP
        $singleHop = [
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_FOR' => '1.1.1.1, 203.0.113.50',
        ];
        $this->assertSame('203.0.113.50', ProxyTrust::resolveClientIp($singleHop, $trusted));

        // Multi-hop trusted proxies with spoofed leftmost IP
        $multiHop = [
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_FOR' => '8.8.8.8, 203.0.113.77, 172.16.5.4, 10.0.0.2',
        ];
        $this->assertSame('203.0.113.77', ProxyTrust::resolveClientIp($multiHop, $trusted));
    }

    public function test_resolve_client_ip_returns_leftmost_valid_ip_when_all_xff_entries_are_trusted(): void
    {
        $server = [
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_FOR' => '10.0.0.3, 10.0.0.2',
        ];

        $this->assertSame('10.0.0.3', ProxyTrust::resolveClientIp($server, ['10.0.0.0/8']));
    }

    public function test_resolve_client_ip_fails_safe_to_remote_addr_on_malformed_xff_entry(): void
    {
        // Attacker injects valid IP on the left and malformed token before trusted proxy
        $server = [
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.50, not-an-ip, 10.0.0.2',
        ];

        $this->assertSame('10.0.0.1', ProxyTrust::resolveClientIp($server, ['10.0.0.0/8']));

        // Trailing comma / empty token
        $trailingComma = [
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.50, ',
        ];
        $this->assertSame('10.0.0.1', ProxyTrust::resolveClientIp($trailingComma, ['10.0.0.0/8']));
    }

    public function test_resolve_client_ip_returns_unknown_when_remote_addr_missing_or_invalid(): void
    {
        $this->assertSame('unknown', ProxyTrust::resolveClientIp([], ['10.0.0.0/8']));
        $this->assertSame('unknown', ProxyTrust::resolveClientIp(['REMOTE_ADDR' => 'invalid-ip'], ['10.0.0.0/8']));
    }

    // -------------------------------------------------------------------------
    // isHttps
    // -------------------------------------------------------------------------

    public function test_is_https_detects_direct_https_values(): void
    {
        $this->assertTrue(ProxyTrust::isHttps(['HTTPS' => 'on'], []));
        $this->assertTrue(ProxyTrust::isHttps(['HTTPS' => 'ON'], []));
        $this->assertTrue(ProxyTrust::isHttps(['HTTPS' => '1'], []));
        $this->assertFalse(ProxyTrust::isHttps(['HTTPS' => 'off'], []));
        $this->assertFalse(ProxyTrust::isHttps(['HTTPS' => 'OFF'], []));
        $this->assertFalse(ProxyTrust::isHttps(['HTTPS' => ''], []));
        $this->assertFalse(ProxyTrust::isHttps([], []));
    }

    public function test_is_https_ignores_spoofed_forwarded_proto_from_untrusted_client(): void
    {
        $server = [
            'HTTPS' => 'off',
            'REMOTE_ADDR' => '198.51.100.25',
            'HTTP_X_FORWARDED_PROTO' => 'https',
        ];

        $this->assertFalse(ProxyTrust::isHttps($server, []));
        $this->assertFalse(ProxyTrust::isHttps($server, ['10.0.0.0/8']));
    }

    public function test_is_https_trusts_forwarded_proto_from_trusted_proxy_including_multi_hop(): void
    {
        $trusted = ['10.0.0.0/8'];

        $this->assertTrue(ProxyTrust::isHttps([
            'HTTPS' => 'off',
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_PROTO' => 'https',
        ], $trusted));

        $this->assertTrue(ProxyTrust::isHttps([
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_PROTO' => 'HTTPS',
        ], $trusted));

        // Multi-hop: client connected via HTTPS to edge proxy, which talked HTTP internally
        $this->assertTrue(ProxyTrust::isHttps([
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_PROTO' => 'https, http',
        ], $trusted));

        $this->assertFalse(ProxyTrust::isHttps([
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_X_FORWARDED_PROTO' => 'http, https',
        ], $trusted));
    }
}
