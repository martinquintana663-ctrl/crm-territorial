<?php

namespace Tests\Unit;

use App\Shared\Infrastructure\Security\TenantContext;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for TenantContext.
 *
 * TenantContext is the core multi-tenant security gate: it isolates
 * every data-access operation behind an organizacion_id. If it breaks,
 * data leaks across tenants. These tests verify the invariants.
 */
class TenantContextTest extends TestCase
{
    protected function setUp(): void
    {
        // Reset static state between tests to avoid cross-test contamination
        TenantContext::setCurrentUser(null);
    }

    // -------------------------------------------------------------------------
    // Tenant isolation
    // -------------------------------------------------------------------------

    public function test_tenant_id_is_null_when_no_user_set(): void
    {
        $this->assertNull(TenantContext::getTenantId());
    }

    public function test_set_current_user_extracts_tenant_id(): void
    {
        TenantContext::setCurrentUser([
            'id'             => 1,
            'organizacion_id' => 42,
            'rol_nombre'     => 'Administrador',
        ]);

        $this->assertSame(42, TenantContext::getTenantId());
    }

    public function test_clearing_user_resets_tenant_id(): void
    {
        TenantContext::setCurrentUser(['id' => 1, 'organizacion_id' => 7, 'rol_nombre' => 'Operador']);
        TenantContext::setCurrentUser(null);

        $this->assertNull(TenantContext::getTenantId());
        $this->assertNull(TenantContext::getCurrentUser());
    }

    public function test_set_tenant_id_directly(): void
    {
        TenantContext::setTenantId(99);
        $this->assertSame(99, TenantContext::getTenantId());
    }

    // -------------------------------------------------------------------------
    // Role detection
    // -------------------------------------------------------------------------

    public function test_is_super_admin_returns_true_for_correct_role(): void
    {
        TenantContext::setCurrentUser(['id' => 1, 'organizacion_id' => 1, 'rol_nombre' => 'SuperAdmin']);
        $this->assertTrue(TenantContext::isSuperAdmin());
    }

    public function test_is_super_admin_returns_false_for_other_roles(): void
    {
        foreach (['Administrador', 'Coordinador', 'Operador'] as $rol) {
            TenantContext::setCurrentUser(['id' => 1, 'organizacion_id' => 1, 'rol_nombre' => $rol]);
            $this->assertFalse(TenantContext::isSuperAdmin(), "Expected false for rol: $rol");
        }
    }

    public function test_is_admin_returns_true_for_administrador(): void
    {
        TenantContext::setCurrentUser(['id' => 1, 'organizacion_id' => 1, 'rol_nombre' => 'Administrador']);
        $this->assertTrue(TenantContext::isAdmin());
    }

    public function test_is_coordinador_returns_true(): void
    {
        TenantContext::setCurrentUser(['id' => 1, 'organizacion_id' => 1, 'rol_nombre' => 'Coordinador']);
        $this->assertTrue(TenantContext::isCoordinador());
    }

    public function test_is_operador_returns_true(): void
    {
        TenantContext::setCurrentUser(['id' => 1, 'organizacion_id' => 1, 'rol_nombre' => 'Operador']);
        $this->assertTrue(TenantContext::isOperador());
    }

    // -------------------------------------------------------------------------
    // Edge cases
    // -------------------------------------------------------------------------

    public function test_get_current_user_id_returns_null_when_no_user(): void
    {
        $this->assertNull(TenantContext::getCurrentUserId());
    }

    public function test_get_current_user_id_returns_correct_value(): void
    {
        TenantContext::setCurrentUser(['id' => 77, 'organizacion_id' => 5, 'rol_nombre' => 'Operador']);
        $this->assertSame(77, TenantContext::getCurrentUserId());
    }

    public function test_user_without_organizacion_id_does_not_set_tenant(): void
    {
        // A partial user array (missing organizacion_id) must not set tenantId
        TenantContext::setCurrentUser(['id' => 1, 'rol_nombre' => 'Operador']);
        $this->assertNull(TenantContext::getTenantId());
    }
}
