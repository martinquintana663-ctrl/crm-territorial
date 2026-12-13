<?php

namespace App\Modules\Encuestas\Application;

/**
 * Validates survey availability (status + inclusive DATE window) and verifies
 * that all submitted question/option IDs belong to the target survey.
 */
class EncuestaResponseValidator
{
    public const MAX_TEXT_LENGTH = 1000;
    /**
     * Returns true if the survey is active and within its inclusive DATE window.
     */
    public static function isSurveyAvailable(array $encuesta, ?string $todayYmd = null): bool
    {
        if (($encuesta['estado'] ?? null) !== 'activa') {
            return false;
        }

        $today = $todayYmd ?? (new \DateTimeImmutable('today'))->format('Y-m-d');

        $fechaInicio = isset($encuesta['fecha_inicio']) ? trim((string) $encuesta['fecha_inicio']) : '';
        if ($fechaInicio !== '' && substr($fechaInicio, 0, 10) > $today) {
            return false;
        }

        $fechaFin = isset($encuesta['fecha_fin']) ? trim((string) $encuesta['fecha_fin']) : '';
        if ($fechaFin !== '' && substr($fechaFin, 0, 10) < $today) {
            return false;
        }

        return true;
    }

    /**
     * Assert that a survey can accept responses; throws DomainException if closed or out of date window.
     */
    public static function assertSurveyAvailable(array $encuesta, ?string $todayYmd = null): void
    {
        if (($encuesta['estado'] ?? null) !== 'activa') {
            throw new \DomainException('La encuesta no está activa para recibir respuestas.');
        }

        $today = $todayYmd ?? (new \DateTimeImmutable('today'))->format('Y-m-d');

        $fechaInicio = isset($encuesta['fecha_inicio']) ? trim((string) $encuesta['fecha_inicio']) : '';
        if ($fechaInicio !== '' && substr($fechaInicio, 0, 10) > $today) {
            throw new \DomainException('La encuesta todavía no se encuentra vigente.');
        }

        $fechaFin = isset($encuesta['fecha_fin']) ? trim((string) $encuesta['fecha_fin']) : '';
        if ($fechaFin !== '' && substr($fechaFin, 0, 10) < $today) {
            throw new \DomainException('La encuesta ya finalizó su período de vigencia.');
        }
    }

    /**
     * Validate and normalize submitted answers against the survey's valid questions and options.
     *
     * @param array<int, mixed> $respuestas Raw answers submitted by the client
     * @param array<int, string> $validQuestionsById Map of pregunta_id => tipo for this survey
     * @param array<int, array<int, true>> $validOptionsByQuestion Map of pregunta_id => [opcion_id => true]
     * @return array<int, array{pregunta_id: int, opcion_id: ?int, respuesta_texto: ?string}>
     */
    public static function validateAndNormalizeAnswers(
        array $respuestas,
        array $validQuestionsById,
        array $validOptionsByQuestion
    ): array {
        $normalized = [];

        foreach ($respuestas as $r) {
            if (!is_array($r) || !array_key_exists('pregunta_id', $r)) {
                throw new \InvalidArgumentException('Formato de respuesta inválido.');
            }

            $pregId = self::parsePositiveInt($r['pregunta_id']);
            if ($pregId === null || !array_key_exists($pregId, $validQuestionsById)) {
                throw new \InvalidArgumentException('Una o más preguntas no pertenecen a esta encuesta.');
            }

            $validOptions = $validOptionsByQuestion[$pregId] ?? [];
            $respText = null;
            if (isset($r['respuesta_texto'])) {
                if (!is_scalar($r['respuesta_texto'])) {
                    throw new \InvalidArgumentException('Texto de respuesta inválido.');
                }
                $trimmed = trim(str_replace("\0", '', (string) $r['respuesta_texto']));
                if (mb_strlen($trimmed, 'UTF-8') > self::MAX_TEXT_LENGTH) {
                    throw new \InvalidArgumentException('La respuesta de texto no puede superar los ' . self::MAX_TEXT_LENGTH . ' caracteres.');
                }
                $respText = $trimmed !== '' ? $trimmed : null;
            }

            $rawOpc = $r['opcion_id'] ?? null;

            if (is_array($rawOpc)) {
                if ($rawOpc === []) {
                    if ($respText !== null) {
                        $normalized[] = [
                            'pregunta_id' => $pregId,
                            'opcion_id' => null,
                            'respuesta_texto' => $respText,
                        ];
                    }
                    continue;
                }

                foreach ($rawOpc as $rawItem) {
                    $opcId = self::parsePositiveInt($rawItem);
                    if ($opcId === null || !isset($validOptions[$opcId])) {
                        throw new \InvalidArgumentException('Una o más opciones no pertenecen a la pregunta indicada.');
                    }
                    $normalized[] = [
                        'pregunta_id' => $pregId,
                        'opcion_id' => $opcId,
                        'respuesta_texto' => null,
                    ];
                }
                continue;
            }

            if ($rawOpc !== null && $rawOpc !== '') {
                $opcId = self::parsePositiveInt($rawOpc);
                if ($opcId === null || !isset($validOptions[$opcId])) {
                    throw new \InvalidArgumentException('La opción seleccionada no pertenece a la pregunta indicada.');
                }
                $normalized[] = [
                    'pregunta_id' => $pregId,
                    'opcion_id' => $opcId,
                    'respuesta_texto' => $respText,
                ];
                continue;
            }

            $normalized[] = [
                'pregunta_id' => $pregId,
                'opcion_id' => null,
                'respuesta_texto' => $respText,
            ];
        }

        return $normalized;
    }

    private static function parsePositiveInt(mixed $value): ?int
    {
        if (is_bool($value) || is_array($value) || is_object($value)) {
            return null;
        }
        $int = filter_var($value, FILTER_VALIDATE_INT);
        if ($int === false || $int <= 0) {
            return null;
        }
        return $int;
    }
}
