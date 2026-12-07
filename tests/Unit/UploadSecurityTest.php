<?php

namespace Tests\Unit;

use App\Shared\Infrastructure\Storage\UploadSecurity;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for UploadSecurity (SEC-HIGH-07).
 */
class UploadSecurityTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_upload_sec_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        foreach (scandir($this->tempDir) ?: [] as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            @unlink($this->tempDir . DIRECTORY_SEPARATOR . $item);
        }
        @rmdir($this->tempDir);
    }

    private function writeTmp(string $name, string $bytes): string
    {
        $path = $this->tempDir . DIRECTORY_SEPARATOR . $name;
        file_put_contents($path, $bytes);
        return $path;
    }

    public function test_accepts_valid_png_and_pdf_with_real_magic_bytes(): void
    {
        // Minimal valid 1x1 PNG
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $pngPath = $this->writeTmp('img.tmp', $pngBytes);

        $resPng = UploadSecurity::validateUpload($pngPath, 'foto_dni.PNG');
        $this->assertSame('png', $resPng['extension']);
        $this->assertSame('image/png', $resPng['mime']);
        $this->assertMatchesRegularExpression('/^[a-f0-9]{32}\.png$/', $resPng['storedName']);
        $this->assertSame('foto_dni.PNG', $resPng['safeOriginalName']);

        $pdfPath = $this->writeTmp('doc.tmp', "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
        $resPdf = UploadSecurity::validateUpload($pdfPath, 'constancia.pdf');
        $this->assertSame('pdf', $resPdf['extension']);
        $this->assertSame('application/pdf', $resPdf['mime']);
    }

    public function test_rejects_html_svg_and_php_extensions(): void
    {
        $path = $this->writeTmp('evil.tmp', '<html><script>alert(1)</script></html>');

        foreach (['xss.html', 'vector.svg', 'shell.php', 'double.php.html'] as $badName) {
            try {
                UploadSecurity::validateUpload($path, $badName);
                $this->fail("Expected InvalidArgumentException for {$badName}");
            } catch (\InvalidArgumentException $e) {
                $this->assertStringContainsString('no permitido', $e->getMessage());
            }
        }
    }

    public function test_rejects_mime_spoofing_html_disguised_as_png(): void
    {
        $path = $this->writeTmp('spoof.tmp', '<!DOCTYPE html><script>alert(1)</script>');

        $this->expectException(\InvalidArgumentException::class);
        UploadSecurity::validateUpload($path, 'innocent.png');
    }

    public function test_rejects_empty_and_oversized_files(): void
    {
        $empty = $this->writeTmp('empty.tmp', '');
        try {
            UploadSecurity::validateUpload($empty, 'a.txt');
            $this->fail('Expected exception for empty file');
        } catch (\InvalidArgumentException $e) {
            $this->assertStringContainsString('vacío', $e->getMessage());
        }

        $big = $this->writeTmp('big.tmp', str_repeat('A', 200));
        $this->expectException(\InvalidArgumentException::class);
        UploadSecurity::validateUpload($big, 'a.txt', 100);
    }

    public function test_sanitizes_malicious_filenames_and_falls_back_for_legacy_html_download(): void
    {
        $sanitized = UploadSecurity::sanitizeDownloadFilename("../../\"<img src=x>;\r\n.png");
        $this->assertStringNotContainsString('"', $sanitized);
        $this->assertStringNotContainsString('<', $sanitized);
        $this->assertStringNotContainsString("\r", $sanitized);
        $this->assertStringNotContainsString("\n", $sanitized);
        $this->assertStringNotContainsString(';', $sanitized);
        $this->assertStringNotContainsString('/', $sanitized);

        // Legacy HTML file already on disk must download as application/octet-stream, never text/html
        $legacyHtml = $this->writeTmp('legacy.html', '<html><script>alert(1)</script></html>');
        $this->assertSame('application/octet-stream', UploadSecurity::resolveSafeDownloadMime($legacyHtml));
    }
}
