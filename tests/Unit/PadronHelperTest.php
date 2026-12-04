<?php

namespace Tests\Unit;

use App\Modules\Social\Application\PadronHelper;
use PHPUnit\Framework\TestCase;

class PadronHelperTest extends TestCase
{
    public function test_normalize_dni_strips_formatting_and_leading_zeros(): void
    {
        $this->assertSame('30111222', PadronHelper::normalizeDni('30.111.222'));
        $this->assertSame('8123456', PadronHelper::normalizeDni('08.123.456'));
        $this->assertSame('8123456', PadronHelper::normalizeDni('008123456'));
        $this->assertSame('497666', PadronHelper::normalizeDni('DNI-497666'));
        $this->assertSame('0', PadronHelper::normalizeDni('0000'));
        $this->assertSame('', PadronHelper::normalizeDni('---'));
        $this->assertSame('', PadronHelper::normalizeDni(null));
    }

    public function test_should_preserve_domicilio_respects_manual_edits_unless_overridden(): void
    {
        $manualDom = ['origen' => 'sistema', 'editado_manual' => 1];
        $padronDom = ['origen' => 'padron', 'editado_manual' => 0];

        $this->assertFalse(PadronHelper::shouldPreserveDomicilio(null, false));
        $this->assertTrue(PadronHelper::shouldPreserveDomicilio($manualDom, false));
        $this->assertFalse(PadronHelper::shouldPreserveDomicilio($manualDom, true));
        $this->assertFalse(PadronHelper::shouldPreserveDomicilio($padronDom, false));
    }

    public function test_has_domicilio_address_changed_is_case_and_whitespace_insensitive(): void
    {
        $existing = [
            'calle' => 'Av. Sarmiento',
            'numero' => '123',
            'barrio_id' => 5,
            'localidad' => 'Juan Bautista Alberdi, Tucumán',
        ];

        $this->assertFalse(PadronHelper::hasDomicilioAddressChanged(
            $existing,
            ' av. sarmiento ',
            '123',
            5,
            'juan bautista alberdi, tucumán'
        ));

        $this->assertTrue(PadronHelper::hasDomicilioAddressChanged(
            $existing,
            'Av. Belgrano',
            '123',
            5,
            'Juan Bautista Alberdi, Tucumán'
        ));

        $this->assertTrue(PadronHelper::hasDomicilioAddressChanged(
            $existing,
            'Av. Sarmiento',
            '125',
            5,
            'Juan Bautista Alberdi, Tucumán'
        ));
    }

    public function test_has_manual_domicilio_changed_detects_address_and_coord_edits(): void
    {
        $existing = [
            'calle' => 'Calle 1',
            'numero' => '10',
            'barrio_id' => 2,
            'localidad' => 'Tucumán',
            'latitud' => -27.586100,
            'longitud' => -65.620000,
        ];

        // Unchanged (e.g. operator only edited phone number)
        $this->assertFalse(PadronHelper::hasManualDomicilioChanged(
            $existing,
            true,
            'Calle 1',
            '10',
            2,
            'Tucumán',
            -27.5861,
            -65.62
        ));

        // Coordinates adjusted
        $this->assertTrue(PadronHelper::hasManualDomicilioChanged(
            $existing,
            true,
            'Calle 1',
            '10',
            2,
            'Tucumán',
            -27.587,
            -65.62
        ));

        // Address cleared
        $this->assertTrue(PadronHelper::hasManualDomicilioChanged(
            $existing,
            false,
            '',
            null,
            0,
            '',
            null,
            null
        ));
    }
}
