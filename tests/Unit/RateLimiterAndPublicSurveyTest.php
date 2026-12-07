<?php

namespace Tests\Unit;

use App\Modules\Encuestas\Infrastructure\EncuestaRepository;
use App\Shared\Infrastructure\Security\RateLimiter;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Unit tests for RateLimiter and public survey hardening (SEC-MED-06).
 */
class RateLimiterAndPublicSurveyTest extends TestCase
{
    private string $tempDir;
    private PDO $pdo;
    private EncuestaRepository $repo;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crm_rl_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);

        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->sqliteCreateFunction('NOW', static fn (): string => date('Y-m-d H:i:s'));

        $this->pdo->exec("
            CREATE TABLE encuestas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                titulo TEXT NOT NULL,
                descripcion TEXT,
                estado TEXT DEFAULT 'activa',
                fecha_inicio TEXT,
                fecha_fin TEXT,
                usuario_id INTEGER,
                campana_id INTEGER,
                anonima INTEGER DEFAULT 1,
                limitar_respuestas INTEGER DEFAULT 1,
                observaciones TEXT
            );
            CREATE TABLE preguntas_encuesta (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                encuesta_id INTEGER NOT NULL,
                tipo TEXT NOT NULL,
                pregunta TEXT NOT NULL,
                orden INTEGER DEFAULT 0,
                internal_note TEXT
            );
            CREATE TABLE opciones_pregunta (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pregunta_id INTEGER NOT NULL,
                opcion TEXT NOT NULL,
                orden INTEGER DEFAULT 0
            );
            CREATE TABLE personas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                dni TEXT,
                telefono TEXT
            );
            CREATE TABLE respuestas_encuesta (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                encuesta_id INTEGER NOT NULL,
                organizacion_id INTEGER NOT NULL,
                persona_id INTEGER,
                nombre TEXT,
                dni TEXT,
                telefono TEXT,
                email TEXT,
                latitud REAL,
                longitud REAL,
                encuestador_id INTEGER,
                offline INTEGER DEFAULT 0,
                created_at TEXT
            );
            CREATE TABLE respuestas_detalle (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                respuesta_id INTEGER NOT NULL,
                pregunta_id INTEGER NOT NULL,
                opcion_id INTEGER,
                respuesta_texto TEXT
            );
        ");

        $this->pdo->exec("
            INSERT INTO encuestas (id, organizacion_id, titulo, descripcion, estado, usuario_id, anonima, limitar_respuestas, observaciones)
            VALUES (1, 99, 'Encuesta Pública', 'Desc', 'activa', 42, 0, 1, 'Notas internas confidenciales');
            INSERT INTO preguntas_encuesta (id, encuesta_id, tipo, pregunta, orden, internal_note)
            VALUES (10, 1, 'texto', '¿Cuál es su opinión?', 0, 'solo interno');
        ");

        $this->repo = new EncuestaRepository($this->pdo);
    }

    protected function tearDown(): void
    {
        if (is_dir($this->tempDir)) {
            $files = glob($this->tempDir . DIRECTORY_SEPARATOR . '*') ?: [];
            foreach ($files as $file) {
                @unlink($file);
            }
            @rmdir($this->tempDir);
        }
    }

    public function test_rate_limiter_allows_up_to_limit_blocks_next_and_resets_after_window(): void
    {
        $now = 1_700_000_000.0;
        $limiter = new RateLimiter($this->tempDir, static function () use (&$now): float {
            return $now;
        });

        $r1 = $limiter->hit('login_ip', '203.0.113.10', 3, 60);
        $this->assertTrue($r1['allowed']);
        $this->assertSame(2, $r1['remaining']);
        $this->assertSame(0, $r1['retryAfter']);

        $now += 5.0;
        $r2 = $limiter->hit('login_ip', '203.0.113.10', 3, 60);
        $this->assertTrue($r2['allowed']);
        $this->assertSame(1, $r2['remaining']);

        $now += 5.0;
        $r3 = $limiter->hit('login_ip', '203.0.113.10', 3, 60);
        $this->assertTrue($r3['allowed']);
        $this->assertSame(0, $r3['remaining']);

        // 4th attempt within window must be blocked with retryAfter > 0
        $now += 5.0;
        $r4 = $limiter->hit('login_ip', '203.0.113.10', 3, 60);
        $this->assertFalse($r4['allowed']);
        $this->assertSame(0, $r4['remaining']);
        $this->assertGreaterThan(0, $r4['retryAfter']);
        $this->assertSame(45, $r4['retryAfter']);

        // Advance past the 60s window since oldest attempt -> allowed again
        $now += 45.0;
        $r5 = $limiter->hit('login_ip', '203.0.113.10', 3, 60);
        $this->assertTrue($r5['allowed']);
        $this->assertSame(0, $r5['retryAfter']);
    }

    public function test_rate_limiter_isolates_namespaces_and_keys(): void
    {
        $now = 1_700_000_000.0;
        $limiter = new RateLimiter($this->tempDir, static function () use (&$now): float {
            return $now;
        });

        $this->assertTrue($limiter->hit('ns_a', 'key_1', 1, 60)['allowed']);
        $this->assertFalse($limiter->hit('ns_a', 'key_1', 1, 60)['allowed']);

        // Same key in different namespace must be unaffected
        $this->assertTrue($limiter->hit('ns_b', 'key_1', 1, 60)['allowed']);
        // Different key in same namespace must be unaffected
        $this->assertTrue($limiter->hit('ns_a', 'key_2', 1, 60)['allowed']);
    }

    public function test_obtener_publico_returns_only_public_columns(): void
    {
        $publico = $this->repo->obtenerPublico(1);

        $this->assertIsArray($publico);
        $this->assertArrayNotHasKey('organizacion_id', $publico);
        $this->assertArrayNotHasKey('usuario_id', $publico);
        $this->assertArrayNotHasKey('observaciones', $publico);
        $this->assertArrayNotHasKey('campana_id', $publico);

        $expectedKeys = ['id', 'titulo', 'descripcion', 'estado', 'fecha_inicio', 'fecha_fin', 'anonima', 'limitar_respuestas', 'preguntas'];
        foreach ($expectedKeys as $key) {
            $this->assertArrayHasKey($key, $publico);
        }

        $this->assertCount(1, $publico['preguntas']);
        $this->assertArrayNotHasKey('internal_note', $publico['preguntas'][0]);
        $this->assertSame(['id', 'encuesta_id', 'tipo', 'pregunta', 'orden', 'opciones'], array_keys($publico['preguntas'][0]));
    }

    public function test_registrar_respuesta_rejects_missing_identification_when_not_anonymous(): void
    {
        $answers = [
            ['pregunta_id' => 10, 'respuesta_texto' => 'Buena gestión'],
        ];

        // Missing nombre
        try {
            $this->repo->registrarRespuesta(1, ['dni' => '30111222'], $answers);
            $this->fail('Expected InvalidArgumentException when nombre is missing.');
        } catch (\InvalidArgumentException $e) {
            $this->assertSame(
                'Debe completar su nombre y al menos un DNI o teléfono para responder esta encuesta.',
                $e->getMessage()
            );
        }

        // Nombre present, but neither dni nor telefono
        try {
            $this->repo->registrarRespuesta(1, ['nombre' => 'Juan Pérez'], $answers);
            $this->fail('Expected InvalidArgumentException when both dni and telefono are missing.');
        } catch (\InvalidArgumentException $e) {
            $this->assertSame(
                'Debe completar su nombre y al menos un DNI o teléfono para responder esta encuesta.',
                $e->getMessage()
            );
        }
    }

    public function test_registrar_respuesta_rejects_non_scalar_dni_array(): void
    {
        $answers = [
            ['pregunta_id' => 10, 'respuesta_texto' => 'Test'],
        ];

        $this->expectException(\InvalidArgumentException::class);
        $this->repo->registrarRespuesta(1, [
            'nombre' => 'Juan Pérez',
            'dni' => ['30111222'],
        ], $answers);
    }

    public function test_registrar_respuesta_returns_identical_uniform_duplicate_message_for_dni_and_telefono(): void
    {
        $answers = [
            ['pregunta_id' => 10, 'respuesta_texto' => 'Primera respuesta'],
        ];

        $respId = $this->repo->registrarRespuesta(1, [
            'nombre' => 'María Gómez',
            'dni' => '32444555',
            'telefono' => '1155556666',
        ], $answers);
        $this->assertGreaterThan(0, $respId);

        $dniError = null;
        try {
            $this->repo->registrarRespuesta(1, [
                'nombre' => 'Otro Nombre',
                'dni' => '32444555',
                'telefono' => '1199990000',
            ], $answers);
            $this->fail('Expected DomainException on duplicate DNI.');
        } catch (\DomainException $e) {
            $dniError = $e->getMessage();
        }

        $telError = null;
        try {
            $this->repo->registrarRespuesta(1, [
                'nombre' => 'Otro Nombre',
                'dni' => '99888777',
                'telefono' => '1155556666',
            ], $answers);
            $this->fail('Expected DomainException on duplicate telefono.');
        } catch (\DomainException $e) {
            $telError = $e->getMessage();
        }

        $expected = 'Ya existe una respuesta registrada para esta encuesta con los datos proporcionados.';
        $this->assertSame($expected, $dniError);
        $this->assertSame($expected, $telError);
        $this->assertSame($dniError, $telError);
    }
}
