<?php

namespace App\Shared\Infrastructure\Security;

class ImportLimitsGuard
{
    private int $maxCsvBytes;
    private int $maxCsvRows;
    private int $maxCsvColumns;
    private int $maxLineBytes;
    private int $maxSurveyRows;
    private int $maxSurveyColumns;
    private int $maxSurveyCells;

    public function __construct(
        int $maxCsvBytes = 2_097_152,
        int $maxCsvRows = 2_000,
        int $maxCsvColumns = 50,
        int $maxLineBytes = 16_384,
        int $maxSurveyRows = 2_000,
        int $maxSurveyColumns = 50,
        int $maxSurveyCells = 50_000
    ) {
        $this->maxCsvBytes = $maxCsvBytes;
        $this->maxCsvRows = $maxCsvRows;
        $this->maxCsvColumns = $maxCsvColumns;
        $this->maxLineBytes = $maxLineBytes;
        $this->maxSurveyRows = $maxSurveyRows;
        $this->maxSurveyColumns = $maxSurveyColumns;
        $this->maxSurveyCells = $maxSurveyCells;
    }

    /**
     * Validate an uploaded CSV entry from $_FILES.
     *
     * @throws ImportLimitException
     */
    public function validateUploadedCsv(array $file): void
    {
        if (!isset($file['error'])) {
            throw new ImportLimitException('No se subió ningún archivo válido.', 400);
        }

        $error = (int)$file['error'];
        if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
            throw new ImportLimitException(
                sprintf('El archivo CSV excede el tamaño máximo permitido (%d bytes).', $this->maxCsvBytes),
                413
            );
        }

        if ($error !== UPLOAD_ERR_OK) {
            throw new ImportLimitException('No se subió ningún archivo válido.', 400);
        }

        $reportedSize = isset($file['size']) ? (int)$file['size'] : 0;
        if ($reportedSize <= 0) {
            throw new ImportLimitException('El archivo CSV está vacío.', 400);
        }

        if ($reportedSize > $this->maxCsvBytes) {
            throw new ImportLimitException(
                sprintf('El archivo CSV excede el tamaño máximo permitido (%d bytes).', $this->maxCsvBytes),
                413
            );
        }

        $tmpName = $file['tmp_name'] ?? '';
        if (!is_string($tmpName) || $tmpName === '' || !is_file($tmpName)) {
            throw new ImportLimitException('No se pudo verificar el archivo subido.', 400);
        }

        $actualSize = filesize($tmpName);
        if ($actualSize === false || $actualSize <= 0) {
            throw new ImportLimitException('El archivo CSV está vacío.', 400);
        }

        if ($actualSize > $this->maxCsvBytes) {
            throw new ImportLimitException(
                sprintf('El archivo CSV excede el tamaño máximo permitido (%d bytes).', $this->maxCsvBytes),
                413
            );
        }
    }

    /**
     * Validate CSV header row bounds.
     *
     * @throws ImportLimitException
     */
    public function validateCsvHeader(array $headers): void
    {
        $columnCount = count($headers);
        if ($columnCount === 0) {
            throw new ImportLimitException('No se pudieron leer los encabezados del archivo.', 400);
        }

        if ($columnCount > $this->maxCsvColumns) {
            throw new ImportLimitException(
                sprintf('El archivo CSV supera el máximo de %d columnas permitidas.', $this->maxCsvColumns),
                400
            );
        }
    }

    /**
     * Validate CSV data row number and column count.
     *
     * @throws ImportLimitException
     */
    public function validateCsvRow(array $row, int $dataRowNumber): void
    {
        if ($dataRowNumber > $this->maxCsvRows) {
            throw new ImportLimitException(
                sprintf('El archivo CSV supera el máximo de %d filas por lote.', $this->maxCsvRows),
                400
            );
        }

        if (count($row) > $this->maxCsvColumns) {
            throw new ImportLimitException(
                sprintf('La fila %d supera el máximo de %d columnas permitidas.', $dataRowNumber, $this->maxCsvColumns),
                400
            );
        }
    }

    /**
     * Validate JSON survey bulk import payload bounds.
     *
     * @param mixed $rows
     * @param string[] $metadataKeys
     * @return array
     * @throws ImportLimitException
     */
    public function validateSurveyPayload(
        mixed $rows,
        array $metadataKeys = [
            'nombre',
            'dni',
            'telefono',
            'email',
            'fecha',
            'timestamp',
            'marca temporal',
            'latitud',
            'longitud',
        ]
    ): array {
        if (!is_array($rows) || count($rows) === 0) {
            throw new ImportLimitException('El payload de encuesta debe contener al menos una fila válida.', 400);
        }

        $rowCount = count($rows);
        if ($rowCount > $this->maxSurveyRows) {
            throw new ImportLimitException(
                sprintf('La importación de encuesta supera el máximo de %d filas permitidas.', $this->maxSurveyRows),
                400
            );
        }

        if (!isset($rows[0]) || !is_array($rows[0])) {
            throw new ImportLimitException('El formato de las filas de la encuesta es inválido.', 400);
        }

        if (count($rows[0]) > $this->maxSurveyColumns) {
            throw new ImportLimitException(
                sprintf('La encuesta supera el máximo de %d columnas permitidas.', $this->maxSurveyColumns),
                400
            );
        }

        foreach ($rows as $row) {
            if (!is_array($row)) {
                throw new ImportLimitException('Todas las filas de la encuesta deben ser objetos válidos.', 400);
            }

            if (count($row) > $this->maxSurveyColumns) {
                throw new ImportLimitException(
                    sprintf('Una fila de la encuesta supera el máximo de %d columnas permitidas.', $this->maxSurveyColumns),
                    400
                );
            }
        }

        $normalizedMetadata = array_flip(array_map(
            static fn($key): string => strtolower(trim((string)$key)),
            $metadataKeys
        ));

        $activeQuestionCount = 0;
        foreach (array_keys($rows[0]) as $columnName) {
            $normalizedColumn = strtolower(trim((string)$columnName));
            if (!isset($normalizedMetadata[$normalizedColumn])) {
                $activeQuestionCount++;
            }
        }

        if (($rowCount * $activeQuestionCount) > $this->maxSurveyCells) {
            throw new ImportLimitException(
                sprintf('La importación supera el límite máximo de %d celdas procesables.', $this->maxSurveyCells),
                400
            );
        }

        return $rows;
    }

    public function getMaxLineBytes(): int
    {
        return $this->maxLineBytes;
    }
}
