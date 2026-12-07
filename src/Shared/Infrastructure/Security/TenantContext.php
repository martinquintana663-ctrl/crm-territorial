<?php

namespace App\Shared\Infrastructure\Security;

class TenantContext {
    private static ?int $tenantId = null;
    private static ?array $user = null;

    public static function setTenantId(?int $tenantId): void {
        self::$tenantId = $tenantId;
    }

    public static function getTenantId(): ?int {
        return self::$tenantId;
    }

    public static function setCurrentUser(?array $user): void {
        self::$user = $user;
        if ($user !== null && isset($user['organizacion_id'])) {
            self::$tenantId = (int)$user['organizacion_id'];
        } else {
            self::$tenantId = null;
        }
    }

    public static function getCurrentUser(): ?array {
        return self::$user;
    }

    public static function getCurrentUserId(): ?int {
        return self::$user['id'] ?? null;
    }

    public static function getCurrentUserRol(): ?string {
        return self::$user['rol_nombre'] ?? null;
    }

    public static function isSuperAdmin(): bool {
        if (self::$user === null) {
            return false;
        }
        if (isset(self::$user['rol_id'])) {
            return (int) self::$user['rol_id'] === 1;
        }
        return self::getCurrentUserRol() === 'SuperAdmin';
    }

    public static function isAdmin(): bool {
        return self::getCurrentUserRol() === 'Administrador';
    }

    public static function isCoordinador(): bool {
        return self::getCurrentUserRol() === 'Coordinador';
    }

    public static function isOperador(): bool {
        return self::getCurrentUserRol() === 'Operador';
    }
}
