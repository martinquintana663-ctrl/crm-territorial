<?php

namespace Tests\Unit;

use App\Shared\Infrastructure\AI\IAQuotaService;
use App\Shared\Infrastructure\Security\SecretCipher;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for SecretCipher and IAQuotaService (SEC-MED-05).
 */
class IAQuotaAndCipherTest extends TestCase
{
    private const TEST_SECRET = 'test-app-secret-with-more-than-16-chars!';

    public function test_secret_cipher_encrypt_decrypt_roundtrip(): void
    {
        $plaintext = 'AIzaSyD-ExampleGeminiKey1234567890abcdef';

        $encrypted1 = SecretCipher::encrypt($plaintext, self::TEST_SECRET);
        $encrypted2 = SecretCipher::encrypt($plaintext, self::TEST_SECRET);

        $this->assertStringStartsWith('enc:v1:', $encrypted1);
        $this->assertNotSame($plaintext, $encrypted1);
        $this->assertNotSame($encrypted1, $encrypted2, 'Fresh random IV must produce distinct ciphertexts.');
        $this->assertSame($plaintext, SecretCipher::decrypt($encrypted1, self::TEST_SECRET));
        $this->assertSame($plaintext, SecretCipher::decrypt($encrypted2, self::TEST_SECRET));
    }

    public function test_secret_cipher_legacy_plaintext_passthrough_and_empty_handling(): void
    {
        $legacyKey = 'AIzaSyLegacyPlaintextKeyStoredBeforeMig';

        $this->assertSame($legacyKey, SecretCipher::decrypt($legacyKey, self::TEST_SECRET));
        $this->assertNull(SecretCipher::decrypt(null, self::TEST_SECRET));
        $this->assertNull(SecretCipher::decrypt('', self::TEST_SECRET));
    }

    public function test_secret_cipher_rejects_tampered_ciphertext(): void
    {
        $encrypted = SecretCipher::encrypt('AIzaSySensitiveKeyValue', self::TEST_SECRET);
        $raw = base64_decode(substr($encrypted, strlen('enc:v1:')), true);
        $this->assertIsString($raw);

        // Flip a bit in the ciphertext / tag region
        $raw[strlen($raw) - 1] = chr(ord($raw[strlen($raw) - 1]) ^ 0xFF);
        $tampered = 'enc:v1:' . base64_encode($raw);

        $this->expectException(\RuntimeException::class);
        SecretCipher::decrypt($tampered, self::TEST_SECRET);
    }

    public function test_secret_cipher_rejects_wrong_secret_on_decrypt(): void
    {
        $encrypted = SecretCipher::encrypt('AIzaSySensitiveKeyValue', self::TEST_SECRET);

        $this->expectException(\RuntimeException::class);
        SecretCipher::decrypt($encrypted, 'a-completely-different-secret-key!');
    }

    public function test_secret_cipher_rejects_empty_or_short_secret(): void
    {
        try {
            SecretCipher::encrypt('secret-value', '');
            $this->fail('Expected RuntimeException for empty secret.');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('APP_SECRET', $e->getMessage());
        }

        $this->expectException(\RuntimeException::class);
        SecretCipher::encrypt('secret-value', str_repeat('x', 15));
    }

    public function test_secret_cipher_39_char_gemini_key_fits_within_120_chars(): void
    {
        $geminiKey = 'AIzaSy' . str_repeat('A', 33);
        $this->assertSame(39, strlen($geminiKey));

        $encrypted = SecretCipher::encrypt($geminiKey, self::TEST_SECRET);

        $this->assertStringStartsWith('enc:v1:', $encrypted);
        $this->assertLessThanOrEqual(120, strlen($encrypted));
        $this->assertSame($geminiKey, SecretCipher::decrypt($encrypted, self::TEST_SECRET));
    }

    public function test_ia_quota_service_disabled_when_limit_is_zero(): void
    {
        $pdo = $this->createInMemoryQuotaDb();
        $service = new IAQuotaService($pdo);

        $consume = $service->consume(1, 10, 0, '2026-12-07');
        $this->assertSame(['allowed' => false, 'used' => 0, 'limit' => 0], $consume);

        $status = $service->getStatus(1, 10, 0, '2026-12-07');
        $this->assertSame(['used' => 0, 'limit' => 0, 'remaining' => 0, 'enabled' => false], $status);
    }

    public function test_ia_quota_service_enforces_daily_limit_atomically_and_reports_status(): void
    {
        $pdo = $this->createInMemoryQuotaDb();
        $service = new IAQuotaService($pdo);
        $today = '2026-12-07';

        $initial = $service->getStatus(1, 42, 2, $today);
        $this->assertSame(['used' => 0, 'limit' => 2, 'remaining' => 2, 'enabled' => true], $initial);

        $first = $service->consume(1, 42, 2, $today);
        $this->assertSame(['allowed' => true, 'used' => 1, 'limit' => 2], $first);

        $midStatus = $service->getStatus(1, 42, 2, $today);
        $this->assertSame(['used' => 1, 'limit' => 2, 'remaining' => 1, 'enabled' => true], $midStatus);

        $second = $service->consume(1, 42, 2, $today);
        $this->assertSame(['allowed' => true, 'used' => 2, 'limit' => 2], $second);

        $third = $service->consume(1, 42, 2, $today);
        $this->assertSame(['allowed' => false, 'used' => 2, 'limit' => 2], $third);

        $exhaustedStatus = $service->getStatus(1, 42, 2, $today);
        $this->assertSame(['used' => 2, 'limit' => 2, 'remaining' => 0, 'enabled' => true], $exhaustedStatus);

        // Next day resets cleanly for the same user
        $nextDay = $service->consume(1, 42, 2, '2026-12-08');
        $this->assertSame(['allowed' => true, 'used' => 1, 'limit' => 2], $nextDay);
    }

    private function createInMemoryQuotaDb(): PDO
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec("
            CREATE TABLE ia_usage_diario (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                fecha TEXT NOT NULL,
                requests_hoy INTEGER NOT NULL DEFAULT 0,
                UNIQUE (usuario_id, fecha)
            )
        ");
        return $pdo;
    }
}
