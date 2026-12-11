<?php

declare(strict_types=1);

namespace App\Shared\Infrastructure\Security;

/**
 * Central catalog and validator for tenant-configurable view modules.
 */
class ModuleCatalog
{
    /**
     * All view modules that SuperAdmin can toggle per organization.
     *
     * @var list<string>
     */
    public const ALL_MODULES = [
        'dashboard',
        'territorio',
        'personas',
        'punteros',
        'gestiones',
        'configuracion',
        'agenda',
        'encuestas',
        'campanas',
    ];

    /**
     * Parse raw DB value into a sanitized list of enabled module keys.
     * NULL/empty defaults to all modules for backward compatibility with existing orgs.
     * Invalid JSON fails closed to an empty array.
     *
     * @return list<string>
     */
    public static function parseModules(?string $raw): array
    {
        if ($raw === null || trim($raw) === '') {
            return self::ALL_MODULES;
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            return [];
        }

        $valid = [];
        foreach ($decoded as $item) {
            if (is_string($item) && in_array($item, self::ALL_MODULES, true) && !in_array($item, $valid, true)) {
                $valid[] = $item;
            }
        }
        return $valid;
    }

    /**
     * Validate an untrusted input array of module keys against the strict allowlist.
     * Returns null if input is not an array or contains any unknown key.
     *
     * @return list<string>|null
     */
    public static function validateModules(mixed $input): ?array
    {
        if (!is_array($input)) {
            return null;
        }

        $validated = [];
        foreach ($input as $item) {
            if (!is_string($item) || !in_array($item, self::ALL_MODULES, true)) {
                return null;
            }
            if (!in_array($item, $validated, true)) {
                $validated[] = $item;
            }
        }
        return $validated;
    }

    /**
     * Fetch live enabled modules for an organization from PDO (fails closed to []).
     *
     * @return list<string>
     */
    public static function fetchLiveModules(\PDO $db, int $organizacionId): array
    {
        if ($organizacionId <= 0) {
            return [];
        }
        $stmt = $db->prepare('SELECT modulos_habilitados FROM organizaciones WHERE id = ? LIMIT 1');
        $stmt->execute([$organizacionId]);
        $val = $stmt->fetchColumn();
        if ($val === false) {
            return [];
        }
        return self::parseModules($val === null ? null : (string) $val);
    }
}
