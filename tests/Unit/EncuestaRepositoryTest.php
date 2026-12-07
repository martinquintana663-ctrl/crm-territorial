<?php

namespace Tests\Unit;

use App\Modules\Encuestas\Infrastructure\EncuestaRepository;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Multi-tenant overwrite & ownership tests for EncuestaRepository (SEC-HIGH-04).
 */
class EncuestaRepositoryTest extends TestCase
{
    private PDO $pdo;
    private EncuestaRepository $repo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->exec('PRAGMA foreign_keys = ON');

        $this->pdo->exec("
            CREATE TABLE campanas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL
            );
            CREATE TABLE encuestas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                titulo TEXT NOT NULL,
                descripcion TEXT,
                estado TEXT DEFAULT 'borrador',
                fecha_inicio TEXT,
                fecha_fin TEXT,
                usuario_id INTEGER,
                campana_id INTEGER,
                anonima INTEGER DEFAULT 1,
                limitar_respuestas INTEGER DEFAULT 1,
                observaciones TEXT,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE preguntas_encuesta (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                encuesta_id INTEGER NOT NULL REFERENCES encuestas(id) ON DELETE CASCADE,
                tipo TEXT NOT NULL,
                pregunta TEXT NOT NULL,
                orden INTEGER DEFAULT 0
            );
            CREATE TABLE opciones_pregunta (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pregunta_id INTEGER NOT NULL REFERENCES preguntas_encuesta(id) ON DELETE CASCADE,
                opcion TEXT NOT NULL,
                orden INTEGER DEFAULT 0
            );
        ");

        $this->pdo->exec("
            INSERT INTO campanas (id, organizacion_id, nombre) VALUES
                (1, 1, 'Campaña Org 1'),
                (2, 2, 'Campaña Org 2');
            INSERT INTO encuestas (id, organizacion_id, titulo, estado, usuario_id) VALUES
                (1, 1, 'Encuesta Org 1', 'activa', 1),
                (2, 2, 'Encuesta Secreta Org 2', 'activa', 2);
            INSERT INTO preguntas_encuesta (id, encuesta_id, tipo, pregunta, orden) VALUES
                (10, 1, 'unica', 'Pregunta Org 1', 0),
                (20, 2, 'unica', 'Pregunta Secreta Org 2', 0);
            INSERT INTO opciones_pregunta (id, pregunta_id, opcion, orden) VALUES
                (100, 10, 'Sí Org 1', 0),
                (200, 20, 'Sí Org 2', 0);
        ");

        $this->repo = new EncuestaRepository($this->pdo);
    }

    protected function tearDown(): void
    {
        TenantContext::setCurrentUser(null);
    }

    private function actAsTenant1(): void
    {
        TenantContext::setCurrentUser([
            'id' => 1,
            'organizacion_id' => 1,
            'rol_nombre' => 'Administrador',
        ]);
    }

    public function test_actualizar_blocks_cross_tenant_without_deleting_questions_or_options(): void
    {
        $this->actAsTenant1();

        try {
            $this->repo->actualizar(2, [
                'titulo' => 'Overwrite Attempt',
                'preguntas' => [
                    ['tipo' => 'texto', 'pregunta' => 'Injected'],
                ],
            ]);
            $this->fail('Expected DomainException on cross-tenant actualizar');
        } catch (\DomainException $e) {
            $this->assertSame('Encuesta no encontrada.', $e->getMessage());
        }

        // Tenant 2's questions and options must remain intact
        $qCount = (int) $this->pdo->query('SELECT COUNT(*) FROM preguntas_encuesta WHERE encuesta_id = 2')->fetchColumn();
        $oCount = (int) $this->pdo->query('SELECT COUNT(*) FROM opciones_pregunta WHERE pregunta_id = 20')->fetchColumn();
        $this->assertSame(1, $qCount);
        $this->assertSame(1, $oCount);
    }

    public function test_actualizar_and_crear_reject_cross_tenant_campana_id(): void
    {
        $this->actAsTenant1();

        try {
            $this->repo->actualizar(1, [
                'titulo' => 'Encuesta Org 1',
                'campana_id' => 2,
                'preguntas' => [],
            ]);
            $this->fail('Expected DomainException for cross-tenant campana_id');
        } catch (\DomainException $e) {
            $this->assertStringContainsString('campaña', $e->getMessage());
        }

        $this->expectException(\DomainException::class);
        $this->repo->crear([
            'titulo' => 'Nueva',
            'usuario_id' => 1,
            'campana_id' => 2,
        ]);
    }

    public function test_same_tenant_actualizar_replaces_questions_and_options_cleanly(): void
    {
        $this->actAsTenant1();

        $ok = $this->repo->actualizar(1, [
            'titulo' => 'Encuesta Org 1 Editada',
            'campana_id' => 1,
            'preguntas' => [
                ['tipo' => 'unica', 'pregunta' => 'Nueva Pregunta', 'opciones' => ['Op A', 'Op B']],
            ],
        ]);

        $this->assertTrue($ok);
        $questions = $this->pdo->query('SELECT pregunta FROM preguntas_encuesta WHERE encuesta_id = 1')->fetchAll(PDO::FETCH_COLUMN);
        $this->assertSame(['Nueva Pregunta'], $questions);

        $options = $this->pdo->query('SELECT opcion FROM opciones_pregunta ORDER BY orden ASC')->fetchAll(PDO::FETCH_COLUMN);
        $this->assertContains('Op A', $options);
        $this->assertContains('Op B', $options);
        // Tenant 2's option still untouched
        $this->assertContains('Sí Org 2', $options);
    }

    public function test_eliminar_returns_false_for_cross_tenant_survey(): void
    {
        $this->actAsTenant1();
        $this->assertFalse($this->repo->eliminar(2));
        $exists = (int) $this->pdo->query('SELECT COUNT(*) FROM encuestas WHERE id = 2')->fetchColumn();
        $this->assertSame(1, $exists);
    }
}
