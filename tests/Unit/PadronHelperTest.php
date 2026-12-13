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

    public function test_has_electoral_data_changed_detects_changes_and_ignores_whitespace(): void
    {
        $existing = [
            'circuito_votacion' => '0080',
            'escuela_votacion' => 'ESC. TECNICA N° 1',
            'mesa_votacion' => '2228',
        ];

        $this->assertFalse(PadronHelper::hasElectoralDataChanged($existing, ' 0080 ', 'ESC. TECNICA N° 1', '2228'));
        $this->assertTrue(PadronHelper::hasElectoralDataChanged($existing, '0081', 'ESC. TECNICA N° 1', '2228'));
        $this->assertTrue(PadronHelper::hasElectoralDataChanged($existing, '0080', 'ESC. NORMAL', '2228'));
        $this->assertTrue(PadronHelper::hasElectoralDataChanged($existing, '0080', 'ESC. TECNICA N° 1', '2229'));
        $this->assertFalse(PadronHelper::hasElectoralDataChanged(['circuito_votacion' => null, 'escuela_votacion' => '', 'mesa_votacion' => null], '', null, '  '));
    }

    public function test_validate_fecha_eleccion_handles_empty_valid_and_invalid_dates(): void
    {
        $this->assertNull(PadronHelper::validateFechaEleccion(null));
        $this->assertNull(PadronHelper::validateFechaEleccion('   '));
        $this->assertSame('2027-10-24', PadronHelper::validateFechaEleccion(' 2027-10-24 '));

        $this->expectException(\InvalidArgumentException::class);
        PadronHelper::validateFechaEleccion('2027-02-30');
    }

    public function test_parse_address_from_combined_extracts_barrio_street_and_number(): void
    {
        $b1 = PadronHelper::parseAddressFromCombined('Bº MARTIN FIERRO S/N');
        $this->assertSame('B° MARTIN FIERRO', $b1['barrio']);
        $this->assertSame('S/N', $b1['calle']);
        $this->assertNull($b1['numero']);

        $b2 = PadronHelper::parseAddressFromCombined('B MARTIN FIERRO MZ C L 1 S/N');
        $this->assertSame('B° MARTIN FIERRO', $b2['barrio']);
        $this->assertSame('MZ C L 1 S/N', $b2['calle']);

        $b3 = PadronHelper::parseAddressFromCombined('BARRIO BADEN S/N');
        $this->assertSame('B° BADEN', $b3['barrio']);
        $this->assertSame('S/N', $b3['calle']);

        $b4 = PadronHelper::parseAddressFromCombined('B° 111 VIV-MZ E-L 6 S/N');
        $this->assertSame('B° 111 VIV', $b4['barrio']);
        $this->assertSame('MZ E-L 6 S/N', $b4['calle']);

        $b5 = PadronHelper::parseAddressFromCombined('B° 65 VIV-MZ C-C 19 S/N');
        $this->assertSame('B° 65 VIV', $b5['barrio']);
        $this->assertSame('MZ C-C 19 S/N', $b5['calle']);

        $b6 = PadronHelper::parseAddressFromCombined('B° V DEL VALLE-MZ F-L 9 S/N');
        $this->assertSame('B° VIRGEN DEL VALLE', $b6['barrio']);
        $this->assertSame('MZ F-L 9 S/N', $b6['calle']);

        $b7 = PadronHelper::parseAddressFromCombined('B° 9 DE JULIO-MZ C-L 18 S/N');
        $this->assertSame('B° 9 DE JULIO', $b7['barrio']);
        $this->assertSame('MZ C-L 18 S/N', $b7['calle']);

        $b8 = PadronHelper::parseAddressFromCombined('B° CGT MZ F C 6 S/N');
        $this->assertSame('B° CGT', $b8['barrio']);
        $this->assertSame('MZ F C 6 S/N', $b8['calle']);

        $b9 = PadronHelper::parseAddressFromCombined('B° 1 DE MAYO-MZ I-L');
        $this->assertSame('B° 1 DE MAYO', $b9['barrio']);
        $this->assertSame('MZ I-L', $b9['calle']);

        $b10 = PadronHelper::parseAddressFromCombined('B° 1°DE MAYO-A HEREDIA');
        $this->assertSame('B° 1 DE MAYO', $b10['barrio']);
        $this->assertSame('A HEREDIA', $b10['calle']);

        $b11 = PadronHelper::parseAddressFromCombined('B° CENTRAL-LAMADRID 474');
        $this->assertSame('B° CENTRAL', $b11['barrio']);
        $this->assertSame('LAMADRID 474', $b11['calle']);

        $b12 = PadronHelper::parseAddressFromCombined('B° MITRE 1195');
        $this->assertSame('B° MITRE', $b12['barrio']);
        $this->assertSame('1195', $b12['calle']);
        $this->assertSame('1195', $b12['numero']);

        $c1 = PadronHelper::parseAddressFromCombined('CHACO 1367');
        $this->assertSame('', $c1['barrio']);
        $this->assertSame('CHACO', $c1['calle']);
        $this->assertSame('1367', $c1['numero']);

        $c2 = PadronHelper::parseAddressFromCombined('FRENCH Y FILGUEIRA OVIEDO S/N');
        $this->assertSame('', $c2['barrio']);
        $this->assertSame('FRENCH Y FILGUEIRA OVIEDO S/N', $c2['calle']);

        // Non-barrio residential units (MZ B CASA 11, MZ B LOTE 27, B° CASA 11) must NOT become barrios
        $nb1 = PadronHelper::parseAddressFromCombined('MZ B CASA 11');
        $this->assertSame('', $nb1['barrio']);
        $this->assertSame('MZ B CASA', $nb1['calle']);
        $this->assertSame('11', $nb1['numero']);

        $nb2 = PadronHelper::parseAddressFromCombined('MZ B LOTE 27');
        $this->assertSame('', $nb2['barrio']);
        $this->assertSame('MZ B LOTE', $nb2['calle']);
        $this->assertSame('27', $nb2['numero']);

        $nb3 = PadronHelper::parseAddressFromCombined('B° CASA 11');
        $this->assertSame('', $nb3['barrio']);
    }

    public function test_find_matching_barrio_collapses_variants_typos_and_glued_streets(): void
    {
        $existing = [
            ['id' => 1, 'nombre' => 'Centro'],
            ['id' => 2, 'nombre' => 'B° SANTA ROSA'],
            ['id' => 3, 'nombre' => 'B° CENTENARIO'],
            ['id' => 4, 'nombre' => 'B° 9 DE JULIO'],
            ['id' => 5, 'nombre' => 'B° COLEGIAL'],
            ['id' => 6, 'nombre' => 'B° EL TABIQUE'],
            ['id' => 7, 'nombre' => 'B° 40 VIV'],
            ['id' => 8, 'nombre' => 'B° VALENTINA I'],
        ];

        // Street glued without hyphen -> matches B° SANTA ROSA and extracts street
        $m1 = PadronHelper::findMatchingBarrio('B° SANTA ROSA PTE PERON', $existing);
        $this->assertNotNull($m1);
        $this->assertSame(2, $m1['id']);
        $this->assertSame('PTE PERON', $m1['extracted_street']);

        // 1-letter typo -> matches B° CENTENARIO
        $m2 = PadronHelper::findMatchingBarrio('B° CENTENEARIO', $existing);
        $this->assertNotNull($m2);
        $this->assertSame(3, $m2['id']);

        // Transposition typo -> matches B° 9 DE JULIO
        $m3 = PadronHelper::findMatchingBarrio('B° 9 DE JUILO', $existing);
        $this->assertNotNull($m3);
        $this->assertSame(4, $m3['id']);

        // Spanish plural + glued street -> matches B° COLEGIAL
        $m4 = PadronHelper::findMatchingBarrio('B° COLEGIALES PASTEUR', $existing);
        $this->assertNotNull($m4);
        $this->assertSame(5, $m4['id']);

        // LOTEO EL TABIQUE == EL TABIQUE
        $m5 = PadronHelper::findMatchingBarrio('B° LOTEO EL TABIQUE', $existing);
        $this->assertNotNull($m5);
        $this->assertSame(6, $m5['id']);

        // Different numbers/Roman numerals must NOT merge
        $this->assertNull(PadronHelper::findMatchingBarrio('B° 50 VIV', $existing));
        $this->assertNull(PadronHelper::findMatchingBarrio('B° VALENTINA II', $existing));
    }
}
