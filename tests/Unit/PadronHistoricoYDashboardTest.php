<?php

namespace Tests\Unit;

use App\Modules\Campanas\Infrastructure\CampanaRepository;
use App\Modules\Social\Infrastructure\ImportarPadronController;
use App\Modules\Social\Infrastructure\SocialController;
use App\Shared\Infrastructure\Database\PDOConnection;
use App\Shared\Infrastructure\Security\TenantContext;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Integration tests for historical padrón synchronization, baja_padron cleanup,
 * dashboard date-range snapshots without double-counting, and campaign baja_padron filtering.
 */
class PadronHistoricoYDashboardTest extends TestCase
{
    private PDO $pdo;
    private array $tempFiles = [];

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        $this->pdo->sqliteCreateFunction('NOW', static fn (): string => '2026-06-01 12:00:00');
        $this->pdo->sqliteCreateFunction('CURDATE', static fn (): string => '2026-06-01');
        $this->pdo->sqliteCreateFunction('CHAR_LENGTH', static fn (?string $s): int => mb_strlen((string)$s, 'UTF-8'));
        $this->pdo->sqliteCreateFunction('CONCAT', static function (...$args): ?string {
            foreach ($args as $arg) {
                if ($arg === null) {
                    return null;
                }
            }
            return implode('', $args);
        });

        $this->createSchema();
        $this->seedBaseData();

        PDOConnection::setConnection($this->pdo);
        TenantContext::setCurrentUser([
            'id' => 1,
            'organizacion_id' => 1,
            'rol_id' => 1,
            'rol' => 'SuperAdmin',
            'nombre' => 'Admin',
            'apellido' => 'Test',
        ]);
    }

    protected function tearDown(): void
    {
        TenantContext::setCurrentUser(null);
        PDOConnection::setConnection(null);
        $_POST = [];
        $_GET = [];
        $_FILES = [];

        foreach ($this->tempFiles as $file) {
            if (is_file($file)) {
                @unlink($file);
            }
        }
        $this->tempFiles = [];
    }

    private function createSchema(): void
    {
        $this->pdo->exec("
            CREATE TABLE organizaciones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL
            );
            CREATE TABLE usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL,
                email TEXT NOT NULL,
                estado TEXT DEFAULT 'activo'
            );
            CREATE TABLE barrios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER,
                nombre TEXT NOT NULL,
                localidad TEXT
            );
            CREATE TABLE personas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                dni TEXT NOT NULL,
                dni_normalizado TEXT,
                nombre TEXT NOT NULL,
                apellido TEXT NOT NULL,
                telefono TEXT,
                fecha_nacimiento TEXT,
                sexo TEXT NOT NULL,
                observaciones TEXT,
                escuela_votacion TEXT,
                mesa_votacion TEXT,
                circuito_votacion TEXT,
                es_puntero INTEGER DEFAULT 0,
                puntero_id INTEGER,
                origen TEXT DEFAULT 'sistema',
                estado_padron TEXT DEFAULT 'manual',
                ultimo_padron_id INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE domicilios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                persona_id INTEGER NOT NULL,
                calle TEXT,
                numero TEXT,
                barrio_id INTEGER,
                localidad TEXT,
                latitud REAL,
                longitud REAL,
                origen TEXT DEFAULT 'sistema',
                editado_manual INTEGER DEFAULT 0
            );
            CREATE TABLE escuelas_votacion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                direccion TEXT,
                localidad TEXT,
                latitud REAL,
                longitud REAL,
                activa INTEGER DEFAULT 1
            );
            CREATE TABLE padrones_importaciones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                nombre_archivo TEXT,
                localidad TEXT NOT NULL,
                nombre_eleccion TEXT,
                fecha_eleccion TEXT,
                alcance TEXT NOT NULL,
                sobreescribir_domicilios INTEGER DEFAULT 0,
                es_vigente INTEGER DEFAULT 0,
                total_filas INTEGER DEFAULT 0,
                importados INTEGER DEFAULT 0,
                actualizados INTEGER DEFAULT 0,
                domicilios_protegidos INTEGER DEFAULT 0,
                bajas INTEGER DEFAULT 0,
                errores INTEGER DEFAULT 0,
                estado TEXT DEFAULT 'en_proceso',
                finished_at TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE persona_padron_historial (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                persona_id INTEGER NOT NULL,
                padron_importacion_id INTEGER NOT NULL,
                circuito_votacion TEXT,
                escuela_votacion TEXT,
                mesa_votacion TEXT,
                estado_en_padron TEXT NOT NULL,
                vigente_desde TEXT NOT NULL,
                vigente_hasta TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE tipos_gestion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER,
                nombre TEXT NOT NULL
            );
            CREATE TABLE estados_gestion (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL
            );
            CREATE TABLE gestiones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                persona_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                tipo_gestion_id INTEGER NOT NULL,
                estado_id INTEGER NOT NULL,
                descripcion TEXT,
                fecha_gestion TEXT NOT NULL
            );
            CREATE TABLE visitas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                persona_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                fecha_visita TEXT NOT NULL
            );
            CREATE TABLE entregas_beneficios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                persona_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                fecha_entrega TEXT NOT NULL
            );
            CREATE TABLE audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER,
                usuario_id INTEGER,
                accion TEXT NOT NULL,
                detalle TEXT,
                ip TEXT,
                user_agent TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE campanas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organizacion_id INTEGER NOT NULL,
                nombre TEXT NOT NULL,
                descripcion TEXT,
                estado TEXT DEFAULT 'activa',
                fecha_inicio TEXT,
                fecha_fin TEXT,
                usuario_id INTEGER NOT NULL,
                campana_padre_id INTEGER,
                color_id TEXT,
                observaciones TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE campanas_actividades (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                campana_id INTEGER NOT NULL,
                tipo TEXT NOT NULL,
                fecha TEXT NOT NULL,
                hora TEXT,
                lugar TEXT,
                usuario_id INTEGER NOT NULL,
                descripcion TEXT,
                resultado TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE campanas_contactos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                campana_id INTEGER NOT NULL,
                persona_id INTEGER NOT NULL,
                usuario_id INTEGER NOT NULL,
                medio TEXT NOT NULL,
                resultado TEXT NOT NULL,
                voto_comprometido TEXT DEFAULT 'indeciso',
                observacion TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
        ");
    }

    private function seedBaseData(): void
    {
        $this->pdo->exec("
            INSERT INTO organizaciones (id, nombre) VALUES (1, 'Municipio Test');
            INSERT INTO usuarios (id, organizacion_id, nombre, apellido, email) VALUES (1, 1, 'Admin', 'Test', 'admin@test.local');
            INSERT INTO barrios (id, organizacion_id, nombre, localidad) VALUES (1, 1, 'Centro', 'Alberdi');
            INSERT INTO tipos_gestion (id, organizacion_id, nombre) VALUES (1, 1, 'Asistencia');
            INSERT INTO estados_gestion (id, nombre) VALUES (1, 'Pendiente'), (2, 'Resuelta');
            INSERT INTO escuelas_votacion (id, organizacion_id, nombre, localidad, activa) VALUES
                (1, 1, 'Escuela Normal', 'Alberdi', 1),
                (2, 1, 'Escuela Tecnica', 'Alberdi', 1);
        ");
    }

    private function createCsvUpload(string $csvContent): array
    {
        $path = tempnam(sys_get_temp_dir(), 'padron_test_');
        file_put_contents($path, $csvContent);
        $this->tempFiles[] = $path;

        return [
            'name' => 'padron.csv',
            'type' => 'text/csv',
            'tmp_name' => $path,
            'error' => UPLOAD_ERR_OK,
            'size' => strlen($csvContent),
        ];
    }

    private function callController(callable $fn): array
    {
        ob_start();
        try {
            $fn();
        } finally {
            $raw = (string)ob_get_clean();
        }
        $decoded = json_decode($raw, true);
        $this->assertIsArray($decoded, 'Controller did not emit valid JSON: ' . $raw);
        return $decoded;
    }

    private function runImportBatch(string $localidad, string $nombreEleccion, string $fechaEleccion, string $csvContent): int
    {
        $controller = new ImportarPadronController();

        $_POST = [
            'organizacion_id' => '1',
            'localidad' => $localidad,
            'alcance' => 'localidad',
            'sobreescribir_domicilios' => '0',
            'nombre_eleccion' => $nombreEleccion,
            'fecha_eleccion' => $fechaEleccion,
        ];
        $start = $this->callController(fn () => $controller->iniciarImportacion());
        $this->assertTrue($start['success'], json_encode($start));
        $importacionId = (int)$start['data']['importacion_id'];

        $_POST = [
            'organizacion_id' => '1',
            'localidad' => $localidad,
            'importacion_id' => (string)$importacionId,
            'skip_geocoding' => '1',
            'sobreescribir_domicilios' => '0',
        ];
        $_FILES = ['archivo' => $this->createCsvUpload($csvContent)];
        $chunk = $this->callController(fn () => $controller->importarCSV());
        $this->assertTrue($chunk['success'], json_encode($chunk));

        $_POST = [
            'importacion_id' => (string)$importacionId,
            'estado' => 'completado',
        ];
        $finish = $this->callController(fn () => $controller->finalizarImportacion());
        $this->assertTrue($finish['success'], json_encode($finish));

        return $importacionId;
    }

    public function test_cambio_de_circuito_escuela_mesa_versiona_historial_sin_duplicar_ni_perder_gestiones(): void
    {
        $csv2025 = implode("\n", [
            'dni;apellido;nombre;sexo;calle;numero;barrio;localidad;circuito;escuela;mesa',
            '30111222;Perez;Juan;M;San Martin;100;Centro;Alberdi;10;Escuela Normal;101',
        ]);
        $padron1 = $this->runImportBatch('Alberdi', 'Generales 2025', '2025-10-26', $csv2025);

        $persona = $this->pdo->query("SELECT * FROM personas WHERE dni_normalizado = '30111222'")->fetch();
        $this->assertNotFalse($persona);
        $personaId = (int)$persona['id'];

        // Registrar una gestión previa en 2025
        $this->pdo->prepare("
            INSERT INTO gestiones (organizacion_id, persona_id, usuario_id, tipo_gestion_id, estado_id, descripcion, fecha_gestion)
            VALUES (1, ?, 1, 1, 2, 'Entrega de kit escolar', '2025-11-10 10:00:00')
        ")->execute([$personaId]);

        // Segundo padrón: Juan Perez cambia de circuito, escuela y mesa
        $csv2027 = implode("\n", [
            'dni;apellido;nombre;sexo;calle;numero;barrio;localidad;circuito;escuela;mesa',
            '30111222;Perez;Juan;M;San Martin;100;Centro;Alberdi;20;Escuela Tecnica;205',
        ]);
        $padron2 = $this->runImportBatch('Alberdi', 'Generales 2027', '2027-10-24', $csv2027);

        // No se duplica en personas
        $countPersonas = (int)$this->pdo->query("SELECT COUNT(*) FROM personas WHERE dni_normalizado = '30111222'")->fetchColumn();
        $this->assertSame(1, $countPersonas);

        // Se actualizó la foto vigente en personas
        $updated = $this->pdo->query("SELECT * FROM personas WHERE id = {$personaId}")->fetch();
        $this->assertSame('activo', $updated['estado_padron']);
        $this->assertSame('20', $updated['circuito_votacion']);
        $this->assertSame('Escuela Tecnica', $updated['escuela_votacion']);
        $this->assertSame('205', $updated['mesa_votacion']);
        $this->assertSame($padron2, (int)$updated['ultimo_padron_id']);

        // Se conservan las gestiones previas
        $countGestiones = (int)$this->pdo->query("SELECT COUNT(*) FROM gestiones WHERE persona_id = {$personaId}")->fetchColumn();
        $this->assertSame(1, $countGestiones);

        // Historial: 1 fila cerrada (padrón 1) y 1 fila abierta (padrón 2)
        $historial = $this->pdo->query("
            SELECT * FROM persona_padron_historial
            WHERE persona_id = {$personaId}
            ORDER BY id ASC
        ")->fetchAll();
        $this->assertCount(2, $historial);

        $this->assertSame($padron1, (int)$historial[0]['padron_importacion_id']);
        $this->assertSame('10', $historial[0]['circuito_votacion']);
        $this->assertSame('Escuela Normal', $historial[0]['escuela_votacion']);
        $this->assertSame('101', $historial[0]['mesa_votacion']);
        $this->assertSame('activo', $historial[0]['estado_en_padron']);
        $this->assertNotNull($historial[0]['vigente_hasta']);

        $this->assertSame($padron2, (int)$historial[1]['padron_importacion_id']);
        $this->assertSame('20', $historial[1]['circuito_votacion']);
        $this->assertSame('Escuela Tecnica', $historial[1]['escuela_votacion']);
        $this->assertSame('205', $historial[1]['mesa_votacion']);
        $this->assertSame('activo', $historial[1]['estado_en_padron']);
        $this->assertNull($historial[1]['vigente_hasta']);

        // Solo el padrón 2 queda vigente
        $vigente1 = (int)$this->pdo->query("SELECT es_vigente FROM padrones_importaciones WHERE id = {$padron1}")->fetchColumn();
        $vigente2 = (int)$this->pdo->query("SELECT es_vigente FROM padrones_importaciones WHERE id = {$padron2}")->fetchColumn();
        $this->assertSame(0, $vigente1);
        $this->assertSame(1, $vigente2);
    }

    public function test_baja_padron_limpia_datos_electorales_y_preserva_historial_y_gestiones(): void
    {
        $csv2025 = implode("\n", [
            'dni;apellido;nombre;sexo;calle;numero;barrio;localidad;circuito;escuela;mesa',
            '30111222;Perez;Juan;M;San Martin;100;Centro;Alberdi;10;Escuela Normal;101',
            '30222333;Gomez;Maria;F;Belgrano;200;Centro;Alberdi;10;Escuela Normal;102',
        ]);
        $padron1 = $this->runImportBatch('Alberdi', 'Generales 2025', '2025-10-26', $csv2025);

        $mariaId = (int)$this->pdo->query("SELECT id FROM personas WHERE dni_normalizado = '30222333'")->fetchColumn();
        $this->pdo->prepare("
            INSERT INTO gestiones (organizacion_id, persona_id, usuario_id, tipo_gestion_id, estado_id, descripcion, fecha_gestion)
            VALUES (1, ?, 1, 1, 1, 'Tramite social', '2025-11-15 09:00:00')
        ")->execute([$mariaId]);

        // Padrón 2027 ya no incluye a Maria Gomez
        $csv2027 = implode("\n", [
            'dni;apellido;nombre;sexo;calle;numero;barrio;localidad;circuito;escuela;mesa',
            '30111222;Perez;Juan;M;San Martin;100;Centro;Alberdi;20;Escuela Tecnica;205',
        ]);
        $padron2 = $this->runImportBatch('Alberdi', 'Generales 2027', '2027-10-24', $csv2027);

        $maria = $this->pdo->query("SELECT * FROM personas WHERE id = {$mariaId}")->fetch();
        $this->assertSame('baja_padron', $maria['estado_padron']);
        $this->assertNull($maria['circuito_votacion']);
        $this->assertNull($maria['escuela_votacion']);
        $this->assertNull($maria['mesa_votacion']);

        // Gestiones y domicilios siguen intactos
        $this->assertSame(1, (int)$this->pdo->query("SELECT COUNT(*) FROM gestiones WHERE persona_id = {$mariaId}")->fetchColumn());
        $this->assertSame(1, (int)$this->pdo->query("SELECT COUNT(*) FROM domicilios WHERE persona_id = {$mariaId}")->fetchColumn());

        // Historial de Maria conserva la foto anterior cerrada y registra la baja abierta
        $histMaria = $this->pdo->query("
            SELECT * FROM persona_padron_historial
            WHERE persona_id = {$mariaId}
            ORDER BY id ASC
        ")->fetchAll();
        $this->assertCount(2, $histMaria);

        $this->assertSame($padron1, (int)$histMaria[0]['padron_importacion_id']);
        $this->assertSame('activo', $histMaria[0]['estado_en_padron']);
        $this->assertSame('10', $histMaria[0]['circuito_votacion']);
        $this->assertSame('Escuela Normal', $histMaria[0]['escuela_votacion']);
        $this->assertSame('102', $histMaria[0]['mesa_votacion']);
        $this->assertNotNull($histMaria[0]['vigente_hasta']);

        $this->assertSame($padron2, (int)$histMaria[1]['padron_importacion_id']);
        $this->assertSame('baja_padron', $histMaria[1]['estado_en_padron']);
        $this->assertNull($histMaria[1]['vigente_hasta']);
    }

    public function test_dashboard_rango_largo_vs_pasado_sin_doble_conteo(): void
    {
        // Crear 2 padrones y 2 personas con historial temporal explícito (2025 vs 2026)
        $this->pdo->exec("
            INSERT INTO padrones_importaciones (id, organizacion_id, usuario_id, nombre_archivo, localidad, nombre_eleccion, fecha_eleccion, alcance, es_vigente, estado, finished_at, created_at)
            VALUES
                (10, 1, 1, 'padron_2025.csv', 'Alberdi', 'Generales 2025', '2025-10-26', 'localidad', 0, 'completado', '2025-10-01 10:00:00', '2025-10-01 10:00:00'),
                (20, 1, 1, 'padron_2026.csv', 'Alberdi', 'Generales 2026', '2026-06-01', 'localidad', 1, 'completado', '2026-06-01 10:00:00', '2026-06-01 10:00:00');

            INSERT INTO personas (id, organizacion_id, dni, dni_normalizado, nombre, apellido, fecha_nacimiento, sexo, circuito_votacion, escuela_votacion, mesa_votacion, origen, estado_padron, ultimo_padron_id)
            VALUES
                (1, 1, '30111222', '30111222', 'Juan', 'Perez', '1990-05-10', 'M', '20', 'Escuela Tecnica', '205', 'padron', 'activo', 20),
                (2, 1, '30222333', '30222333', 'Maria', 'Gomez', '1985-08-20', 'F', NULL, NULL, NULL, 'padron', 'baja_padron', 10);

            -- Historial:
            -- Juan: Circuito 10 en 2025 -> Circuito 20 desde 2026-06-01
            -- Maria: Circuito 10 en 2025 -> baja_padron desde 2026-06-01
            INSERT INTO persona_padron_historial (organizacion_id, persona_id, padron_importacion_id, circuito_votacion, escuela_votacion, mesa_votacion, estado_en_padron, vigente_desde, vigente_hasta)
            VALUES
                (1, 1, 10, '10', 'Escuela Normal', '101', 'activo', '2025-10-01 00:00:00', '2026-06-01 00:00:00'),
                (1, 1, 20, '20', 'Escuela Tecnica', '205', 'activo', '2026-06-01 00:00:00', NULL),
                (1, 2, 10, '10', 'Escuela Normal', '102', 'activo', '2025-10-01 00:00:00', '2026-06-01 00:00:00'),
                (1, 2, 20, NULL, NULL, NULL, 'baja_padron', '2026-06-01 00:00:00', NULL);

            -- Gestiones: Juan asistido tanto en 2025 como en 2026; Maria asistida en 2025
            INSERT INTO gestiones (organizacion_id, persona_id, usuario_id, tipo_gestion_id, estado_id, descripcion, fecha_gestion)
            VALUES
                (1, 1, 1, 1, 2, 'Gestion 2025 Juan', '2025-11-10 10:00:00'),
                (1, 1, 1, 1, 2, 'Gestion 2026 Juan', '2026-08-15 10:00:00'),
                (1, 2, 1, 1, 1, 'Gestion 2025 Maria', '2025-11-15 10:00:00');
        ");

        $socialController = new SocialController();

        // 1. Rango largo (2025-01-01 -> hoy): foto electoral al cierre (2026), sin doble conteo de Juan
        $today = date('Y-m-d');
        $_GET = ['fecha_desde' => '2025-01-01', 'fecha_hasta' => $today];
        $resLong = $this->callController(fn () => $socialController->obtenerEstadisticasDashboard());
        $this->assertTrue($resLong['success']);
        $this->assertSame('tiempo_real', $resLong['data']['meta']['modo']);

        $kpisLong = $resLong['data']['kpis'];
        $this->assertSame(1, $kpisLong['total_personas']); // Solo Juan activo en padrón vigente
        $this->assertSame(1, $kpisLong['total_bajas_padron']); // Maria es baja al cierre
        $this->assertSame(1, $kpisLong['votantes_alcanzados_vigentes']); // Juan contado 1 sola vez
        $this->assertSame(1, $kpisLong['asistidos_baja_padron']); // Maria asistida en el rango pero baja al cierre
        $this->assertSame(2, $kpisLong['total_asistidos']); // Juan + Maria únicos
        $this->assertSame(1, $kpisLong['movilidad_padron']); // Juan cambió de circuito/escuela/mesa
        $this->assertSame(3, $kpisLong['total_gestiones']);

        $circuitosLong = $resLong['data']['circuitos'];
        $this->assertCount(1, $circuitosLong);
        $this->assertSame('20', $circuitosLong[0]['circuito']);
        $this->assertSame(1, (int)$circuitosLong[0]['total']);
        $this->assertSame(1, (int)$circuitosLong[0]['asistidos']);

        // 2. Rango cerrado en el pasado (2025-01-01 -> 2025-12-31): reconstruye foto histórica de 2025
        $_GET = ['fecha_desde' => '2025-01-01', 'fecha_hasta' => '2025-12-31'];
        $resPast = $this->callController(fn () => $socialController->obtenerEstadisticasDashboard());
        $this->assertTrue($resPast['success']);
        $this->assertSame('corte_historico', $resPast['data']['meta']['modo']);

        $kpisPast = $resPast['data']['kpis'];
        $this->assertSame(2, $kpisPast['total_personas']); // Juan y Maria activos en 2025
        $this->assertSame(0, $kpisPast['total_bajas_padron']);
        $this->assertSame(2, $kpisPast['votantes_alcanzados_vigentes']);
        $this->assertSame(0, $kpisPast['asistidos_baja_padron']);
        $this->assertSame(2, $kpisPast['total_gestiones']);

        $circuitosPast = $resPast['data']['circuitos'];
        $this->assertCount(1, $circuitosPast);
        $this->assertSame('10', $circuitosPast[0]['circuito']);
        $this->assertSame(2, (int)$circuitosPast[0]['total']);
        $this->assertSame(2, (int)$circuitosPast[0]['asistidos']);
    }

    public function test_campana_dashboard_excluye_baja_padron_en_campanas_activas(): void
    {
        $this->pdo->exec("
            INSERT INTO personas (id, organizacion_id, dni, dni_normalizado, nombre, apellido, sexo, origen, estado_padron)
            VALUES
                (1, 1, '30111222', '30111222', 'Juan', 'Perez', 'M', 'padron', 'activo'),
                (2, 1, '30222333', '30222333', 'Maria', 'Gomez', 'F', 'padron', 'baja_padron');

            INSERT INTO campanas (id, organizacion_id, nombre, estado, usuario_id)
            VALUES
                (1, 1, 'Campana Activa', 'activa', 1),
                (2, 1, 'Campana Historica', 'finalizada', 1);

            INSERT INTO campanas_contactos (campana_id, persona_id, usuario_id, medio, resultado, voto_comprometido)
            VALUES
                (1, 1, 1, 'puerta_a_puerta', 'positivo', 'seguro'),
                (1, 2, 1, 'puerta_a_puerta', 'positivo', 'seguro'),
                (2, 1, 1, 'puerta_a_puerta', 'positivo', 'seguro'),
                (2, 2, 1, 'puerta_a_puerta', 'positivo', 'seguro');
        ");

        $repo = new CampanaRepository($this->pdo);

        $activaMetrics = $repo->obtenerMétricasDashboard(1);
        $this->assertSame(1, $activaMetrics['total_contactos']);

        $finalizadaMetrics = $repo->obtenerMétricasDashboard(2);
        $this->assertSame(2, $finalizadaMetrics['total_contactos']);
    }
}
