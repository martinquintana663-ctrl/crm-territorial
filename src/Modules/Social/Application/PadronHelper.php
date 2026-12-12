<?php

namespace App\Modules\Social\Application;

/**
 * Pure domain helpers for smart electoral roll (padrón) synchronization.
 */
class PadronHelper {

    /**
     * Normalize a DNI string by removing non-digit characters and leading zeros.
     * Preserves '0' if the input consists solely of zeros; returns '' if no digits exist.
     */
    public static function normalizeDni(?string $rawDni): string {
        if ($rawDni === null) {
            return '';
        }

        $digits = preg_replace('/\D/', '', trim($rawDni));
        if ($digits === '' || $digits === null) {
            return '';
        }

        $trimmed = ltrim($digits, '0');
        return $trimmed === '' ? '0' : $trimmed;
    }

    /**
     * Determine whether an existing domicile should be protected from padrón overwrite.
     */
    public static function shouldPreserveDomicilio(?array $existingDomicilio, bool $sobreescribirDomicilios): bool {
        if ($existingDomicilio === null || $sobreescribirDomicilios) {
            return false;
        }

        if ((int)($existingDomicilio['editado_manual'] ?? 0) === 1) {
            return true;
        }

        return ($existingDomicilio['origen'] ?? 'sistema') === 'sistema';
    }

    /**
     * Check whether address attributes actually changed compared to an existing domicile row.
     */
    public static function hasDomicilioAddressChanged(
        array $existingDomicilio,
        string $calle,
        ?string $numero,
        int $barrioId,
        string $localidad
    ): bool {
        $norm = static fn(?string $v): string => mb_strtolower(trim((string)$v), 'UTF-8');

        return $norm($existingDomicilio['calle'] ?? '') !== $norm($calle)
            || $norm($existingDomicilio['numero'] ?? '') !== $norm($numero)
            || (int)($existingDomicilio['barrio_id'] ?? 0) !== $barrioId
            || $norm($existingDomicilio['localidad'] ?? '') !== $norm($localidad);
    }

    /**
     * Check whether manual edit inputs differ from the current domicile stored in DB.
     */
    public static function hasManualDomicilioChanged(
        ?array $existingDomicilio,
        bool $hasDomicilioInput,
        string $calle,
        ?string $numero,
        int $barrioId,
        string $localidad,
        ?float $latitud,
        ?float $longitud
    ): bool {
        if (!$hasDomicilioInput) {
            return $existingDomicilio !== null;
        }

        if ($existingDomicilio === null) {
            return true;
        }

        if (self::hasDomicilioAddressChanged($existingDomicilio, $calle, $numero, $barrioId, $localidad)) {
            return true;
        }

        $oldLat = $existingDomicilio['latitud'] !== null ? round((float)$existingDomicilio['latitud'], 6) : null;
        $oldLng = $existingDomicilio['longitud'] !== null ? round((float)$existingDomicilio['longitud'], 6) : null;
        $newLat = $latitud !== null ? round($latitud, 6) : null;
        $newLng = $longitud !== null ? round($longitud, 6) : null;

        return $oldLat !== $newLat || $oldLng !== $newLng;
    }

    /**
     * Normalize an optional electoral string field (circuito, escuela, mesa).
     */
    public static function normalizeElectoralValue(?string $value): ?string {
        if ($value === null) {
            return null;
        }
        $trimmed = trim($value);
        return $trimmed === '' ? null : $trimmed;
    }

    /**
     * Determine whether electoral assignment (circuito, escuela, mesa) changed for an existing person.
     */
    public static function hasElectoralDataChanged(
        array $existingPersona,
        ?string $circuito,
        ?string $escuela,
        ?string $mesa
    ): bool {
        return self::normalizeElectoralValue($existingPersona['circuito_votacion'] ?? null) !== self::normalizeElectoralValue($circuito)
            || self::normalizeElectoralValue($existingPersona['escuela_votacion'] ?? null) !== self::normalizeElectoralValue($escuela)
            || self::normalizeElectoralValue($existingPersona['mesa_votacion'] ?? null) !== self::normalizeElectoralValue($mesa);
    }

    /**
     * Validate and normalize an optional election date (YYYY-MM-DD).
     * Returns null when empty; throws \InvalidArgumentException on malformed dates.
     */
    public static function validateFechaEleccion(?string $fecha): ?string {
        if ($fecha === null) {
            return null;
        }
        $trimmed = trim($fecha);
        if ($trimmed === '') {
            return null;
        }
        $dt = \DateTimeImmutable::createFromFormat('!Y-m-d', $trimmed);
        if (!$dt || $dt->format('Y-m-d') !== $trimmed) {
            throw new \InvalidArgumentException('La fecha de elección debe tener formato YYYY-MM-DD.');
        }
        return $trimmed;
    }

    /**
     * Parse combined padrón address text into calle, numero, and barrio.
     * Supports "Barrio ...", "B° ...", "Bº ...", "B ...", street + number ("CHACO 1367"), and intersections.
     *
     * @return array{calle: string, numero: ?string, barrio: string}
     */
    public static function parseAddressFromCombined(string $addressText): array {
        $normalized = trim(str_replace(['ø', 'º'], '°', $addressText));
        $normalized = preg_replace('/\s*(?:ENTRE\s+CALLE:|Hoja\s+Nro:).*$/iu', '', $normalized) ?? $normalized;
        $normalized = preg_replace('/B°(?=[A-ZÁÉÍÓÚÑ0-9])/iu', 'B° ', $normalized) ?? $normalized;
        $normalized = preg_replace('/\s+/', ' ', $normalized) ?? $normalized;
        $normalized = trim($normalized);

        if ($normalized === '') {
            return ['calle' => '', 'numero' => null, 'barrio' => ''];
        }

        $barrio = '';
        $calle = $normalized;
        $numero = null;

        // Match explicit Barrio/B°/Ba./Bco anywhere (first occurrence), OR bare "B " ONLY at the start of the address
        // so "MZ B CASA 11" / "MZ B LOTE 27" / "J B ALBERDI" NEVER match "B" as a barrio!
        $matched = false;
        $beforeBarrio = '';
        $afterBarrio = '';
        if (preg_match('/^(.*?)\b(Barrio|B°|Ba\.|Bco)\s+([^,]+)$/iu', $normalized, $matches)) {
            $matched = true;
            $beforeBarrio = trim($matches[1], " \t\n\r\0\x0B,-");
            $afterBarrio = trim($matches[3]);
        } elseif (preg_match('/^B\s+([^,]+)$/iu', $normalized, $matches)) {
            $matched = true;
            $afterBarrio = trim($matches[1]);
        }

        if ($matched) {
            // Split barrio name from hyphenated streets, slash-separated MZ/Lote, or block/lot/route/continuation markers
            $splitPattern = '/(?:'
                . '\s*-\s*'
                . '|\s*\/(?=(?:MZ|MZA|MANZANA|LOTE|LT|BCK|BK|C|L|RUTA|EX\s+LOTEO)\b)'
                . '|\s+(?=(?:MZ|MZA|MAZ|BMZ|MZG|MANZANA|LOTE|LTE|LT|MONOBLOCK|MB|BCK|BK|MK|DX|DTO|DPTO|PJE|PASAJE|S\/N|S\/N°|S\/RUTA|SN°?|S\s+N|SIN\s+CALLE|RUTA|R\s+\d+|KM|SOBRE|CONT\s+DE|CONTINUACION|PROL|ASENTAMIENTO|PARCELA)\b'
                . '|(?:CASA|CAS|C|L|M|MA)\s+(?:\d+|[A-Z]\b)'
                . '|L\d+\b'
                . '|\d+°?\s*(?:CUA|CUADRA)\b'
                . '|S\/(?:\s|$))'
                . ')/iu';
            $parts = preg_split($splitPattern, $afterBarrio, 2);
            $barrioRaw = trim($parts[0] ?? '', " \t\n\r\0\x0B-./");
            $remainder = trim($parts[1] ?? '', " \t\n\r\0\x0B-");

            // Strip trailing house/street number from barrio (e.g. "CENTRAL 138", "29 DE AGOSTO 4")
            if (preg_match('/^(.+?)\s+(\d{1,5})$/u', $barrioRaw, $trailingNum)
                && !preg_match('/^(?:LOTE|LT|L|CASA|CAS|MZ|MZA|MANZANA|BCK|BK)$/iu', trim($trailingNum[1]))
            ) {
                $barrioRaw = trim($trailingNum[1]);
                $numero = $trailingNum[2];
                $remainder = trim($numero . ($remainder !== '' ? ' ' . $remainder : ''));
            }

            // Reject non-barrio residential unit labels (CASA 11, LOTE 27, LT 19, L 25, MZ B, AMPL alone, etc.)
            if ($barrioRaw !== '' && !self::isNonBarrioFragment($barrioRaw)) {
                $barrio = self::normalizeBarrioName($barrioRaw);
                if ($beforeBarrio !== '' && $remainder !== '') {
                    $calle = $beforeBarrio . ' - ' . $remainder;
                } elseif ($remainder !== '') {
                    $calle = $remainder;
                } elseif ($beforeBarrio !== '') {
                    $calle = $beforeBarrio;
                } else {
                    $calle = $barrio;
                }
            }
        }

        if ($barrio === '' && preg_match('/^(.+?)\s+(\d{1,6}[A-Z]?)$/iu', $normalized, $numMatch)) {
            $calle = trim($numMatch[1]);
            $numero = trim($numMatch[2]);
        }

        return [
            'calle' => $calle,
            'numero' => $numero,
            'barrio' => $barrio,
        ];
    }

    /**
     * Detect fragments that describe an address unit (CASA, LOTE, MZ, etc.) rather than an actual barrio name.
     */
    public static function isNonBarrioFragment(string $rawName): bool {
        $upper = mb_strtoupper(trim($rawName), 'UTF-8');
        if ($upper === '' || mb_strlen($upper, 'UTF-8') < 2) {
            return true;
        }
        return (bool)preg_match(
            '/^(?:CASA|CAS|LOTE|LTE|LT|MZ|MZA|MAZ|BMZ|MANZANA|BCK|BK|BLOQUE|DTO|DPTO|PISO|PJE|PASAJE|S\/N|SN|SIN\s+CALLE|DE|D)(?:\s|$|\d)|^(?:L|M)\s+(?:\d+|[A-Z](?:\s|$))|^(?:AMPL|AMP|AMPLIAC|AMPLIACION)$/u',
            $upper
        );
    }

    /**
     * Canonicalize a barrio name to collapse common padrón abbreviations and formatting noise.
     */
    public static function normalizeBarrioName(string $rawName): string {
        $name = mb_strtoupper(trim($rawName), 'UTF-8');
        $name = str_replace(['ø', 'º'], '°', $name);
        $name = preg_replace('/(?<=\d)O\b/u', '0', $name) ?? $name; // "9O VIV" -> "90 VIV"
        $name = preg_replace('/\s+/', ' ', $name) ?? $name;

        // Strip trailing punctuation/slashes and stray "SN" / "S/"
        $name = preg_replace('/\s+(?:SN°?|S\/N°?|S\/)$/u', '', $name) ?? $name;
        $name = trim($name, " \t\n\r\0\x0B.,/-");

        // Canonicalize acronyms & universal Spanish abbreviations
        $name = preg_replace('/\bC\.?\s*G\.?\s*T\.?\b/u', 'CGT', $name) ?? $name;
        $name = preg_replace('/\b(?:AMP|AMPL|AMPLIAC|AMPLIACION|AM)\.?\s*[\/\s]\s*/u', 'AMPL ', $name) ?? $name;
        $name = preg_replace('/^(.+?)\s+AMPL$/u', 'AMPL $1', $name) ?? $name;
        $name = preg_replace('/\b(\d+)\s*(?:VVDAS|VDAS|VVAS|VIV|VIVI|VIVIEN|VIVIEND|VIVIENDAS?)\.?\b/u', '$1 VIV', $name) ?? $name;

        // Dates & ordinals
        $name = preg_replace('/\b(?:1(?:°|RO\.?|ERO\.?)|PRIMERO)\s*(?:DE\s*)?MAYO\b/u', '1 DE MAYO', $name) ?? $name;
        $name = preg_replace('/\b1\s+D\s+NOVIEMBRE\b/u', '1 DE NOVIEMBRE', $name) ?? $name;
        $name = preg_replace('/\b9\s*(?:D\s*|DE\s*)?JULIO\b/u', '9 DE JULIO', $name) ?? $name;
        $name = preg_replace('/\b12\s*(?:D\/|D\s+|DE\s*)?OCT(?:UBRE|UB|U)?\.?\b/u', '12 DE OCTUBRE', $name) ?? $name;
        $name = preg_replace('/\b29\s*(?:\/|D\/|D\s+|DE\s*)?AGOSTO\b/u', '29 DE AGOSTO', $name) ?? $name;
        $name = preg_replace('/^F\s+29 DE AGOSTO\b/u', '29 DE AGOSTO', $name) ?? $name;

        // Religious / civic titles & common abbreviations
        $name = preg_replace('/\b(?:NSTRA\.?\s*SRA\.?|N\.?\s*SRA\.?|VIRGEN|VIRG|VGN|V°|V)\.?\s*(?:DEL|DE|D\/|DL)\s*/u', 'VIRGEN DEL ', $name) ?? $name;
        $name = preg_replace('/\bVIRGEN\s+DEL\s+(GUADALUPE|LA\s+MERCED)\b/u', 'VIRGEN DE $1', $name) ?? $name;
        $name = preg_replace('/\bVA\.?\s+SANTA\s+ROSA\b/u', 'SANTA ROSA', $name) ?? $name;
        $name = preg_replace('/\bSTA\.?\s+/u', 'SANTA ', $name) ?? $name;
        $name = preg_replace('/\bS\.?\s*R\.?\s+DE\s+LIMA\b/u', 'SANTA ROSA DE LIMA', $name) ?? $name;
        $name = preg_replace('/\bSANTA\s+R(?:\s+DE\s+LIMA|\s*$)/u', 'SANTA ROSA', $name) ?? $name;
        $name = preg_replace('/\bSANTA\s+ROSS?A\s+(?:DE|D)\s+LIMA\b/u', 'SANTA ROSA', $name) ?? $name;
        $name = preg_replace('/\bSANTA\s+ROSSA\b/u', 'SANTA ROSA', $name) ?? $name;
        $name = preg_replace('/\bS\.?\s+ROSA\b/u', 'SANTA ROSA', $name) ?? $name;
        $name = preg_replace('/\bS\.?\s*L\.?\s+GONZAGA\b/u', 'SAN LUIS GONZAGA', $name) ?? $name;
        $name = preg_replace('/\bSAN\s+L\.?\s+GONZAGA\b/u', 'SAN LUIS GONZAGA', $name) ?? $name;
        $name = preg_replace('/\bS\.?\s+(MARTIN|JOSE|CAYETANO|MIGUEL|LUIS|BERNARDO|NICOLAS|ROQUE|ISIDRO|PANTALEON|VALENTIN)\b/u', 'SAN $1', $name) ?? $name;
        $name = preg_replace('/\bC\.?\s+REY\b/u', 'CRISTO REY', $name) ?? $name;
        $name = preg_replace('/\bGRAL\.?\s+/u', 'GENERAL ', $name) ?? $name;
        $name = preg_replace('/\b(?:GENERAL\s+(?:MANUEL|M\.?)\s+|MANUEL\s+|M\.?\s+)BELG(?:RANO)?\.?\b/u', 'BELGRANO', $name) ?? $name;
        $name = preg_replace('/\bGENERAL\s+BELGRANO\b/u', 'BELGRANO', $name) ?? $name;
        $name = preg_replace('/\bM\.?\s+FIERRO\b/u', 'MARTIN FIERRO', $name) ?? $name;
        $name = preg_replace('/\bR\.?\s+(?:CACERES|CASERES)\b/u', 'RAMONA CACERES', $name) ?? $name;
        $name = preg_replace('/\bH\.?\s+DE\s+MALVINAS?\b/u', 'HEROES DE MALVINAS', $name) ?? $name;
        $name = preg_replace('/\bI\.?\s+MALVINAS\b/u', 'ISLAS MALVINAS', $name) ?? $name;
        $name = preg_replace('/\bV\.?\s+NUEVA\b/u', 'VILLA NUEVA', $name) ?? $name;
        $name = preg_replace('/\bVILLANUEVA\b/u', 'VILLA NUEVA', $name) ?? $name;
        $name = preg_replace('/\bL\.?\s+MORA\b/u', 'LOLA MORA', $name) ?? $name;
        $name = preg_replace('/\bF\.?\s+QUIROGA\b/u', 'FACUNDO QUIROGA', $name) ?? $name;
        $name = preg_replace('/\b(?:ALEJ\.?|A\.?)\s+HEREDIA\b/u', 'ALEJANDRO HEREDIA', $name) ?? $name;
        $name = preg_replace('/\bJ\.?\s*B\.?\s+ALBERDI\b/u', 'ALBERDI', $name) ?? $name;
        $name = preg_replace('/\bR\.?\s+PARANA\b/u', 'RIO PARANA', $name) ?? $name;
        $name = preg_replace('/\b(?:L\.?|LOTEO|B\.?|BEATRIZ)\s+PAUL[A-Z]+\b/u', 'LOTEO PAULUCCI', $name) ?? $name;
        $name = preg_replace('/^PAUL[A-Z]+$/u', 'LOTEO PAULUCCI', $name) ?? $name;
        $name = preg_replace('/^PALAUCHI$/u', 'LOTEO PAULUCCI', $name) ?? $name;
        $name = preg_replace('/\bL\.?\s+EL\s+TABIQUE\b/u', 'EL TABIQUE', $name) ?? $name;
        $name = preg_replace('/\bJ\.?\s*M\.?\s+DE\s+ROSAS\b/u', 'JUAN M DE ROSAS', $name) ?? $name;
        $name = preg_replace('/^SUD\b/u', 'SUR', $name) ?? $name;
        $name = preg_replace('/\s+/', ' ', trim($name, " \t\n\r\0\x0B.,/-")) ?? trim($name);

        if ($name === 'CENTRO' || $name === 'EL CENTRO') {
            return 'Centro';
        }

        return 'B° ' . $name;
    }

    /**
     * Build a normalized comparison key ignoring prefix, leading articles/types, accents, and Spanish plurals.
     */
    public static function barrioCanonicalKey(string $barrioName): string {
        $s = mb_strtoupper(trim($barrioName), 'UTF-8');
        $s = preg_replace('/^(?:B°|BARRIO)\s+/u', '', $s) ?? $s;
        $s = preg_replace('/^(?:(?:LOTEO|FINCA)\s+)?(?:(?:SUC|EL|LA|LOS|LAS)\s+)?/u', '', $s) ?? $s;
        $s = strtr($s, ['Á' => 'A', 'É' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ú' => 'U', 'Ñ' => 'N', 'Ü' => 'U']);
        $s = preg_replace('/[^A-Z0-9 ]/u', '', $s) ?? $s;
        $s = preg_replace('/\s+/', ' ', trim($s)) ?? trim($s);

        // Singularize Spanish plurals on words >= 5 chars (COLEGIALES -> COLEGIAL, PUJOLES -> PUJOL, LAPACHOS -> LAPACHO)
        $words = array_map(static function (string $w): string {
            if (strlen($w) >= 6 && preg_match('/[LRND]ES$/', $w)) {
                return substr($w, 0, -2);
            }
            if (strlen($w) >= 5 && str_ends_with($w, 'S') && !str_ends_with($w, 'SS') && !str_ends_with($w, 'IS')) {
                return substr($w, 0, -1);
            }
            return $w;
        }, $s === '' ? [] : explode(' ', $s));
        return implode(' ', $words);
    }

    /**
     * Optimal String Alignment (Damerau-Levenshtein) distance treating adjacent transpositions as distance 1.
     */
    private static function editDistance(string $a, string $b): int {
        $lenA = strlen($a);
        $lenB = strlen($b);
        if ($a === $b) return 0;
        if ($lenA === 0) return $lenB;
        if ($lenB === 0) return $lenA;

        $d = [];
        for ($i = 0; $i <= $lenA; $i++) $d[$i][0] = $i;
        for ($j = 0; $j <= $lenB; $j++) $d[0][$j] = $j;

        for ($i = 1; $i <= $lenA; $i++) {
            for ($j = 1; $j <= $lenB; $j++) {
                $cost = ($a[$i - 1] === $b[$j - 1]) ? 0 : 1;
                $d[$i][$j] = min(
                    $d[$i - 1][$j] + 1,
                    $d[$i][$j - 1] + 1,
                    $d[$i - 1][$j - 1] + $cost
                );
                if ($i > 1 && $j > 1 && $a[$i - 1] === $b[$j - 2] && $a[$i - 2] === $b[$j - 1]) {
                    $d[$i][$j] = min($d[$i][$j], $d[$i - 2][$j - 2] + 1);
                }
            }
        }
        return $d[$lenA][$lenB];
    }

    /**
     * Find an existing barrio that matches a candidate by exact name, canonical key, safe typo distance,
     * or prefix (when the candidate has a street glued onto a known barrio name without a hyphen).
     *
     * @param array<int, array{id: int, nombre: string}> $existingBarrios
     * @return array{id: int, nombre: string, extracted_street: ?string}|null
     */
    public static function findMatchingBarrio(string $candidate, array $existingBarrios): ?array {
        $candUpper = mb_strtoupper(trim($candidate), 'UTF-8');
        $candKey = self::barrioCanonicalKey($candidate);
        $candCompact = str_replace(' ', '', $candKey);
        preg_match_all('/\d+/', $candKey, $candDigitsM);
        $candDigits = implode('-', $candDigitsM[0]);
        $candRoman = preg_match('/\b(I|II|III|IV)\b$/', $candKey, $rm) ? $rm[1] : '';

        // 1. Exact or canonical-key match (also map pure number "111" <-> "111 VIV")
        foreach ($existingBarrios as $b) {
            if (mb_strtoupper(trim($b['nombre']), 'UTF-8') === $candUpper) {
                return ['id' => (int)$b['id'], 'nombre' => $b['nombre'], 'extracted_street' => null];
            }
            $bKey = self::barrioCanonicalKey($b['nombre']);
            if ($candKey !== '' && ($bKey === $candKey || ($bKey === $candKey . ' VIV' && ctype_digit($candKey)))) {
                return ['id' => (int)$b['id'], 'nombre' => $b['nombre'], 'extracted_street' => null];
            }
        }

        // 2. Safe fuzzy typo match (digits & Roman numerals must match identically)
        $bestFuzzy = null;
        $bestDist = PHP_INT_MAX;
        $candLen = strlen($candCompact);
        $maxDist = $candLen >= 11 ? 2 : ($candLen >= 4 ? 1 : 0);

        if ($maxDist > 0) {
            foreach ($existingBarrios as $b) {
                $bKey = self::barrioCanonicalKey($b['nombre']);
                $bCompact = str_replace(' ', '', $bKey);
                if (strlen($bCompact) < 4 || abs(strlen($bCompact) - $candLen) > $maxDist) {
                    continue;
                }
                preg_match_all('/\d+/', $bKey, $bDigitsM);
                if (implode('-', $bDigitsM[0]) !== $candDigits) {
                    continue;
                }
                $bRoman = preg_match('/\b(I|II|III|IV)\b$/', $bKey, $brm) ? $brm[1] : '';
                if ($bRoman !== $candRoman) {
                    continue;
                }
                // Guard against merging distinct 4-5 letter words unless phonetically close (e.g. MOLE/MOLLE/MOYE, ATE/ATEP)
                $dist = self::editDistance($candCompact, $bCompact);
                if ($candLen <= 5 && $dist === 1 && $candCompact[0] !== $bCompact[0]) {
                    continue;
                }
                if ($dist > 0 && $dist <= $maxDist && $dist < $bestDist) {
                    $bestDist = $dist;
                    $bestFuzzy = ['id' => (int)$b['id'], 'nombre' => $b['nombre'], 'extracted_street' => null];
                }
            }
        }
        if ($bestFuzzy !== null) {
            return $bestFuzzy;
        }

        // 3. Prefix match: candidate starts with an existing canonical barrio + extra street text
        // Prefer the LONGEST matching existing barrio prefix so "B° AMPL CGT" wins over "B° CGT".
        $bestPrefix = null;
        $bestPrefixLen = 0;
        $protectedModifiers = '/^(?:NORTE|SUR|SUD|ESTE|OESTE|BAJO|ALTO|CENTRAL|AMPL|AMPLIACION|I|II|III|IV|2|3|GONZAGA|DE\s+LIMA|DEL\s+BAJO|DEL\s+VALLE|DEL\s+CARMEN|DE\s+GUADALUPE|DE\s+LA\s+MERCED|DE\s+MAYO|DE\s+JULIO|DE\s+AGOSTO|DE\s+OCTUBRE|DE\s+NOVIEMBRE|VIV)$/u';

        foreach ($existingBarrios as $b) {
            $bKey = self::barrioCanonicalKey($b['nombre']);
            if (strlen($bKey) < 3) {
                continue;
            }
            if (str_starts_with($candKey, $bKey . ' ')) {
                $rest = trim(substr($candKey, strlen($bKey) + 1));
                if ($rest === '' || preg_match($protectedModifiers, $rest)) {
                    continue;
                }
                if (strlen($bKey) > $bestPrefixLen) {
                    $bestPrefixLen = strlen($bKey);
                    $tail = trim(preg_replace('/^' . preg_quote(trim($b['nombre']), '/') . '\s+/iu', '', $candidate) ?? $rest);
                    $bestPrefix = [
                        'id' => (int)$b['id'],
                        'nombre' => $b['nombre'],
                        'extracted_street' => $tail !== '' ? $tail : $rest,
                    ];
                }
            }
        }

        return $bestPrefix;
    }
}
