<?php

namespace Tests\Unit;

use App\Shared\Infrastructure\Storage\StoragePath;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for StoragePath.
 *
 * Verifies default and configured STORAGE_PATH resolution, restrictive
 * directory creation (0750), and fail-closed realpath() containment against
 * path traversal, sibling-prefix bypass, and cross-tenant reads.
 */
class StoragePathTest extends TestCase
{
    private string $tempRoot;

    protected function setUp(): void
    {
        $this->tempRoot = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_storage_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempRoot, 0750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempRoot);
    }

    // -------------------------------------------------------------------------
    // basePath() resolution
    // -------------------------------------------------------------------------

    public function test_default_base_path_points_inside_project_root(): void
    {
        $expectedRoot = rtrim(dirname(__DIR__, 2), "/\\");
        $resolved = StoragePath::basePath('');
        $expected = $expectedRoot . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'uploads';

        $this->assertSame($expected, $resolved);
    }

    public function test_whitespace_configured_path_falls_back_to_default(): void
    {
        $resolved = StoragePath::basePath('   ', $this->tempRoot);
        $this->assertSame(
            $this->tempRoot . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'uploads',
            $resolved
        );
    }

    public function test_relative_configured_path_resolves_against_project_root_not_cwd(): void
    {
        $resolved = StoragePath::basePath('custom/uploads/', $this->tempRoot);
        $this->assertSame(
            $this->tempRoot . DIRECTORY_SEPARATOR . 'custom/uploads',
            $resolved
        );
    }

    public function test_absolute_posix_configured_path_is_preserved(): void
    {
        $resolved = StoragePath::basePath('/home/u12345/crm_storage/uploads/', $this->tempRoot);
        $this->assertSame('/home/u12345/crm_storage/uploads', $resolved);
    }

    public function test_absolute_windows_configured_path_is_preserved(): void
    {
        $resolved = StoragePath::basePath('D:\\storage\\uploads\\', $this->tempRoot);
        $this->assertSame('D:\\storage\\uploads', $resolved);
    }

    // -------------------------------------------------------------------------
    // ensureSubdir() creation & validation
    // -------------------------------------------------------------------------

    public function test_ensure_subdir_creates_nested_directory(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';
        $created = StoragePath::ensureSubdir('12/gestiones', $base);

        $this->assertDirectoryExists($created);
        $this->assertTrue(is_writable($created));
        $this->assertSame(
            $base . DIRECTORY_SEPARATOR . '12' . DIRECTORY_SEPARATOR . 'gestiones',
            $created
        );

        if (DIRECTORY_SEPARATOR === '/') {
            clearstatcache(true, $created);
            $perms = fileperms($created) & 0777;
            $this->assertSame(0, $perms & 0007, 'World permissions must not be granted');
        }
    }

    public function test_ensure_subdir_rejects_traversal_segments(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';

        $this->expectException(\InvalidArgumentException::class);
        StoragePath::ensureSubdir('../outside', $base);
    }

    public function test_ensure_subdir_rejects_null_bytes(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';

        $this->expectException(\InvalidArgumentException::class);
        StoragePath::ensureSubdir("1/gestiones\0evil", $base);
    }

    // -------------------------------------------------------------------------
    // resolveExisting() containment checks
    // -------------------------------------------------------------------------

    public function test_resolve_existing_returns_realpath_for_valid_tenant_file(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';
        $dir = StoragePath::ensureSubdir('7/gestiones', $base);
        $file = $dir . DIRECTORY_SEPARATOR . 'doc.pdf';
        file_put_contents($file, 'pdf-content');

        $resolved = StoragePath::resolveExisting('7/gestiones/doc.pdf', $base, 7);
        $this->assertSame(realpath($file), $resolved);
    }

    public function test_resolve_existing_fails_closed_when_base_dir_missing(): void
    {
        $missingBase = $this->tempRoot . DIRECTORY_SEPARATOR . 'does_not_exist';
        $this->assertNull(StoragePath::resolveExisting('1/gestiones/file.txt', $missingBase, 1));
    }

    public function test_resolve_existing_rejects_parent_traversal(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';
        StoragePath::ensureSubdir('1/gestiones', $base);
        $secret = $this->tempRoot . DIRECTORY_SEPARATOR . 'secret.txt';
        file_put_contents($secret, 'secret');

        $this->assertNull(StoragePath::resolveExisting('../secret.txt', $base));
        $this->assertNull(StoragePath::resolveExisting('1/gestiones/../../../secret.txt', $base, 1));
    }

    public function test_resolve_existing_rejects_sibling_prefix_bypass(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';
        mkdir($base, 0750, true);

        $sibling = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads_evil';
        mkdir($sibling, 0750, true);
        file_put_contents($sibling . DIRECTORY_SEPARATOR . 'leak.txt', 'leak');

        $this->assertNull(StoragePath::resolveExisting('../uploads_evil/leak.txt', $base));
    }

    public function test_resolve_existing_blocks_cross_tenant_file_access(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';
        $dirTenant2 = StoragePath::ensureSubdir('2/gestiones', $base);
        file_put_contents($dirTenant2 . DIRECTORY_SEPARATOR . 'private.txt', 'tenant-2-data');

        // Tenant 1 must not be able to resolve Tenant 2's file
        $this->assertNull(StoragePath::resolveExisting('2/gestiones/private.txt', $base, 1));
        // Tenant 2 can resolve its own file
        $this->assertNotNull(StoragePath::resolveExisting('2/gestiones/private.txt', $base, 2));
    }

    public function test_resolve_existing_rejects_absolute_paths_leading_slashes_and_null_bytes(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';
        $dir = StoragePath::ensureSubdir('1/gestiones', $base);
        $file = $dir . DIRECTORY_SEPARATOR . 'ok.txt';
        file_put_contents($file, 'ok');

        $this->assertNull(StoragePath::resolveExisting($file, $base, 1));
        $this->assertNull(StoragePath::resolveExisting('/1/gestiones/ok.txt', $base, 1));
        $this->assertNull(StoragePath::resolveExisting('\\1\\gestiones\\ok.txt', $base, 1));
        $this->assertNull(StoragePath::resolveExisting("1/gestiones/ok.txt\0.jpg", $base, 1));
        $this->assertNull(StoragePath::resolveExisting('', $base, 1));
    }

    public function test_resolve_existing_rejects_directories_and_missing_files(): void
    {
        $base = $this->tempRoot . DIRECTORY_SEPARATOR . 'uploads';
        StoragePath::ensureSubdir('1/gestiones', $base);

        $this->assertNull(StoragePath::resolveExisting('1/gestiones', $base, 1));
        $this->assertNull(StoragePath::resolveExisting('1/gestiones/missing.txt', $base, 1));
    }

    private function removeDirectory(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }

        $items = scandir($dir);
        if ($items === false) {
            return;
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $path = $dir . DIRECTORY_SEPARATOR . $item;
            if (is_link($path) || is_file($path)) {
                @unlink($path);
            } elseif (is_dir($path)) {
                $this->removeDirectory($path);
            }
        }
        @rmdir($dir);
    }
}
