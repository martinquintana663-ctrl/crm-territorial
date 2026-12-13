<?php

namespace App\Modules\Social\Infrastructure;

use App\Modules\Social\Application\GeocodeBudget;
use App\Modules\Social\Application\PadronHelper;
use App\Shared\Infrastructure\Security\ImportLimitException;
use App\Shared\Infrastructure\Security\ImportLimitsGuard;
use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Security\ErrorResponder;
use App\Shared\Infrastructure\Database\PDOConnection;

class ImportarPadronController {

    /**
     * Enforce SuperAdmin authentication (defense-in-depth alongside RouteAuthorizationGuard).
     */
    private function enforceAuth(): array {
        $user = TenantContext::getCurrentUser();
        if (!$user) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado.'], 401);
            exit;
        }
        if (!TenantContext::isSuperAdmin()) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado. Requiere privilegios de SuperAdmin.'], 403);
            exit;
        }
        return $user;
    }

    /**
     * Resolve target organizacion_id for SuperAdmin operations (explicit param or session fallback).
     */
    private function resolveTargetOrganizacionId(\PDO $db, mixed $rawOrgId): ?int {
        if ($rawOrgId !== null && $rawOrgId !== '') {
            $orgId = (int)$rawOrgId;
            if ($orgId <= 0) {
                return null;
            }
            $stmt = $db->prepare("SELECT id FROM organizaciones WHERE id = ? LIMIT 1");
            $stmt->execute([$orgId]);
            return $stmt->fetchColumn() ? $orgId : null;
        }
        return TenantContext::getTenantId();
    }

    /**
     * Start a tracked padrón import batch (called once before sending chunks).
     */
    public function iniciarImportacion(): void {
        $user = $this->enforceAuth();

        $localidad = trim($_POST['localidad'] ?? '');
        if (empty($localidad)) {
            $this->sendJson(['success' => false, 'error' => 'Debe seleccionar o ingresar una localidad de referencia.'], 400);
            return;
        }

        $nombreEleccionRaw = trim((string)($_POST['nombre_eleccion'] ?? ''));
        $nombreEleccion = $nombreEleccionRaw === '' ? null : mb_substr($nombreEleccionRaw, 0, 150, 'UTF-8');

        try {
            $fechaEleccion = PadronHelper::validateFechaEleccion($_POST['fecha_eleccion'] ?? null);
        } catch (\InvalidArgumentException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
            return;
        }

        $nombreArchivo = trim($_POST['nombre_archivo'] ?? 'padron.csv');
        if ($nombreArchivo === '') {
            $nombreArchivo = 'padron.csv';
        }
        $nombreArchivo = mb_substr(basename($nombreArchivo), 0, 255, 'UTF-8');

        $alcance = ($_POST['alcance'] ?? 'localidad') === 'parcial' ? 'parcial' : 'localidad';
        $sobreRaw = $_POST['sobreescribir_domicilios'] ?? '0';
        $sobreescribirDomicilios = ($sobreRaw === true || $sobreRaw === 1 || (string)$sobreRaw === '1') ? 1 : 0;
        $totalFilas = max(0, (int)($_POST['total_filas'] ?? 0));

        try {
            $db = PDOConnection::getConnection();
            $tenantId = $this->resolveTargetOrganizacionId($db, $_POST['organizacion_id'] ?? null);
            if ($tenantId === null) {
                $this->sendJson(['success' => false, 'error' => 'Debe seleccionar una organización válida.'], 400);
                return;
            }

            $stmtActive = $db->prepare("
                SELECT id FROM padrones_importaciones
                WHERE organizacion_id = ?
                  AND LOWER(TRIM(localidad)) = LOWER(TRIM(?))
                  AND estado = 'en_proceso'
                LIMIT 1
            ");
            $stmtActive->execute([$tenantId, $localidad]);
            if ($stmtActive->fetchColumn()) {
                $this->sendJson(['success' => false, 'error' => 'Ya existe una importación en curso para esta organización y localidad.'], 409);
                return;
            }

            $stmt = $db->prepare("
                INSERT INTO padrones_importaciones (
                    organizacion_id, usuario_id, nombre_archivo, nombre_eleccion, fecha_eleccion,
                    localidad, alcance, sobreescribir_domicilios, es_vigente, total_filas, estado
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'en_proceso')
            ");
            $stmt->execute([
                $tenantId,
                $user['id'] ?? null,
                $nombreArchivo,
                $nombreEleccion,
                $fechaEleccion,
                $localidad,
                $alcance,
                $sobreescribirDomicilios,
                $totalFilas
            ]);

            $importacionId = (int)$db->lastInsertId();
            $this->sendJson([
                'success' => true,
                'data' => [
                    'importacion_id' => $importacionId,
                    'organizacion_id' => $tenantId,
                    'alcance' => $alcance,
                    'sobreescribir_domicilios' => $sobreescribirDomicilios === 1,
                    'nombre_eleccion' => $nombreEleccion,
                    'fecha_eleccion' => $fechaEleccion
                ]
            ]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'ImportarPadronController'), 500);
        }
    }

    /**
     * Parse and import CSV padrón chunk with smart sync & domicile protection.
     */
    public function importarCSV(): void {
        $this->enforceAuth();

        $guard = new ImportLimitsGuard();
        $geocodeBudget = new GeocodeBudget();

        try {
            $guard->validateUploadedCsv($_FILES['archivo'] ?? []);
        } catch (ImportLimitException $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], $e->getHttpStatus());
            return;
        }

        $selectedLocalidad = trim($_POST['localidad'] ?? '');
        if (empty($selectedLocalidad)) {
            $this->sendJson(['success' => false, 'error' => 'Debe seleccionar o ingresar una localidad de referencia.'], 400);
            return;
        }

        $skipGeocoding = !empty($_POST['skip_geocoding']) && $_POST['skip_geocoding'] === '1';
        $sobreescribirDomicilios = !empty($_POST['sobreescribir_domicilios']) && $_POST['sobreescribir_domicilios'] === '1';
        $importacionId = isset($_POST['importacion_id']) && $_POST['importacion_id'] !== '' ? (int)$_POST['importacion_id'] : null;

        $db = PDOConnection::getConnection();
        $requestedOrgId = $_POST['organizacion_id'] ?? null;

        if ($importacionId !== null) {
            $stmtBatch = $db->prepare("
                SELECT id, organizacion_id, localidad, sobreescribir_domicilios, estado
                FROM padrones_importaciones
                WHERE id = ?
                LIMIT 1
            ");
            $stmtBatch->execute([$importacionId]);
            $batch = $stmtBatch->fetch();
            if (!$batch) {
                $this->sendJson(['success' => false, 'error' => 'Lote de importación no encontrado o sin acceso.'], 404);
                return;
            }
            $tenantId = (int)$batch['organizacion_id'];
            if ($requestedOrgId !== null && $requestedOrgId !== '' && (int)$requestedOrgId !== $tenantId) {
                $this->sendJson(['success' => false, 'error' => 'La organización no coincide con el lote de importación.'], 400);
                return;
            }
            if ($batch['estado'] !== 'en_proceso') {
                $this->sendJson(['success' => false, 'error' => 'El lote de importación ya fue finalizado o no está en proceso.'], 409);
                return;
            }
            $sobreescribirDomicilios = (int)$batch['sobreescribir_domicilios'] === 1;
        } else {
            $tenantId = $this->resolveTargetOrganizacionId($db, $requestedOrgId);
            if ($tenantId === null) {
                $this->sendJson(['success' => false, 'error' => 'Debe seleccionar una organización válida.'], 400);
                return;
            }
        }

        $filePath = $_FILES['archivo']['tmp_name'];
        $handle = fopen($filePath, 'r');
        if (!$handle) {
            $this->sendJson(['success' => false, 'error' => 'No se pudo abrir el archivo subido.'], 500);
            return;
        }

        $firstLine = fgets($handle, $guard->getMaxLineBytes());
        if (!$firstLine) {
            fclose($handle);
            $this->sendJson(['success' => false, 'error' => 'El archivo está vacío.'], 400);
            return;
        }

        $separator = ';';
        if (str_contains($firstLine, ',') && !str_contains($firstLine, ';')) {
            $separator = ',';
        }

        rewind($handle);
        $rawHeaders = fgetcsv($handle, $guard->getMaxLineBytes(), $separator, '"', '\\');
        if (!$rawHeaders) {
            fclose($handle);
            $this->sendJson(['success' => false, 'error' => 'No se pudieron leer los encabezados del archivo.'], 400);
            return;
        }

        try {
            $guard->validateCsvHeader($rawHeaders);
        } catch (ImportLimitException $e) {
            fclose($handle);
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], $e->getHttpStatus());
            return;
        }

        $convertToUtf8 = function($val) {
            if ($val === null || $val === '') return $val;
            if (!mb_check_encoding($val, 'UTF-8')) {
                return mb_convert_encoding($val, 'UTF-8', 'Windows-1252');
            }
            return $val;
        };

        $headers = array_map(function($h) use ($convertToUtf8) {
            $h = $convertToUtf8($h);
            return strtolower(trim(preg_replace('/[\x{FEFF}\x{200B}]/u', '', $h)));
        }, $rawHeaders);

        $findHeader = function($options, $fuzzyCallback = null) use ($headers) {
            foreach ($options as $opt) {
                $idx = array_search(strtolower($opt), $headers);
                if ($idx !== false) {
                    return $idx;
                }
            }
            if ($fuzzyCallback !== null) {
                foreach ($headers as $idx => $h) {
                    if ($fuzzyCallback($h)) {
                        return $idx;
                    }
                }
            }
            return false;
        };

        $colIdx = [
            'dni' => $findHeader(
                ['dni', 'documento', 'nro_dni', 'nro documento'],
                function($h) { return str_contains($h, 'dni') || str_contains($h, 'documento'); }
            ),
            'sexo' => $findHeader(
                ['sexo', 'sex'],
                function($h) { return str_contains($h, 'sex'); }
            ),
            'nombre' => $findHeader(
                ['nombre', 'nombres'],
                function($h) { return str_contains($h, 'nombre') && !str_contains($h, 'domicilio') && !str_contains($h, 'apellido'); }
            ),
            'apellido' => $findHeader(
                ['apellido', 'apellidos'],
                function($h) { return str_contains($h, 'apellido') && !str_contains($h, 'domicilio') && !str_contains($h, 'nombre'); }
            ),
            'calle' => $findHeader(
                ['calle', 'direccion', 'dirección'],
                function($h) { return str_contains($h, 'calle') || str_contains($h, 'direccion') || str_contains($h, 'dirección'); }
            ),
            'numero' => $findHeader(
                ['numero', 'número', 'nro', 'num'],
                function($h) { return $h === 'nro' || $h === 'num' || str_contains($h, 'numero') || str_contains($h, 'número'); }
            ),
            'barrio' => $findHeader(
                ['barrio', 'zona'],
                function($h) { return str_contains($h, 'barrio') || str_contains($h, 'zona'); }
            ),
            'localidad' => $findHeader(
                ['localidad', 'ciudad'],
                function($h) { return str_contains($h, 'localidad') || str_contains($h, 'ciudad'); }
            ),
            'apellido_y_nombre_domicilio' => $findHeader(
                [
                    'apellido_y_nombre_domicilio',
                    'apellido y nombre, domicilio',
                    'apellido_nombre_domicilio',
                    'nombre_completo_domicilio',
                    'datos'
                ],
                function($h) { return str_contains($h, 'nombre') && str_contains($h, 'domicilio'); }
            ),
            'apellido_y_nombre' => $findHeader(
                ['apellido_y_nombre', 'apellido y nombre', 'nombre_completo', 'nombre completo'],
                function($h) { return str_contains($h, 'nombre') && str_contains($h, 'apellido'); }
            ),
            'domicilio' => $findHeader(
                ['domicilio', 'domicilios'],
                function($h) { return str_contains($h, 'domicilio') && !str_contains($h, 'nombre'); }
            ),
            'escuela' => $findHeader(
                ['escuela', 'escuela_votacion', 'establecimiento', 'colegio'],
                function($h) { return str_contains($h, 'escuela') || str_contains($h, 'establecimiento') || str_contains($h, 'colegio'); }
            ),
            'mesa' => $findHeader(
                ['mesa', 'mesa_votacion', 'nro_mesa'],
                function($h) { return str_contains($h, 'mesa'); }
            ),
            'circuito' => $findHeader(
                ['circuito', 'circuito_votacion', 'nro_circuito'],
                function($h) { return str_contains($h, 'circuito'); }
            ),
            'latitud' => $findHeader(
                ['latitud', 'lat', 'latitude'],
                function($h) { return $h === 'lat' || str_contains($h, 'latitud') || str_contains($h, 'latitude'); }
            ),
            'longitud' => $findHeader(
                ['longitud', 'lng', 'lon', 'longitude'],
                function($h) { return $h === 'lng' || $h === 'lon' || str_contains($h, 'longitud') || str_contains($h, 'longitude'); }
            )
        ];

        $hasDni = $colIdx['dni'] !== false;
        $hasNameAndSurname = $colIdx['nombre'] !== false && $colIdx['apellido'] !== false;
        $hasCombinedNameDom = $colIdx['apellido_y_nombre_domicilio'] !== false;
        $hasCombinedName = $colIdx['apellido_y_nombre'] !== false;

        if (!$hasDni || (!$hasNameAndSurname && !$hasCombinedNameDom && !$hasCombinedName)) {
            fclose($handle);
            $this->sendJson([
                'success' => false,
                'error' => 'El archivo CSV debe contener al menos la columna DNI y alguna columna de nombre (ej: Nombre/Apellido o la columna combinada de Padrón).'
            ], 400);
            return;
        }

        $importedCount = 0;
        $updatedCount = 0;
        $protectedDomiciliosCount = 0;
        $errorCount = 0;
        $errors = [];
        $rowNumber = 1;
        $dataRowNumber = 0;

        $isSqlite = $db->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'sqlite';
        $lockClause = $isSqlite ? '' : ' FOR UPDATE';

        // Prepared statements for performance
        $stmtFindPersona = $db->prepare("
            SELECT id, dni, circuito_votacion, escuela_votacion, mesa_votacion, estado_padron, origen
            FROM personas
            WHERE organizacion_id = ? AND (dni_normalizado = ? OR dni = ?)
            LIMIT 1{$lockClause}
        ");
        $stmtHasOpenHistorial = $db->prepare("
            SELECT id
            FROM persona_padron_historial
            WHERE organizacion_id = ? AND persona_id = ? AND vigente_hasta IS NULL
            LIMIT 1
        ");
        $stmtCloseHistorial = $db->prepare("
            UPDATE persona_padron_historial
            SET vigente_hasta = NOW()
            WHERE organizacion_id = ? AND persona_id = ? AND vigente_hasta IS NULL
        ");
        $stmtInsertHistorial = $db->prepare("
            INSERT INTO persona_padron_historial (
                organizacion_id, persona_id, padron_importacion_id,
                circuito_votacion, escuela_votacion, mesa_votacion,
                estado_en_padron, vigente_desde, vigente_hasta
            ) VALUES (?, ?, ?, ?, ?, ?, 'activo', NOW(), NULL)
        ");
        $stmtFindDomicilio = $db->prepare("
            SELECT id, calle, numero, barrio_id, localidad, latitud, longitud, origen, editado_manual
            FROM domicilios
            WHERE persona_id = ?
            LIMIT 1
        ");
        $stmtFindBarrio = $db->prepare("SELECT id, nombre FROM barrios WHERE localidad = ? AND (organizacion_id IS NULL OR organizacion_id = ?) ORDER BY organizacion_id IS NULL DESC, id ASC");
        $stmtInsertBarrio = $db->prepare("INSERT INTO barrios (organizacion_id, nombre, localidad) VALUES (?, ?, ?)");
        $barriosCache = [];

        $stmtInsertPersona = $db->prepare("
            INSERT INTO personas (
                organizacion_id, dni, dni_normalizado, nombre, apellido, fecha_nacimiento,
                sexo, observaciones, escuela_votacion, mesa_votacion, circuito_votacion,
                origen, estado_padron, ultimo_padron_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'padron', 'activo', ?)
        ");

        $stmtUpdatePersona = $db->prepare("
            UPDATE personas
            SET dni_normalizado = ?, nombre = ?, apellido = ?,
                sexo = CASE WHEN ? IN ('M', 'F') THEN ? ELSE sexo END,
                escuela_votacion = ?, mesa_votacion = ?, circuito_votacion = ?,
                origen = 'padron', estado_padron = 'activo', ultimo_padron_id = ?
            WHERE id = ? AND organizacion_id = ?
        ");

        $stmtInsertDomicilio = $db->prepare("
            INSERT INTO domicilios (persona_id, calle, numero, barrio_id, localidad, latitud, longitud, origen, editado_manual)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'padron', 0)
        ");

        $stmtUpdateDomicilio = $db->prepare("
            UPDATE domicilios
            SET calle = ?, numero = ?, barrio_id = ?, localidad = ?, latitud = ?, longitud = ?,
                origen = 'padron', editado_manual = 0
            WHERE id = ?
        ");

        $stmtBarrioCenter = $db->prepare("
            SELECT AVG(d.latitud) as lat, AVG(d.longitud) as lng
            FROM domicilios d
            INNER JOIN personas p ON d.persona_id = p.id
            WHERE p.organizacion_id = ? AND d.barrio_id = ? AND d.latitud IS NOT NULL AND d.longitud IS NOT NULL
        ");

        while (($row = fgetcsv($handle, $guard->getMaxLineBytes(), $separator, '"', '\\')) !== false) {
            $dataRowNumber++;
            $rowNumber++;

            try {
                $guard->validateCsvRow($row, $dataRowNumber);
            } catch (ImportLimitException $e) {
                fclose($handle);
                $this->sendJson(['success' => false, 'error' => $e->getMessage()], $e->getHttpStatus());
                return;
            }

            $row = array_map($convertToUtf8, $row);

            if (count($row) < count($headers)) {
                $row = array_pad($row, count($headers), '');
            }

            $rawDni = trim($row[$colIdx['dni']] ?? '');
            $dni = PadronHelper::normalizeDni($rawDni);
            if ($dni === '') {
                $errorCount++;
                if (count($errors) < 50) {
                    $errors[] = "Fila $rowNumber: Campo DNI vacío o inválido.";
                }
                continue;
            }

            $sexo = 'X';
            if ($colIdx['sexo'] !== false) {
                $sValue = strtoupper(trim($row[$colIdx['sexo']]));
                if (in_array($sValue, ['M', 'F', 'X'])) {
                    $sexo = $sValue;
                }
            }

            $nombre = '';
            $apellido = '';
            $calle = '';
            $numero = null;
            $barrioNombre = '';
            $localidad = $selectedLocalidad;

            if ($colIdx['apellido_y_nombre_domicilio'] !== false && !empty(trim($row[$colIdx['apellido_y_nombre_domicilio']] ?? ''))) {
                $combined = trim($row[$colIdx['apellido_y_nombre_domicilio']]);
                $parts = array_map('trim', explode(',', $combined));

                $fullName = $parts[0] ?? '';
                if (!empty($fullName)) {
                    $nameWords = array_filter(explode(' ', $fullName));
                    if (count($nameWords) > 0) {
                        $apellido = array_shift($nameWords);
                        $nombre = implode(' ', $nameWords);
                    }
                }

                $addressText = $parts[1] ?? '';
                if (!empty($addressText)) {
                    $parsedAddr = PadronHelper::parseAddressFromCombined($addressText);
                    $calle = $parsedAddr['calle'];
                    $numero = $parsedAddr['numero'];
                    $barrioNombre = $parsedAddr['barrio'];
                }
            } else {
                if ($colIdx['apellido_y_nombre'] !== false && !empty(trim($row[$colIdx['apellido_y_nombre']] ?? ''))) {
                    $fullName = trim($row[$colIdx['apellido_y_nombre']]);
                    $nameWords = array_filter(explode(' ', $fullName));
                    if (count($nameWords) > 0) {
                        $apellido = array_shift($nameWords);
                        $nombre = implode(' ', $nameWords);
                    }
                } else {
                    $nombre = $colIdx['nombre'] !== false ? trim($row[$colIdx['nombre']]) : '';
                    $apellido = $colIdx['apellido'] !== false ? trim($row[$colIdx['apellido']]) : '';
                }

                if ($colIdx['domicilio'] !== false && !empty(trim($row[$colIdx['domicilio']] ?? ''))) {
                    $calle = trim($row[$colIdx['domicilio']]);
                    if (preg_match('/(?:Barrio|B°|Ba\.|Bco)\s+([^,]+)/i', $calle, $matches)) {
                        $barrioNombre = trim($matches[0]);
                    }
                } else {
                    $calle = $colIdx['calle'] !== false ? trim($row[$colIdx['calle']]) : '';
                    $numero = $colIdx['numero'] !== false ? trim($row[$colIdx['numero']]) : null;
                    $barrioNombre = $colIdx['barrio'] !== false ? trim($row[$colIdx['barrio']]) : '';
                }
            }

            if (empty($nombre) || empty($apellido)) {
                $errorCount++;
                if (count($errors) < 50) {
                    $errors[] = "Fila $rowNumber (DNI $dni): Nombre o Apellido no se pudo extraer o está vacío.";
                }
                continue;
            }

            if (empty($localidad) && $colIdx['localidad'] !== false && !empty(trim($row[$colIdx['localidad']] ?? ''))) {
                $localidad = trim($row[$colIdx['localidad']]);
            }

            if (empty($barrioNombre)) {
                $barrioNombre = 'Centro';
            }

            $rawEscuela = $colIdx['escuela'] !== false && $row[$colIdx['escuela']] !== '' ? trim($row[$colIdx['escuela']]) : null;
            $escuela = null;
            $escuelaDireccion = null;

            if ($rawEscuela !== null) {
                if (str_contains($rawEscuela, ',')) {
                    $escParts = array_map('trim', explode(',', $rawEscuela, 2));
                    $escuela = $escParts[0];
                    $escuelaDireccion = $escParts[1];
                } else {
                    $escuela = $rawEscuela;
                }
            }

            $mesa = $colIdx['mesa'] !== false && $row[$colIdx['mesa']] !== '' ? trim($row[$colIdx['mesa']]) : null;
            $circuito = $colIdx['circuito'] !== false && $row[$colIdx['circuito']] !== '' ? trim($row[$colIdx['circuito']]) : null;

            $latInput = $colIdx['latitud'] !== false && $row[$colIdx['latitud']] !== '' ? (float)$row[$colIdx['latitud']] : null;
            $lngInput = $colIdx['longitud'] !== false && $row[$colIdx['longitud']] !== '' ? (float)$row[$colIdx['longitud']] : null;

            try {
                $db->beginTransaction();

                $barrioId = null;
                if (!empty($barrioNombre)) {
                    $locKey = mb_strtolower(trim($localidad), 'UTF-8');
                    if (!isset($barriosCache[$locKey])) {
                        $stmtFindBarrio->execute([$localidad, $tenantId]);
                        $barriosCache[$locKey] = $stmtFindBarrio->fetchAll(\PDO::FETCH_ASSOC);
                    }

                    $matchedBarrio = PadronHelper::findMatchingBarrio($barrioNombre, $barriosCache[$locKey]);
                    if ($matchedBarrio !== null) {
                        $barrioId = (int)$matchedBarrio['id'];
                        if (!empty($matchedBarrio['extracted_street'])) {
                            $extractedStreet = $matchedBarrio['extracted_street'];
                            if ($calle === $barrioNombre || $calle === '') {
                                $calle = $extractedStreet;
                            } elseif (!str_contains(mb_strtoupper($calle, 'UTF-8'), mb_strtoupper($extractedStreet, 'UTF-8'))) {
                                $calle = $extractedStreet . ' - ' . $calle;
                            }
                        }
                    } else {
                        $stmtInsertBarrio->execute([$tenantId, $barrioNombre, $localidad]);
                        $barrioId = (int)$db->lastInsertId();
                        $barriosCache[$locKey][] = ['id' => $barrioId, 'nombre' => $barrioNombre];
                    }
                }

                if (!empty($escuela)) {
                    $this->resolveSchoolCoordinates($db, $tenantId, $escuela, $escuelaDireccion, $localidad, $skipGeocoding, $geocodeBudget);
                }

                $stmtFindPersona->execute([$tenantId, $dni, $dni]);
                $existingPersona = $stmtFindPersona->fetch();

                if ($existingPersona) {
                    $personaId = (int)$existingPersona['id'];
                    $wasBaja = ($existingPersona['estado_padron'] ?? '') === 'baja_padron';
                    $electoralChanged = PadronHelper::hasElectoralDataChanged(
                        $existingPersona,
                        $circuito ?: null,
                        $escuela ?: null,
                        $mesa ?: null
                    );

                    $stmtFindDomicilio->execute([$personaId]);
                    $existingDom = $stmtFindDomicilio->fetch() ?: null;

                    $stmtUpdatePersona->execute([
                        $dni,
                        $nombre,
                        $apellido,
                        $sexo,
                        $sexo,
                        $escuela ?: null,
                        $mesa ?: null,
                        $circuito ?: null,
                        $importacionId,
                        $personaId,
                        $tenantId
                    ]);

                    $stmtHasOpenHistorial->execute([$tenantId, $personaId]);
                    $hasOpenHistorial = (bool)$stmtHasOpenHistorial->fetchColumn();
                    if ($electoralChanged || $wasBaja || !$hasOpenHistorial) {
                        if ($hasOpenHistorial) {
                            $stmtCloseHistorial->execute([$tenantId, $personaId]);
                        }
                        $stmtInsertHistorial->execute([
                            $tenantId,
                            $personaId,
                            $importacionId,
                            $circuito ?: null,
                            $escuela ?: null,
                            $mesa ?: null
                        ]);
                    }

                    if (!empty($calle) && $barrioId) {
                        if (PadronHelper::shouldPreserveDomicilio($existingDom, $sobreescribirDomicilios)) {
                            $protectedDomiciliosCount++;
                        } elseif ($existingDom) {
                            $addressChanged = PadronHelper::hasDomicilioAddressChanged(
                                $existingDom,
                                $calle,
                                $numero ?: null,
                                (int)$barrioId,
                                $localidad
                            );
                            $hasExistingCoords = $existingDom['latitud'] !== null && $existingDom['longitud'] !== null;

                            // Preserve stable coordinates if address didn't change and CSV didn't bring new coords
                            if (!$addressChanged && $hasExistingCoords && ($latInput === null || $lngInput === null)) {
                                $coords = ['lat' => (float)$existingDom['latitud'], 'lng' => (float)$existingDom['longitud']];
                            } else {
                                $coords = $this->resolveCoordinates($db, $stmtBarrioCenter, $tenantId, (int)$barrioId, $latInput, $lngInput, $calle, $localidad, $skipGeocoding, $geocodeBudget);
                            }

                            $stmtUpdateDomicilio->execute([
                                $calle,
                                $numero ?: null,
                                $barrioId,
                                $localidad,
                                $coords['lat'],
                                $coords['lng'],
                                (int)$existingDom['id']
                            ]);
                        } else {
                            $coords = $this->resolveCoordinates($db, $stmtBarrioCenter, $tenantId, (int)$barrioId, $latInput, $lngInput, $calle, $localidad, $skipGeocoding, $geocodeBudget);
                            $stmtInsertDomicilio->execute([
                                $personaId,
                                $calle,
                                $numero ?: null,
                                $barrioId,
                                $localidad,
                                $coords['lat'],
                                $coords['lng']
                            ]);
                        }
                    }
                    $updatedCount++;
                } else {
                    $estimatedBirthdate = $this->estimateBirthdateFromDni($dni);

                    $stmtInsertPersona->execute([
                        $tenantId,
                        $dni,
                        $dni,
                        $nombre,
                        $apellido,
                        $estimatedBirthdate,
                        $sexo,
                        'Importado desde padrón.',
                        $escuela ?: null,
                        $mesa ?: null,
                        $circuito ?: null,
                        $importacionId
                    ]);
                    $personaId = (int)$db->lastInsertId();

                    $stmtInsertHistorial->execute([
                        $tenantId,
                        $personaId,
                        $importacionId,
                        $circuito ?: null,
                        $escuela ?: null,
                        $mesa ?: null
                    ]);

                    if (!empty($calle) && $barrioId) {
                        $coords = $this->resolveCoordinates($db, $stmtBarrioCenter, $tenantId, (int)$barrioId, $latInput, $lngInput, $calle, $localidad, $skipGeocoding, $geocodeBudget);
                        $stmtInsertDomicilio->execute([
                            $personaId,
                            $calle,
                            $numero ?: null,
                            $barrioId,
                            $localidad,
                            $coords['lat'],
                            $coords['lng']
                        ]);
                    }
                    $importedCount++;
                }

                $db->commit();
            } catch (\Throwable $e) {
                if ($db->inTransaction()) {
                    $db->rollBack();
                }
                $errorCount++;
                $safeMsg = ErrorResponder::logAndMessage($e, 'ImportarPadronController::row');
                if (count($errors) < 50) {
                    $errors[] = "Fila $rowNumber (DNI $dni): " . $safeMsg;
                }
            }
        }

        fclose($handle);

        if ($importacionId !== null) {
            $stmtAccum = $db->prepare("
                UPDATE padrones_importaciones
                SET importados = importados + ?,
                    actualizados = actualizados + ?,
                    domicilios_protegidos = domicilios_protegidos + ?,
                    errores = errores + ?
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmtAccum->execute([
                $importedCount,
                $updatedCount,
                $protectedDomiciliosCount,
                $errorCount,
                $importacionId,
                $tenantId
            ]);
        } else {
            AuditLogger::log('alta', "Carga masiva de padrón: $importedCount importados, $updatedCount actualizados, $protectedDomiciliosCount domicilios protegidos, $errorCount errores.");
        }

        $this->sendJson([
            'success' => true,
            'message' => 'Procesamiento de lote completado.',
            'data' => [
                'imported' => $importedCount,
                'updated' => $updatedCount,
                'protected_domicilios' => $protectedDomiciliosCount,
                'errors_count' => $errorCount,
                'errors' => array_slice($errors, 0, 50),
                'geocoded_calls' => $geocodeBudget->getCallsUsed(),
                'geocode_cap_reached' => $geocodeBudget->isExhausted()
            ]
        ]);
    }

    /**
     * Finalize a tracked padrón import batch: detect bajas (if full localidad sync),
     * version persona_padron_historial, and refresh active voting schools for the locality.
     */
    public function finalizarImportacion(): void {
        $this->enforceAuth();

        $importacionId = (int)($_POST['importacion_id'] ?? 0);
        if ($importacionId <= 0) {
            $this->sendJson(['success' => false, 'error' => 'ID de importación inválido.'], 400);
            return;
        }

        $estadoFinal = ($_POST['estado'] ?? 'completado') === 'error' ? 'error' : 'completado';
        $db = PDOConnection::getConnection();

        try {
            $stmt = $db->prepare("
                SELECT * FROM padrones_importaciones
                WHERE id = ?
                LIMIT 1
            ");
            $stmt->execute([$importacionId]);
            $batch = $stmt->fetch();

            if (!$batch) {
                $this->sendJson(['success' => false, 'error' => 'Importación no encontrada.'], 404);
                return;
            }

            $tenantId = (int)$batch['organizacion_id'];
            $requestedOrgId = $_POST['organizacion_id'] ?? null;
            if ($requestedOrgId !== null && $requestedOrgId !== '' && (int)$requestedOrgId !== $tenantId) {
                $this->sendJson(['success' => false, 'error' => 'La organización no coincide con el lote de importación.'], 400);
                return;
            }

            if ($batch['estado'] !== 'en_proceso') {
                $this->sendJson([
                    'success' => true,
                    'message' => 'Sincronización de padrón ya finalizada.',
                    'data' => $batch
                ]);
                return;
            }

            $db->beginTransaction();

            $bajasCount = 0;
            $esVigente = 0;
            if ($estadoFinal === 'completado' && $batch['alcance'] === 'localidad') {
                $localidad = $batch['localidad'];

                // 1. Close open historial rows for active padrón voters not seen in this batch
                $stmtCloseBajasHistorial = $db->prepare("
                    UPDATE persona_padron_historial
                    SET vigente_hasta = NOW()
                    WHERE organizacion_id = ?
                      AND vigente_hasta IS NULL
                      AND EXISTS (
                          SELECT 1 FROM personas p
                          WHERE p.id = persona_padron_historial.persona_id
                            AND p.organizacion_id = persona_padron_historial.organizacion_id
                            AND p.origen = 'padron'
                            AND p.estado_padron = 'activo'
                            AND (p.ultimo_padron_id IS NULL OR p.ultimo_padron_id <> ?)
                            AND (
                                EXISTS (
                                    SELECT 1 FROM domicilios d
                                    WHERE d.persona_id = p.id
                                      AND LOWER(TRIM(d.localidad)) = LOWER(TRIM(?))
                                )
                                OR EXISTS (
                                    SELECT 1 FROM padrones_importaciones pi
                                    WHERE pi.id = p.ultimo_padron_id
                                      AND pi.organizacion_id = p.organizacion_id
                                      AND LOWER(TRIM(pi.localidad)) = LOWER(TRIM(?))
                                )
                            )
                      )
                ");
                $stmtCloseBajasHistorial->execute([$tenantId, $importacionId, $localidad, $localidad]);

                // 2. Record open baja_padron snapshot in persona_padron_historial
                $stmtInsertBajasHistorial = $db->prepare("
                    INSERT INTO persona_padron_historial (
                        organizacion_id, persona_id, padron_importacion_id,
                        circuito_votacion, escuela_votacion, mesa_votacion,
                        estado_en_padron, vigente_desde, vigente_hasta
                    )
                    SELECT
                        p.organizacion_id, p.id, ?,
                        NULL, NULL, NULL,
                        'baja_padron', NOW(), NULL
                    FROM personas p
                    WHERE p.organizacion_id = ?
                      AND p.origen = 'padron'
                      AND p.estado_padron = 'activo'
                      AND (p.ultimo_padron_id IS NULL OR p.ultimo_padron_id <> ?)
                      AND (
                          EXISTS (
                              SELECT 1 FROM domicilios d
                              WHERE d.persona_id = p.id
                                AND LOWER(TRIM(d.localidad)) = LOWER(TRIM(?))
                          )
                          OR EXISTS (
                              SELECT 1 FROM padrones_importaciones pi
                              WHERE pi.id = p.ultimo_padron_id
                                AND pi.organizacion_id = p.organizacion_id
                                AND LOWER(TRIM(pi.localidad)) = LOWER(TRIM(?))
                          )
                      )
                ");
                $stmtInsertBajasHistorial->execute([$importacionId, $tenantId, $importacionId, $localidad, $localidad]);

                // 3. Mark baja_padron and clear electoral assignment on personas (keeping gestiones/visitas/domicilios intact)
                $stmtBajas = $db->prepare("
                    UPDATE personas
                    SET estado_padron = 'baja_padron',
                        circuito_votacion = NULL,
                        escuela_votacion = NULL,
                        mesa_votacion = NULL
                    WHERE organizacion_id = ?
                      AND origen = 'padron'
                      AND estado_padron = 'activo'
                      AND (ultimo_padron_id IS NULL OR ultimo_padron_id <> ?)
                      AND (
                          EXISTS (
                              SELECT 1 FROM domicilios d
                              WHERE d.persona_id = personas.id
                                AND LOWER(TRIM(d.localidad)) = LOWER(TRIM(?))
                          )
                          OR EXISTS (
                              SELECT 1 FROM padrones_importaciones pi
                              WHERE pi.id = personas.ultimo_padron_id
                                AND pi.organizacion_id = personas.organizacion_id
                                AND LOWER(TRIM(pi.localidad)) = LOWER(TRIM(?))
                          )
                      )
                ");
                $stmtBajas->execute([$tenantId, $importacionId, $localidad, $localidad]);
                $bajasCount = $stmtBajas->rowCount();

                // 4. Update active status of voting schools in this locality
                $stmtSchools = $db->prepare("
                    UPDATE escuelas_votacion
                    SET activa = CASE
                        WHEN EXISTS (
                            SELECT 1 FROM personas p
                            WHERE p.organizacion_id = escuelas_votacion.organizacion_id
                              AND p.estado_padron IN ('activo', 'manual')
                              AND p.escuela_votacion = escuelas_votacion.nombre
                        ) THEN 1
                        ELSE 0
                    END
                    WHERE organizacion_id = ?
                      AND LOWER(TRIM(localidad)) = LOWER(TRIM(?))
                ");
                $stmtSchools->execute([$tenantId, $localidad]);

                // 5. Mark this batch as the current active padrón for (organizacion_id, localidad)
                $stmtClearVigente = $db->prepare("
                    UPDATE padrones_importaciones
                    SET es_vigente = 0
                    WHERE organizacion_id = ?
                      AND LOWER(TRIM(localidad)) = LOWER(TRIM(?))
                      AND id <> ?
                ");
                $stmtClearVigente->execute([$tenantId, $localidad, $importacionId]);
                $esVigente = 1;
            } elseif ($estadoFinal === 'completado') {
                // Partial batch only becomes vigente if no active padrón exists yet for this locality
                $stmtHasVigente = $db->prepare("
                    SELECT id FROM padrones_importaciones
                    WHERE organizacion_id = ?
                      AND LOWER(TRIM(localidad)) = LOWER(TRIM(?))
                      AND es_vigente = 1
                    LIMIT 1
                ");
                $stmtHasVigente->execute([$tenantId, $batch['localidad']]);
                $esVigente = $stmtHasVigente->fetchColumn() ? 0 : 1;
            }

            if ($estadoFinal === 'completado') {
                $this->consolidateBarrios($db, $tenantId, $batch['localidad']);
            }

            $stmtClose = $db->prepare("
                UPDATE padrones_importaciones
                SET bajas = ?, estado = ?, es_vigente = ?, finished_at = NOW()
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmtClose->execute([$bajasCount, $estadoFinal, $esVigente, $importacionId, $tenantId]);

            $db->commit();

            $stmtUpdated = $db->prepare("SELECT * FROM padrones_importaciones WHERE id = ? AND organizacion_id = ? LIMIT 1");
            $stmtUpdated->execute([$importacionId, $tenantId]);
            $finalBatch = $stmtUpdated->fetch();

            AuditLogger::log(
                'alta',
                "Sincronización de padrón ({$batch['localidad']}, alcance {$batch['alcance']}): {$finalBatch['importados']} importados, {$finalBatch['actualizados']} actualizados, {$finalBatch['domicilios_protegidos']} domicilios protegidos, {$bajasCount} bajas, {$finalBatch['errores']} errores."
            );

            $this->sendJson([
                'success' => true,
                'message' => 'Sincronización de padrón finalizada.',
                'data' => $finalBatch
            ]);
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'ImportarPadronController'), 500);
        }
    }

    /**
     * Consolidate duplicate/typo/street-suffixed tenant barrios for a locality after batch completion.
     * Moves any street suffix into domicilios.calle, repoints domicilios/referentes, and deletes orphan duplicates.
     */
    private function consolidateBarrios(\PDO $db, int $tenantId, string $localidad): void {
        $stmtList = $db->prepare("
            SELECT b.id, b.organizacion_id, b.nombre, COUNT(d.id) AS uso_count
            FROM barrios b
            LEFT JOIN domicilios d ON d.barrio_id = b.id
            WHERE (b.organizacion_id IS NULL OR b.organizacion_id = ?)
              AND LOWER(TRIM(b.localidad)) = LOWER(TRIM(?))
            GROUP BY b.id, b.organizacion_id, b.nombre
            ORDER BY (b.organizacion_id IS NULL) DESC, uso_count DESC, CHAR_LENGTH(b.nombre) ASC, b.id ASC
        ");
        $stmtList->execute([$tenantId, $localidad]);
        $rows = $stmtList->fetchAll(\PDO::FETCH_ASSOC);

        if (count($rows) <= 1) {
            return;
        }

        // First collect canonical rows (prioritizing high-usage and shorter names)
        $canonical = [];
        $merges = [];

        foreach ($rows as $row) {
            $id = (int)$row['id'];
            $isTenantOwned = $row['organizacion_id'] !== null && (int)$row['organizacion_id'] === $tenantId;
            $nombre = trim((string)$row['nombre']);

            if ($isTenantOwned) {
                $match = PadronHelper::findMatchingBarrio($nombre, $canonical);
                if ($match !== null && (int)$match['id'] !== $id) {
                    $merges[] = [
                        'from_id' => $id,
                        'from_name' => $nombre,
                        'to_id' => (int)$match['id'],
                        'extracted_street' => $match['extracted_street'],
                    ];
                    continue;
                }
            }

            $canonical[] = ['id' => $id, 'nombre' => $nombre];
        }

        if (empty($merges)) {
            return;
        }

        $stmtMoveStreet = $db->prepare("
            UPDATE domicilios d
            INNER JOIN personas p ON d.persona_id = p.id
            SET d.calle = CASE
                WHEN d.calle = ? OR d.calle IS NULL OR TRIM(d.calle) = '' THEN ?
                ELSE CONCAT(?, ' - ', d.calle)
            END
            WHERE p.organizacion_id = ? AND d.barrio_id = ?
        ");
        $stmtRepointDom = $db->prepare("
            UPDATE domicilios d
            INNER JOIN personas p ON d.persona_id = p.id
            SET d.barrio_id = ?
            WHERE p.organizacion_id = ? AND d.barrio_id = ?
        ");
        $stmtRepointRef = $db->prepare("
            UPDATE referentes
            SET barrio_id = ?
            WHERE organizacion_id = ? AND barrio_id = ?
        ");
        $stmtDeleteOrphan = $db->prepare("
            DELETE FROM barrios
            WHERE id = ? AND organizacion_id = ?
              AND NOT EXISTS (SELECT 1 FROM domicilios WHERE barrio_id = barrios.id)
              AND NOT EXISTS (SELECT 1 FROM referentes WHERE barrio_id = barrios.id)
        ");

        foreach ($merges as $m) {
            if (!empty($m['extracted_street'])) {
                $stmtMoveStreet->execute([$m['from_name'], $m['extracted_street'], $m['extracted_street'], $tenantId, $m['from_id']]);
            }
            $stmtRepointDom->execute([$m['to_id'], $tenantId, $m['from_id']]);
            $stmtRepointRef->execute([$m['to_id'], $tenantId, $m['from_id']]);
            $stmtDeleteOrphan->execute([$m['from_id'], $tenantId]);
        }
    }

    /**
     * List recent padrón imports (optionally filtered by organizacion_id).
     */
    public function listarHistorial(): void {
        $this->enforceAuth();

        try {
            $db = PDOConnection::getConnection();
            $requestedOrgId = $_GET['organizacion_id'] ?? null;

            $sql = "
                SELECT pi.*, o.nombre AS organizacion_nombre, CONCAT(u.nombre, ' ', u.apellido) AS usuario_nombre
                FROM padrones_importaciones pi
                LEFT JOIN organizaciones o ON pi.organizacion_id = o.id
                LEFT JOIN usuarios u ON pi.usuario_id = u.id
            ";
            $params = [];
            if ($requestedOrgId !== null && $requestedOrgId !== '') {
                $sql .= " WHERE pi.organizacion_id = ? ";
                $params[] = (int)$requestedOrgId;
            }
            $sql .= " ORDER BY pi.id DESC LIMIT 30";

            $stmt = $db->prepare($sql);
            $stmt->execute($params);
            $this->sendJson(['success' => true, 'data' => $stmt->fetchAll()]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'ImportarPadronController'), 500);
        }
    }

    private static array $inMemoryGeocodeCache = [];

    private function cleanSchoolNameForGeocoding(string $name): string {
        $name = str_ireplace(['esc.', 'escuela:'], 'Escuela ', $name);
        $name = str_ireplace(['tecn.', 'tecnica'], 'Técnica ', $name);
        $name = str_ireplace(['col.', 'colegio:'], 'Colegio ', $name);
        $name = str_ireplace(['n°', 'n° ', 'nro.', 'nro'], ' ', $name);
        $name = preg_replace('/\s+/', ' ', $name);
        return trim($name);
    }

    private function cleanAddressForGeocoding(string $address): string {
        $cleaned = preg_replace('/\b(mz|manzana|lt|lote|cs|casa|sec|sector|block|monoblock|dpto|depto|piso|sn|s\/n|s\/no)\b.*/i', '', $address);
        $cleaned = str_ireplace(['b°', 'ba.', 'bco'], 'Barrio', $cleaned);
        $cleaned = trim(preg_replace('/[\s,]+$/', '', $cleaned));
        $cleaned = trim(preg_replace('/^[\s,]+/', '', $cleaned));
        return $cleaned;
    }

    private function resolveSchoolCoordinates($db, int $tenantId, ?string $nombre, ?string $direccion, string $localidad, bool $skipGeocoding = false, ?GeocodeBudget $budget = null): ?int {
        if (empty($nombre)) return null;

        $stmt = $db->prepare("SELECT id, activa, direccion FROM escuelas_votacion WHERE organizacion_id = ? AND nombre = ? AND localidad = ?");
        $stmt->execute([$tenantId, $nombre, $localidad]);
        $existingSchool = $stmt->fetch();

        if ($existingSchool) {
            $schoolId = (int)$existingSchool['id'];
            if ((int)$existingSchool['activa'] === 0 || (empty($existingSchool['direccion']) && !empty($direccion))) {
                $stmtReactivate = $db->prepare("
                    UPDATE escuelas_votacion
                    SET activa = 1, direccion = COALESCE(NULLIF(direccion, ''), ?)
                    WHERE id = ? AND organizacion_id = ?
                ");
                $stmtReactivate->execute([$direccion ?: null, $schoolId, $tenantId]);
            }
            return $schoolId;
        }

        $lat = null;
        $lng = null;

        if (!$skipGeocoding) {
            $queryAddress = !empty($direccion) ? $direccion : $nombre;
            if (!empty($queryAddress)) {
                $cleanedSchoolName = $this->cleanSchoolNameForGeocoding($queryAddress);
                $schoolCacheKey = $tenantId . '||school||' . strtolower($cleanedSchoolName . '||' . $localidad);
                if (array_key_exists($schoolCacheKey, self::$inMemoryGeocodeCache)) {
                    $latLng = self::$inMemoryGeocodeCache[$schoolCacheKey];
                } elseif ($budget === null || $budget->consume()) {
                    usleep(300000);
                    $latLng = $this->geocodeAddress($cleanedSchoolName, $localidad);
                    self::$inMemoryGeocodeCache[$schoolCacheKey] = $latLng;
                } else {
                    $latLng = null;
                }
                if ($latLng) {
                    $lat = $latLng['lat'];
                    $lng = $latLng['lng'];
                }
            }
        }

        if ($lat === null || $lng === null) {
            $localidadLower = strtolower($localidad);
            if (str_contains($localidadLower, 'alberdi')) {
                $lat = -27.5861; $lng = -65.6200;
            } elseif (str_contains($localidadLower, 'concepción') || str_contains($localidadLower, 'concepcion')) {
                $lat = -27.3456; $lng = -65.5944;
            } elseif (str_contains($localidadLower, 'famaillá') || str_contains($localidadLower, 'famailla')) {
                $lat = -27.0528; $lng = -65.4022;
            } else {
                $lat = -26.8241; $lng = -65.2222;
            }
            $lat += (mt_rand(-1000, 1000) / 1000000);
            $lng += (mt_rand(-1000, 1000) / 1000000);
        }

        $stmtInsert = $db->prepare("
            INSERT INTO escuelas_votacion (organizacion_id, nombre, direccion, localidad, latitud, longitud, activa)
            VALUES (?, ?, ?, ?, ?, ?, 1)
        ");
        $stmtInsert->execute([$tenantId, $nombre, $direccion ?: null, $localidad, $lat, $lng]);
        return (int)$db->lastInsertId();
    }

    private function geocodeAddress(string $direccion, string $localidad): ?array {
        $query = "{$direccion}, {$localidad}, Tucumán, Argentina";
        $url = "https://nominatim.openstreetmap.org/search?q=" . urlencode($query) . "&format=json&limit=1";

        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 1);
        curl_setopt($ch, CURLOPT_TIMEOUT, 2);
        curl_setopt($ch, CURLOPT_USERAGENT, 'CRMTerritorialApp/1.0 (martin@esperanza.org)');

        $response = curl_exec($ch);
        curl_close($ch);

        if (!$response) return null;

        $json = json_decode($response, true);
        if (is_array($json) && count($json) > 0 && isset($json[0]['lat']) && isset($json[0]['lon'])) {
            return [
                'lat' => (float)$json[0]['lat'],
                'lng' => (float)$json[0]['lon']
            ];
        }

        return null;
    }

    private function resolveCoordinates($db, $stmtBarrioCenter, int $tenantId, int $barrioId, ?float $latInput, ?float $lngInput, string $calle, string $localidad, bool $skipGeocoding = false, ?GeocodeBudget $budget = null): array {
        if ($latInput !== null && $lngInput !== null) {
            return ['lat' => $latInput, 'lng' => $lngInput];
        }

        if (empty($calle)) {
            return $this->getFallbackCenterCoordinates($db, $stmtBarrioCenter, $tenantId, $barrioId, $localidad);
        }

        $cleanAddress = $this->cleanAddressForGeocoding($calle);
        if (empty($cleanAddress)) {
            return $this->getFallbackCenterCoordinates($db, $stmtBarrioCenter, $tenantId, $barrioId, $localidad);
        }

        $cacheKey = $tenantId . '||' . strtolower($cleanAddress . '||' . $localidad);

        if ($skipGeocoding) {
            return $this->getFallbackCenterCoordinates($db, $stmtBarrioCenter, $tenantId, $barrioId, $localidad);
        }

        if (array_key_exists($cacheKey, self::$inMemoryGeocodeCache)) {
            $coords = self::$inMemoryGeocodeCache[$cacheKey];
            if ($coords === null) {
                return $this->getFallbackCenterCoordinates($db, $stmtBarrioCenter, $tenantId, $barrioId, $localidad);
            }
            return [
                'lat' => $coords['lat'] + (mt_rand(-200, 200) / 1000000),
                'lng' => $coords['lng'] + (mt_rand(-200, 200) / 1000000)
            ];
        }

        $stmtFind = $db->prepare("
            SELECT d.latitud, d.longitud
            FROM domicilios d
            INNER JOIN personas p ON d.persona_id = p.id
            WHERE p.organizacion_id = ? AND (d.calle = ? OR d.calle LIKE ?) AND d.localidad = ? AND d.latitud IS NOT NULL AND d.longitud IS NOT NULL
            LIMIT 1
        ");
        $stmtFind->execute([$tenantId, $calle, $cleanAddress . '%', $localidad]);
        $dbCoords = $stmtFind->fetch();

        if ($dbCoords) {
            $coords = ['lat' => (float)$dbCoords['latitud'], 'lng' => (float)$dbCoords['longitud']];
            self::$inMemoryGeocodeCache[$cacheKey] = $coords;
            return [
                'lat' => $coords['lat'] + (mt_rand(-200, 200) / 1000000),
                'lng' => $coords['lng'] + (mt_rand(-200, 200) / 1000000)
            ];
        }

        if ($budget !== null && !$budget->consume()) {
            return $this->getFallbackCenterCoordinates($db, $stmtBarrioCenter, $tenantId, $barrioId, $localidad);
        }

        usleep(300000);
        $latLng = $this->geocodeAddress($cleanAddress, $localidad);

        if ($latLng) {
            self::$inMemoryGeocodeCache[$cacheKey] = $latLng;
            return [
                'lat' => $latLng['lat'] + (mt_rand(-200, 200) / 1000000),
                'lng' => $latLng['lng'] + (mt_rand(-200, 200) / 1000000)
            ];
        }

        self::$inMemoryGeocodeCache[$cacheKey] = null;
        return $this->getFallbackCenterCoordinates($db, $stmtBarrioCenter, $tenantId, $barrioId, $localidad);
    }

    private function getFallbackCenterCoordinates($db, $stmtBarrioCenter, int $tenantId, int $barrioId, string $localidad): array {
        $stmtBarrioCenter->execute([$tenantId, $barrioId]);
        $center = $stmtBarrioCenter->fetch();

        if ($center && $center['lat'] !== null) {
            $baseLat = (float)$center['lat'];
            $baseLng = (float)$center['lng'];
        } else {
            $localidadLower = strtolower($localidad);
            if (str_contains($localidadLower, 'alberdi')) {
                $baseLat = -27.5861;
                $baseLng = -65.6200;
            } elseif (str_contains($localidadLower, 'concepción') || str_contains($localidadLower, 'concepcion')) {
                $baseLat = -27.3456;
                $baseLng = -65.5944;
            } elseif (str_contains($localidadLower, 'famaillá') || str_contains($localidadLower, 'famailla')) {
                $baseLat = -27.0528;
                $baseLng = -65.4022;
            } else {
                $baseLat = -26.8241;
                $baseLng = -65.2222;
            }
        }

        $latJitter = $baseLat + (mt_rand(-3000, 3000) / 1000000);
        $lngJitter = $baseLng + (mt_rand(-3000, 3000) / 1000000);

        return ['lat' => $latJitter, 'lng' => $lngJitter];
    }

    private function estimateBirthdateFromDni(string $dni): ?string {
        $dniNum = (int)$dni;
        if ($dniNum <= 0) return null;

        if ($dniNum < 8000000) {
            $year = 1950;
        } elseif ($dniNum < 10000000) {
            $year = 1950 + (($dniNum - 8000000) / 2000000) * 10;
        } elseif ($dniNum < 15000000) {
            $year = 1960 + (($dniNum - 10000000) / 5000000) * 10;
        } elseif ($dniNum < 20000000) {
            $year = 1970 + (($dniNum - 15000000) / 5000000) * 10;
        } elseif ($dniNum < 25000000) {
            $year = 1980 + (($dniNum - 20000000) / 5000000) * 10;
        } elseif ($dniNum < 30000000) {
            $year = 1990 + (($dniNum - 25000000) / 5000000) * 10;
        } elseif ($dniNum < 35000000) {
            $year = 2000 + (($dniNum - 30000000) / 5000000) * 7;
        } elseif ($dniNum < 40000000) {
            $year = 2007 + (($dniNum - 35000000) / 5000000) * 7;
        } elseif ($dniNum < 45000000) {
            $year = 2014 + (($dniNum - 40000000) / 5000000) * 7;
        } else {
            $year = 2021 + min(5, (($dniNum - 45000000) / 5000000) * 5);
        }

        $year = (int)round($year);
        return "{$year}-01-01";
    }

    private function sendJson(array $data, int $statusCode = 200): void {
        if (!headers_sent()) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code($statusCode);
        }
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }
}
