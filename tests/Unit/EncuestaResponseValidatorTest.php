<?php

namespace Tests\Unit;

use App\Modules\Encuestas\Application\EncuestaResponseValidator;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for EncuestaResponseValidator (SEC-HIGH-02).
 */
class EncuestaResponseValidatorTest extends TestCase
{
    public function test_survey_availability_requires_activa_status(): void
    {
        foreach (['borrador', 'finalizada', 'archivada', '', null] as $estado) {
            $enc = ['estado' => $estado, 'fecha_inicio' => null, 'fecha_fin' => null];
            $this->assertFalse(EncuestaResponseValidator::isSurveyAvailable($enc, '2026-06-15'));
        }

        $active = ['estado' => 'activa', 'fecha_inicio' => null, 'fecha_fin' => null];
        $this->assertTrue(EncuestaResponseValidator::isSurveyAvailable($active, '2026-06-15'));
    }

    public function test_survey_availability_enforces_inclusive_date_window(): void
    {
        $enc = ['estado' => 'activa', 'fecha_inicio' => '2026-06-10', 'fecha_fin' => '2026-06-20'];

        // Before start date -> rejected
        $this->assertFalse(EncuestaResponseValidator::isSurveyAvailable($enc, '2026-06-09'));
        // On start date -> allowed (inclusive)
        $this->assertTrue(EncuestaResponseValidator::isSurveyAvailable($enc, '2026-06-10'));
        // Mid window -> allowed
        $this->assertTrue(EncuestaResponseValidator::isSurveyAvailable($enc, '2026-06-15'));
        // On closing date -> allowed (inclusive)
        $this->assertTrue(EncuestaResponseValidator::isSurveyAvailable($enc, '2026-06-20'));
        // After closing date -> rejected
        $this->assertFalse(EncuestaResponseValidator::isSurveyAvailable($enc, '2026-06-21'));
    }

    public function test_assert_survey_available_throws_domain_exception_when_closed(): void
    {
        $this->expectException(\DomainException::class);
        EncuestaResponseValidator::assertSurveyAvailable(
            ['estado' => 'finalizada', 'fecha_inicio' => null, 'fecha_fin' => null],
            '2026-06-15'
        );
    }

    public function test_assert_survey_available_throws_domain_exception_when_expired(): void
    {
        $this->expectException(\DomainException::class);
        EncuestaResponseValidator::assertSurveyAvailable(
            ['estado' => 'activa', 'fecha_inicio' => '2026-01-01', 'fecha_fin' => '2026-05-01'],
            '2026-06-15'
        );
    }

    public function test_validate_answers_accepts_valid_single_multiple_empty_array_and_text(): void
    {
        $questions = [10 => 'unica', 11 => 'multiple', 12 => 'texto'];
        $options = [
            10 => [100 => true, 101 => true],
            11 => [200 => true, 201 => true, 202 => true],
        ];

        $result = EncuestaResponseValidator::validateAndNormalizeAnswers([
            ['pregunta_id' => 10, 'opcion_id' => '101', 'respuesta_texto' => null],
            ['pregunta_id' => 11, 'opcion_id' => [200, '202']],
            ['pregunta_id' => 11, 'opcion_id' => []],
            ['pregunta_id' => 12, 'opcion_id' => null, 'respuesta_texto' => '  Buena gestión  '],
        ], $questions, $options);

        $this->assertSame([
            ['pregunta_id' => 10, 'opcion_id' => 101, 'respuesta_texto' => null],
            ['pregunta_id' => 11, 'opcion_id' => 200, 'respuesta_texto' => null],
            ['pregunta_id' => 11, 'opcion_id' => 202, 'respuesta_texto' => null],
            ['pregunta_id' => 12, 'opcion_id' => null, 'respuesta_texto' => 'Buena gestión'],
        ], $result);
    }

    public function test_validate_answers_rejects_foreign_pregunta_id(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        EncuestaResponseValidator::validateAndNormalizeAnswers(
            [['pregunta_id' => 999, 'respuesta_texto' => 'contaminación cross-survey']],
            [10 => 'texto'],
            []
        );
    }

    public function test_validate_answers_rejects_foreign_opcion_id(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        EncuestaResponseValidator::validateAndNormalizeAnswers(
            [['pregunta_id' => 10, 'opcion_id' => 200]],
            [10 => 'unica', 11 => 'unica'],
            [10 => [100 => true], 11 => [200 => true]]
        );
    }

    public function test_validate_answers_rejects_foreign_opcion_id_inside_array(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        EncuestaResponseValidator::validateAndNormalizeAnswers(
            [['pregunta_id' => 11, 'opcion_id' => [200, 999]]],
            [11 => 'multiple'],
            [11 => [200 => true]]
        );
    }

    public function test_validate_answers_rejects_non_integer_ids(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        EncuestaResponseValidator::validateAndNormalizeAnswers(
            [['pregunta_id' => 10, 'opcion_id' => 'abc']],
            [10 => 'unica'],
            [10 => [100 => true]]
        );
    }

    public function test_validate_answers_accepts_text_up_to_1000_utf8_chars(): void
    {
        $exact1000 = str_repeat('ñ', EncuestaResponseValidator::MAX_TEXT_LENGTH);
        $result = EncuestaResponseValidator::validateAndNormalizeAnswers(
            [['pregunta_id' => 12, 'opcion_id' => null, 'respuesta_texto' => $exact1000]],
            [12 => 'texto'],
            []
        );

        $this->assertSame($exact1000, $result[0]['respuesta_texto']);
    }

    public function test_validate_answers_rejects_text_over_1000_chars(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $over1000 = str_repeat('a', EncuestaResponseValidator::MAX_TEXT_LENGTH + 1);
        EncuestaResponseValidator::validateAndNormalizeAnswers(
            [['pregunta_id' => 12, 'opcion_id' => null, 'respuesta_texto' => $over1000]],
            [12 => 'texto'],
            []
        );
    }
}
