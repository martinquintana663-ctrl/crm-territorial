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
}
