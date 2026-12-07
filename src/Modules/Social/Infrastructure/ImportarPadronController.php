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
     * Start a tracked padrón import batch (called once before sending chunks).
     */
    public function iniciarImportacion(): void {
        $user = $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        $localidad = trim($_POST['localidad'] ?? '');
        if (empty($localidad)) {
            $this->sendJson(['success' => false, 'error' => 'Debe seleccionar o ingresar una localidad de referencia.'], 400);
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
            $stmt = $db->prepare("
                INSERT INTO padrones_importaciones (
                    organizacion_id, usuario_id, nombre_archivo, localidad,
                    alcance, sobreescribir_domicilios, total_filas, estado
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'en_proceso')
            ");
            $stmt->execute([
                $tenantId,
                $user['id'] ?? null,
                $nombreArchivo,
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
                    'alcance' => $alcance,
                    'sobreescribir_domicilios' => $sobreescribirDomicilios === 1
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
        $tenantId = TenantContext::getTenantId();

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

        if ($importacionId !== null) {
            $stmtBatch = $db->prepare("
                SELECT id, localidad, sobreescribir_domicilios, estado
                FROM padrones_importaciones
                WHERE id = ? AND organizacion_id = ?
                LIMIT 1
            ");
            $stmtBatch->execute([$importacionId, $tenantId]);
            $batch = $stmtBatch->fetch();
            if (!$batch) {
                $this->sendJson(['success' => false, 'error' => 'Lote de importación no encontrado o sin acceso.'], 404);
                return;
            }
            $sobreescribirDomicilios = (int)$batch['sobreescribir_domicilios'] === 1;
            if (empty($selectedLocalidad)) {
                $selectedLocalidad = $batch['localidad'];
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
        $rawHeaders = fgetcsv($handle, $guard->getMaxLineBytes(), $separator);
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

        // Prepared statements for performance
        $stmtFindPersona = $db->prepare("
            SELECT id, dni
            FROM personas
            WHERE organizacion_id = ? AND (dni_normalizado = ? OR dni = ?)
            LIMIT 1
        ");
        $stmtFindDomicilio = $db->prepare("
            SELECT id, calle, numero, barrio_id, localidad, latitud, longitud, origen, editado_manual
            FROM domicilios
            WHERE persona_id = ?
            LIMIT 1
        ");
        $stmtFindBarrio = $db->prepare("SELECT id FROM barrios WHERE nombre = ? AND localidad = ? AND (organizacion_id IS NULL OR organizacion_id = ?) LIMIT 1");
        $stmtInsertBarrio = $db->prepare("INSERT INTO barrios (organizacion_id, nombre, localidad) VALUES (?, ?, ?)");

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

        while (($row = fgetcsv($handle, $guard->getMaxLineBytes(), $separator)) !== false) {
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
                    $calle = $addressText;
                    if (preg_match('/(?:Barrio|B°|Ba\.|Bco)\s+([^,]+)/i', $addressText, $matches)) {
                        $barrioNombre = trim($matches[0]);
                    }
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
                    $stmtFindBarrio->execute([$barrioNombre, $localidad, $tenantId]);
                    $barrioId = $stmtFindBarrio->fetchColumn();

                    if (!$barrioId) {
                        $stmtInsertBarrio->execute([$tenantId, $barrioNombre, $localidad]);
                        $barrioId = (int)$db->lastInsertId();
                    }
                }

                if (!empty($escuela)) {
                    $this->resolveSchoolCoordinates($db, $tenantId, $escuela, $escuelaDireccion, $localidad, $skipGeocoding, $geocodeBudget);
                }

                $stmtFindPersona->execute([$tenantId, $dni, $dni]);
                $existingPersona = $stmtFindPersona->fetch();

                if ($existingPersona) {
                    $personaId = (int)$existingPersona['id'];

                    $stmtFindDomicilio->execute([$personaId]);
                    $existingDom = $stmtFindDomicilio->fetch() ?: null;

                    $stmtUpdatePersona->execute([
                        $dni,
                        $nombre,
                        $apellido,
                        $escuela ?: null,
                        $mesa ?: null,
                        $circuito ?: null,
                        $importacionId,
                        $personaId,
                        $tenantId
                    ]);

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
     * Finalize a tracked padrón import batch: detect bajas (if full localidad sync)
     * and refresh active voting schools for the locality.
     */
    public function finalizarImportacion(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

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
                WHERE id = ? AND organizacion_id = ?
                LIMIT 1
            ");
            $stmt->execute([$importacionId, $tenantId]);
            $batch = $stmt->fetch();

            if (!$batch) {
                $this->sendJson(['success' => false, 'error' => 'Importación no encontrada.'], 404);
                return;
            }

            $db->beginTransaction();

            $bajasCount = 0;
            if ($estadoFinal === 'completado' && $batch['alcance'] === 'localidad') {
                $localidad = $batch['localidad'];

                // Mark people from previous padrón batches of this locality who didn't appear in this batch
                $stmtBajas = $db->prepare("
                    UPDATE personas p
                    SET p.estado_padron = 'baja_padron'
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
                $stmtBajas->execute([$tenantId, $importacionId, $localidad, $localidad]);
                $bajasCount = $stmtBajas->rowCount();

                // Update active status of voting schools in this locality
                $stmtSchools = $db->prepare("
                    UPDATE escuelas_votacion e
                    SET e.activa = CASE
                        WHEN EXISTS (
                            SELECT 1 FROM personas p
                            WHERE p.organizacion_id = e.organizacion_id
                              AND p.estado_padron IN ('activo', 'manual')
                              AND p.escuela_votacion = e.nombre
                        ) THEN 1
                        ELSE 0
                    END
                    WHERE e.organizacion_id = ?
                      AND LOWER(TRIM(e.localidad)) = LOWER(TRIM(?))
                ");
                $stmtSchools->execute([$tenantId, $localidad]);
            }

            $stmtClose = $db->prepare("
                UPDATE padrones_importaciones
                SET bajas = ?, estado = ?, finished_at = NOW()
                WHERE id = ? AND organizacion_id = ?
            ");
            $stmtClose->execute([$bajasCount, $estadoFinal, $importacionId, $tenantId]);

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
     * List recent padrón imports for the active organization.
     */
    public function listarHistorial(): void {
        $this->enforceAuth();
        $tenantId = TenantContext::getTenantId();

        try {
            $db = PDOConnection::getConnection();
            $stmt = $db->prepare("
                SELECT pi.*, CONCAT(u.nombre, ' ', u.apellido) AS usuario_nombre
                FROM padrones_importaciones pi
                LEFT JOIN usuarios u ON pi.usuario_id = u.id AND u.organizacion_id = pi.organizacion_id
                WHERE pi.organizacion_id = ?
                ORDER BY pi.id DESC
                LIMIT 20
            ");
            $stmt->execute([$tenantId]);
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
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }
}
