<?php

namespace Tests\Unit;

use App\Modules\Social\Application\GeocodeBudget;
use App\Shared\Infrastructure\Security\ImportLimitException;
use App\Shared\Infrastructure\Security\ImportLimitsGuard;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for ImportLimitsGuard and GeocodeBudget (SEC-MED-07).
 */
class ImportLimitsAndGeocodeTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_import_limits_' . bin2hex(random_bytes(6));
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

    private function writeTmp(string $name, string $content): string
    {
        $path = $this->tempDir . DIRECTORY_SEPARATOR . $name;
        file_put_contents($path, $content);
        return $path;
    }

    public function test_csv_upload_accepts_valid_file_at_exact_byte_limit(): void
    {
        $guard = new ImportLimitsGuard(maxCsvBytes: 100);
        $path = $this->writeTmp('valid.csv', str_repeat('a', 100));

        $guard->validateUploadedCsv([
            'error' => UPLOAD_ERR_OK,
            'size' => 100,
            'tmp_name' => $path,
        ]);

        $this->assertSame(16_384, $guard->getMaxLineBytes());
    }

    public function test_csv_upload_rejects_oversized_reported_and_actual_file_with_413(): void
    {
        $guard = new ImportLimitsGuard(maxCsvBytes: 50);
        $smallPath = $this->writeTmp('small.csv', str_repeat('a', 10));

        try {
            $guard->validateUploadedCsv([
                'error' => UPLOAD_ERR_OK,
                'size' => 51,
                'tmp_name' => $smallPath,
            ]);
            $this->fail('Expected ImportLimitException for oversized reported size');
        } catch (ImportLimitException $e) {
            $this->assertSame(413, $e->getHttpStatus());
        }

        // Spoofed small reported size, but real disk size exceeds limit
        $bigPath = $this->writeTmp('big.csv', str_repeat('b', 60));
        try {
            $guard->validateUploadedCsv([
                'error' => UPLOAD_ERR_OK,
                'size' => 10,
                'tmp_name' => $bigPath,
            ]);
            $this->fail('Expected ImportLimitException for oversized actual filesize');
        } catch (ImportLimitException $e) {
            $this->assertSame(413, $e->getHttpStatus());
        }

        try {
            $guard->validateUploadedCsv([
                'error' => UPLOAD_ERR_INI_SIZE,
                'size' => 0,
                'tmp_name' => '',
            ]);
            $this->fail('Expected ImportLimitException for UPLOAD_ERR_INI_SIZE');
        } catch (ImportLimitException $e) {
            $this->assertSame(413, $e->getHttpStatus());
        }
    }

    public function test_csv_upload_rejects_invalid_or_empty_with_400(): void
    {
        $guard = new ImportLimitsGuard();

        try {
            $guard->validateUploadedCsv(['error' => UPLOAD_ERR_NO_FILE, 'size' => 0, 'tmp_name' => '']);
            $this->fail('Expected ImportLimitException for upload error');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        $emptyPath = $this->writeTmp('empty.csv', '');
        try {
            $guard->validateUploadedCsv(['error' => UPLOAD_ERR_OK, 'size' => 0, 'tmp_name' => $emptyPath]);
            $this->fail('Expected ImportLimitException for empty file');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        try {
            $guard->validateUploadedCsv(['error' => UPLOAD_ERR_OK, 'size' => 10, 'tmp_name' => $emptyPath]);
            $this->fail('Expected ImportLimitException for zero-byte file on disk');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }
    }

    public function test_csv_header_and_row_boundaries(): void
    {
        $guard = new ImportLimitsGuard(maxCsvRows: 3, maxCsvColumns: 4);

        // Exact column boundary passes
        $guard->validateCsvHeader(['dni', 'nombre', 'apellido', 'calle']);
        $guard->validateCsvRow(['12345678', 'Ana', 'Perez', 'Mitre 100'], 3);

        // Empty header rejected
        try {
            $guard->validateCsvHeader([]);
            $this->fail('Expected ImportLimitException for empty header');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        // Too many header columns rejected
        try {
            $guard->validateCsvHeader(['c1', 'c2', 'c3', 'c4', 'c5']);
            $this->fail('Expected ImportLimitException for too many header columns');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        // Row exceeding maxCsvRows rejected
        try {
            $guard->validateCsvRow(['12345678', 'Ana', 'Perez', 'Mitre 100'], 4);
            $this->fail('Expected ImportLimitException for row count exceeded');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        // Row exceeding maxCsvColumns rejected
        try {
            $guard->validateCsvRow(['1', '2', '3', '4', '5'], 1);
            $this->fail('Expected ImportLimitException for row columns exceeded');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }
    }

    public function test_survey_payload_validates_rows_columns_and_cells(): void
    {
        $guard = new ImportLimitsGuard(
            maxSurveyRows: 3,
            maxSurveyColumns: 4,
            maxSurveyCells: 4
        );

        // 2 rows x 2 active questions (nombre + dni are metadata) = 4 cells -> OK
        $validRows = [
            ['nombre' => 'Ana', 'dni' => '123', 'q1' => 'Si', 'q2' => 'No'],
            ['nombre' => 'Luis', 'dni' => '456', 'q1' => 'No', 'q2' => 'Si'],
        ];
        $result = $guard->validateSurveyPayload($validRows);
        $this->assertSame($validRows, $result);

        // Non-array or empty rejected
        try {
            $guard->validateSurveyPayload([]);
            $this->fail('Expected ImportLimitException for empty survey payload');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        try {
            $guard->validateSurveyPayload('not-an-array');
            $this->fail('Expected ImportLimitException for non-array survey payload');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        // Exceeds maxSurveyRows (4 > 3)
        try {
            $guard->validateSurveyPayload([
                ['nombre' => 'A', 'q1' => '1'],
                ['nombre' => 'B', 'q1' => '1'],
                ['nombre' => 'C', 'q1' => '1'],
                ['nombre' => 'D', 'q1' => '1'],
            ]);
            $this->fail('Expected ImportLimitException for survey row limit');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        // Exceeds maxSurveyColumns (5 > 4)
        try {
            $guard->validateSurveyPayload([
                ['nombre' => 'A', 'dni' => '1', 'q1' => '1', 'q2' => '2', 'q3' => '3'],
            ]);
            $this->fail('Expected ImportLimitException for survey column limit');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        // Exceeds maxSurveyCells: 3 rows x 2 active questions = 6 > 4
        try {
            $guard->validateSurveyPayload([
                ['nombre' => 'A', 'q1' => '1', 'q2' => '2'],
                ['nombre' => 'B', 'q1' => '1', 'q2' => '2'],
                ['nombre' => 'C', 'q1' => '1', 'q2' => '2'],
            ]);
            $this->fail('Expected ImportLimitException for survey cell limit');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }

        // Non-array row item rejected
        try {
            $guard->validateSurveyPayload([
                ['nombre' => 'A', 'q1' => '1'],
                'invalid-row',
            ]);
            $this->fail('Expected ImportLimitException for non-array row');
        } catch (ImportLimitException $e) {
            $this->assertSame(400, $e->getHttpStatus());
        }
    }

    public function test_geocode_budget_enforces_max_calls_cutoff(): void
    {
        $now = 1000.0;
        $clock = static function () use (&$now): float {
            return $now;
        };

        $budget = new GeocodeBudget(maxCalls: 2, maxElapsedSeconds: 15.0, clock: $clock);

        $this->assertFalse($budget->isExhausted());
        $this->assertSame(0, $budget->getCallsUsed());

        $this->assertTrue($budget->consume());
        $this->assertSame(1, $budget->getCallsUsed());
        $this->assertFalse($budget->isExhausted());

        $this->assertTrue($budget->consume());
        $this->assertSame(2, $budget->getCallsUsed());
        $this->assertTrue($budget->isExhausted());

        $this->assertFalse($budget->consume());
        $this->assertSame(2, $budget->getCallsUsed());
    }

    public function test_geocode_budget_enforces_deterministic_wall_time_cutoff(): void
    {
        $now = 500.0;
        $clock = static function () use (&$now): float {
            return $now;
        };

        $budget = new GeocodeBudget(maxCalls: 10, maxElapsedSeconds: 5.0, clock: $clock);

        $this->assertTrue($budget->consume());
        $this->assertSame(1, $budget->getCallsUsed());

        $now = 504.99;
        $this->assertFalse($budget->isExhausted());
        $this->assertTrue($budget->consume());
        $this->assertSame(2, $budget->getCallsUsed());

        // Reaching exact wall-time cutoff exhausts budget
        $now = 505.0;
        $this->assertTrue($budget->isExhausted());
        $this->assertFalse($budget->consume());
        $this->assertSame(2, $budget->getCallsUsed());
    }

    public function test_geocode_budget_with_zero_max_calls_is_immediately_exhausted(): void
    {
        $now = 100.0;
        $budget = new GeocodeBudget(maxCalls: 0, maxElapsedSeconds: 15.0, clock: static fn(): float => $now);

        $this->assertTrue($budget->isExhausted());
        $this->assertFalse($budget->consume());
        $this->assertSame(0, $budget->getCallsUsed());
    }
}
