<?php

namespace App\Shared\Infrastructure\Security;

use App\Shared\Infrastructure\Config\Config;

class SecretCipher
{
    private const PREFIX = 'enc:v1:';
    private const CIPHER = 'aes-256-gcm';
    private const IV_LENGTH = 12;
    private const TAG_LENGTH = 16;
    private const MIN_SECRET_LENGTH = 16;
    private const HKDF_INFO = 'crm-territorial:secret-cipher:v1';

    /**
     * Encrypt plaintext using AES-256-GCM with an HKDF-derived 32-byte key.
     * Fails closed if APP_SECRET is missing or shorter than 16 characters.
     */
    public static function encrypt(string $plaintext, ?string $secret = null): string
    {
        $key = self::deriveKey($secret);
        $iv = random_bytes(self::IV_LENGTH);
        $tag = '';

        $ciphertext = openssl_encrypt(
            $plaintext,
            self::CIPHER,
            $key,
            OPENSSL_RAW_DATA,
            $iv,
            $tag,
            '',
            self::TAG_LENGTH
        );

        if ($ciphertext === false || strlen($tag) !== self::TAG_LENGTH) {
            throw new \RuntimeException('Failed to encrypt secret value.');
        }

        return self::PREFIX . base64_encode($iv . $tag . $ciphertext);
    }

    /**
     * Decrypt a stored secret.
     * - Returns null if input is null or empty.
     * - Passes legacy plaintext values (without the enc:v1: prefix) through as-is.
     * - Strictly decrypts enc:v1: payloads and throws RuntimeException on any failure.
     */
    public static function decrypt(?string $stored, ?string $secret = null): ?string
    {
        if ($stored === null || $stored === '') {
            return null;
        }

        if (!str_starts_with($stored, self::PREFIX)) {
            return $stored;
        }

        $encoded = substr($stored, strlen(self::PREFIX));
        $raw = base64_decode($encoded, true);
        if ($raw === false || strlen($raw) < self::IV_LENGTH + self::TAG_LENGTH) {
            throw new \RuntimeException('Invalid encrypted secret payload.');
        }

        $iv = substr($raw, 0, self::IV_LENGTH);
        $tag = substr($raw, self::IV_LENGTH, self::TAG_LENGTH);
        $ciphertext = substr($raw, self::IV_LENGTH + self::TAG_LENGTH);

        $key = self::deriveKey($secret);
        $plaintext = openssl_decrypt(
            $ciphertext,
            self::CIPHER,
            $key,
            OPENSSL_RAW_DATA,
            $iv,
            $tag
        );

        if ($plaintext === false) {
            throw new \RuntimeException('Failed to decrypt secret value.');
        }

        return $plaintext;
    }

    private static function deriveKey(?string $secret): string
    {
        $rawSecret = $secret !== null ? $secret : (string) Config::get('APP_SECRET', '');
        if ($rawSecret === '' || strlen($rawSecret) < self::MIN_SECRET_LENGTH) {
            throw new \RuntimeException('APP_SECRET must be configured and at least 16 characters long.');
        }

        return hash_hkdf('sha256', $rawSecret, 32, self::HKDF_INFO);
    }
}
