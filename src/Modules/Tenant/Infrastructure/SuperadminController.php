<?php

namespace App\Modules\Tenant\Infrastructure;

use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use App\Shared\Infrastructure\Security\ModuleCatalog;
use App\Shared\Infrastructure\Security\SecretCipher;
use App\Shared\Infrastructure\Security\ErrorResponder;
use App\Shared\Infrastructure\Database\PDOConnection;
use Exception;

class SuperadminController {
    private \PDO $db;

    public function __construct() {
        $this->db = PDOConnection::getConnection();
    }

    /**
     * Enforce active SuperAdmin session.
     */
    private function enforceSuperadmin(): array {
        $user = TenantContext::getCurrentUser();
        if (!$user || (int)$user['rol_id'] !== 1) { // 1 = SuperAdmin
            $this->sendJson(['success' => false, 'error' => 'No autorizado. Requiere privilegios de SuperAdmin.'], 403);
            exit;
        }
        return $user;
    }

    /**
     * List all registered organizations with their primary administrator details.
     */
    public function listarOrganizaciones(): void {
        $this->enforceSuperadmin();

        try {
            $stmt = $this->db->prepare("
                SELECT 
                    o.id, 
                    o.nombre, 
                    o.cuit, 
                    o.telefono, 
                    o.email, 
                    o.direccion, 
                    o.estado, 
                    o.plan_id,
                    o.modulos_habilitados,
                    o.ia_daily_limit,
                    (CASE WHEN o.gemini_api_key IS NOT NULL AND o.gemini_api_key != '' THEN 1 ELSE 0 END) AS has_custom_key,
                    o.created_at,
                    (SELECT u.id FROM usuarios u WHERE u.organizacion_id = o.id AND u.rol_id = 2 LIMIT 1) AS admin_id,
                    (SELECT u.nombre FROM usuarios u WHERE u.organizacion_id = o.id AND u.rol_id = 2 LIMIT 1) AS admin_nombre,
                    (SELECT u.apellido FROM usuarios u WHERE u.organizacion_id = o.id AND u.rol_id = 2 LIMIT 1) AS admin_apellido,
                    (SELECT u.email FROM usuarios u WHERE u.organizacion_id = o.id AND u.rol_id = 2 LIMIT 1) AS admin_email,
                    (SELECT u.estado FROM usuarios u WHERE u.organizacion_id = o.id AND u.rol_id = 2 LIMIT 1) AS admin_estado
                FROM organizaciones o
                ORDER BY o.nombre ASC
            ");
            $stmt->execute();
            $orgs = $stmt->fetchAll() ?: [];
            foreach ($orgs as &$org) {
                $org['modulos_habilitados'] = ModuleCatalog::parseModules(
                    isset($org['modulos_habilitados']) ? (string)$org['modulos_habilitados'] : null
                );
            }
            unset($org);
            
            $this->sendJson(['success' => true, 'data' => $orgs]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SuperadminController'), 500);
        }
    }

    /**
     * Create a new organization/tenant and its default Sede and Administrator.
     */
    public function crearOrganizacion(): void {
        $this->enforceSuperadmin();

        $nombre = trim($_POST['nombre'] ?? '');
        $cuit = !empty($_POST['cuit']) ? trim($_POST['cuit']) : null;
        $email = !empty($_POST['email']) ? trim($_POST['email']) : null;
        $telefono = !empty($_POST['telefono']) ? trim($_POST['telefono']) : null;
        $direccion = !empty($_POST['direccion']) ? trim($_POST['direccion']) : null;

        // Admin User Details
        $adminNombre = trim($_POST['admin_nombre'] ?? '');
        $adminApellido = trim($_POST['admin_apellido'] ?? '');
        $adminEmail = trim($_POST['admin_email'] ?? '');
        $adminPassword = $_POST['admin_password'] ?? '';

        if (empty($nombre) || empty($adminNombre) || empty($adminApellido) || empty($adminEmail) || empty($adminPassword)) {
            $this->sendJson(['success' => false, 'error' => 'El nombre de la organización y todos los datos del administrador (nombre, apellido, email y contraseña) son obligatorios.'], 400);
            return;
        }

        if (strlen($adminPassword) < 6) {
            $this->sendJson(['success' => false, 'error' => 'La contraseña del administrador debe tener al menos 6 caracteres.'], 400);
            return;
        }

        try {
            // Verify Organization Email uniqueness (if provided)
            if ($email) {
                $stmtEmail = $this->db->prepare("SELECT COUNT(*) FROM organizaciones WHERE email = ?");
                $stmtEmail->execute([$email]);
                if ((int)$stmtEmail->fetchColumn() > 0) {
                    $this->sendJson(['success' => false, 'error' => 'Ya existe una organización registrada con este correo electrónico.'], 409);
                    return;
                }
            }

            // Verify CUIT uniqueness (if provided)
            if ($cuit) {
                $stmtCuit = $this->db->prepare("SELECT COUNT(*) FROM organizaciones WHERE cuit = ?");
                $stmtCuit->execute([$cuit]);
                if ((int)$stmtCuit->fetchColumn() > 0) {
                    $this->sendJson(['success' => false, 'error' => 'Ya existe una organización registrada con este CUIT.'], 409);
                    return;
                }
            }

            // Verify Admin Email uniqueness in usuarios
            $stmtUserEmail = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE email = ?");
            $stmtUserEmail->execute([$adminEmail]);
            if ((int)$stmtUserEmail->fetchColumn() > 0) {
                $this->sendJson(['success' => false, 'error' => 'Ya existe un usuario registrado con el correo electrónico del administrador.'], 409);
                return;
            }

            // Resolve Admin Username (extract from email handle and limit to 50 chars)
            $adminUsername = explode('@', $adminEmail)[0];
            $adminUsername = substr($adminUsername, 0, 50);

            // Verify Admin Username uniqueness
            $stmtUsername = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE usuario = ?");
            $stmtUsername->execute([$adminUsername]);
            if ((int)$stmtUsername->fetchColumn() > 0) {
                // If handle is taken, use full email truncated to 50
                $adminUsername = substr($adminEmail, 0, 50);
                
                $stmtUsername2 = $this->db->prepare("SELECT COUNT(*) FROM usuarios WHERE usuario = ?");
                $stmtUsername2->execute([$adminUsername]);
                if ((int)$stmtUsername2->fetchColumn() > 0) {
                    // if still taken, append a random string
                    $adminUsername = substr($adminUsername, 0, 45) . rand(1000, 9999);
                }
            }

            $this->db->beginTransaction();

            // 1. Insert organization
            $stmt = $this->db->prepare("
                INSERT INTO organizaciones (nombre, cuit, email, telefono, direccion, estado) 
                VALUES (?, ?, ?, ?, ?, 'activo')
            ");
            $stmt->execute([$nombre, $cuit, $email, $telefono, $direccion]);
            $orgId = (int)$this->db->lastInsertId();

            // 2. Insert Default Sede Central
            $stmtSede = $this->db->prepare("
                INSERT INTO sedes (organizacion_id, nombre) 
                VALUES (?, 'Sede Central')
            ");
            $stmtSede->execute([$orgId]);
            $sedeId = (int)$this->db->lastInsertId();

            // 3. Insert Admin User (rol_id = 2, debe_cambiar_password = 1)
            $adminPasswordHash = password_hash($adminPassword, PASSWORD_BCRYPT);
            $stmtUser = $this->db->prepare("
                INSERT INTO usuarios (organizacion_id, sede_id, rol_id, nombre, apellido, usuario, email, password_hash, debe_cambiar_password, estado)
                VALUES (?, ?, 2, ?, ?, ?, ?, ?, 1, 'activo')
            ");
            $stmtUser->execute([
                $orgId,
                $sedeId,
                $adminNombre,
                $adminApellido,
                $adminUsername,
                $adminEmail,
                $adminPasswordHash
            ]);

            AuditLogger::log('alta', "Organización creada ID $orgId: $nombre. Creado administrador $adminEmail");

            $this->db->commit();

            $this->sendJson([
                'success' => true,
                'message' => 'Organización y usuario administrador creados con éxito.',
                'data' => [
                    'id' => $orgId,
                    'nombre' => $nombre,
                    'email' => $email,
                    'admin_email' => $adminEmail
                ]
            ], 201);
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SuperadminController'), 500);
        }
    }

    /**
     * Toggle organization active/inactive status.
     */
    public function toggleEstadoOrganizacion(int $id): void {
        $this->enforceSuperadmin();

        $estado = trim($_POST['estado'] ?? '');

        if (empty($estado) || !in_array($estado, ['activo', 'inactivo', 'suspendido'])) {
            $this->sendJson(['success' => false, 'error' => 'Estado inválido. Debe ser activo, inactivo o suspendido.'], 400);
            return;
        }

        try {
            // Verify organization exists
            $stmtCheck = $this->db->prepare("SELECT nombre FROM organizaciones WHERE id = ?");
            $stmtCheck->execute([$id]);
            $orgName = $stmtCheck->fetchColumn();

            if ($orgName === false) {
                $this->sendJson(['success' => false, 'error' => 'La organización no existe.'], 404);
                return;
            }

            $this->db->beginTransaction();
            $stmt = $this->db->prepare("UPDATE organizaciones SET estado = ? WHERE id = ?");
            $stmt->execute([$estado, $id]);

            if ($estado !== 'activo') {
                $stmtRevoke = $this->db->prepare("
                    UPDATE usuarios
                    SET session_version = session_version + 1
                    WHERE organizacion_id = ? AND rol_id != 1
                ");
                $stmtRevoke->execute([$id]);
            }
            $this->db->commit();

            AuditLogger::log('modificacion', "Modificado estado de organización ID $id ($orgName) a $estado");

            $this->sendJson([
                'success' => true,
                'message' => "Estado de la organización '$orgName' actualizado a $estado con éxito."
            ]);
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SuperadminController'), 500);
        }
    }

    /**
     * Toggle status of any user (SuperAdmin only).
     */
    public function toggleEstadoUsuario(int $id): void {
        $this->enforceSuperadmin();
        $estado = trim($_POST['estado'] ?? '');

        if (empty($estado) || !in_array($estado, ['activo', 'inactivo'])) {
            $this->sendJson(['success' => false, 'error' => 'Estado inválido. Debe ser activo o inactivo.'], 400);
            return;
        }

        try {
            // Verify user exists and is not superadmin
            $stmtCheck = $this->db->prepare("SELECT rol_id, nombre, apellido FROM usuarios WHERE id = ?");
            $stmtCheck->execute([$id]);
            $user = $stmtCheck->fetch();

            if ($user === false) {
                $this->sendJson(['success' => false, 'error' => 'El usuario no existe.'], 404);
                return;
            }

            if ((int)$user['rol_id'] === 1) {
                $this->sendJson(['success' => false, 'error' => 'No se puede modificar el estado de un SuperAdmin.'], 403);
                return;
            }

            $stmt = $this->db->prepare("UPDATE usuarios SET estado = ?, session_version = session_version + 1 WHERE id = ?");
            $stmt->execute([$estado, $id]);
            
            AuditLogger::log('modificacion', "SuperAdmin cambió estado de usuario ID $id a $estado");
            
            $this->sendJson([
                'success' => true,
                'message' => "Estado del usuario '{$user['nombre']} {$user['apellido']}' actualizado a $estado con éxito."
            ]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SuperadminController'), 500);
        }
    }

    /**
     * Restablecer contraseña de un administrador o usuario de organización (SuperAdmin únicamente).
     */
    public function resetUsuarioPassword(int $id): void {
        $this->enforceSuperadmin();
        $password = trim($_POST['password'] ?? '');

        if (empty($password)) {
            $this->sendJson(['success' => false, 'error' => 'La contraseña no puede estar vacía.'], 400);
            return;
        }

        if (strlen($password) < 6) {
            $this->sendJson(['success' => false, 'error' => 'La contraseña debe tener al menos 6 caracteres.'], 400);
            return;
        }

        try {
            // Verificar que el usuario exista y no sea superadmin
            $stmtCheck = $this->db->prepare("SELECT rol_id, nombre, apellido, email FROM usuarios WHERE id = ?");
            $stmtCheck->execute([$id]);
            $user = $stmtCheck->fetch();

            if ($user === false) {
                $this->sendJson(['success' => false, 'error' => 'El usuario no existe.'], 404);
                return;
            }

            if ((int)$user['rol_id'] === 1) {
                $this->sendJson(['success' => false, 'error' => 'No se puede restablecer la contraseña de un SuperAdmin.'], 403);
                return;
            }

            $passwordHash = password_hash($password, PASSWORD_BCRYPT);
            $stmt = $this->db->prepare("UPDATE usuarios SET password_hash = ?, debe_cambiar_password = 1, session_version = session_version + 1 WHERE id = ?");
            $stmt->execute([$passwordHash, $id]);
            
            AuditLogger::log('modificacion', "SuperAdmin restableció la contraseña del usuario ID $id ({$user['email']})");
            
            $this->sendJson([
                'success' => true,
                'message' => "Contraseña del usuario '{$user['nombre']} {$user['apellido']}' restablecida con éxito. Se requerirá cambio de contraseña al ingresar."
            ]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SuperadminController'), 500);
        }
    }

    /**
     * Update plan, IA daily limit, and optional custom Gemini API key for an organization.
     * PUT /api/superadmin/organizaciones/{id}/plan
     */
    public function actualizarPlanOrganizacion(int $id): void {
        $this->enforceSuperadmin();

        $planId      = isset($_POST['plan_id']) ? (int)$_POST['plan_id'] : null;
        $iaLimit     = isset($_POST['ia_daily_limit']) ? (int)$_POST['ia_daily_limit'] : null;
        $apiKey      = isset($_POST['gemini_api_key']) ? trim($_POST['gemini_api_key']) : null;
        $clearApiKey = isset($_POST['clear_api_key']) && (int)$_POST['clear_api_key'] === 1;
        $rawModules  = $_POST['modulos_habilitados'] ?? null;

        if ($planId === null || !in_array($planId, [1, 2, 3], true)) {
            $this->sendJson(['success' => false, 'error' => 'Plan inválido. Valores permitidos: 1 (Starter), 2 (Profesional), 3 (Elite).'], 400);
            return;
        }

        $validatedModules = null;
        if ($rawModules !== null) {
            $validatedModules = ModuleCatalog::validateModules($rawModules);
            if ($validatedModules === null) {
                $this->sendJson(['success' => false, 'error' => 'La lista de módulos habilitados contiene valores inválidos.'], 400);
                return;
            }
        }

        if ($iaLimit === null || $iaLimit < 0) {
            $this->sendJson(['success' => false, 'error' => 'El límite diario de IA debe ser un número positivo (0 = deshabilitado).'], 400);
            return;
        }

        if (!$clearApiKey && $apiKey !== null && strlen($apiKey) > 256) {
            $this->sendJson(['success' => false, 'error' => 'La API Key de Gemini no puede superar los 256 caracteres.'], 400);
            return;
        }

        try {
            // Verify organization exists
            $stmtCheck = $this->db->prepare("SELECT nombre FROM organizaciones WHERE id = ?");
            $stmtCheck->execute([$id]);
            $orgName = $stmtCheck->fetchColumn();

            if ($orgName === false) {
                $this->sendJson(['success' => false, 'error' => 'La organización no existe.'], 404);
                return;
            }

            $modulesJson = $validatedModules !== null ? json_encode($validatedModules, JSON_UNESCAPED_UNICODE) : null;

            // Build update — handle API key update/clear/untouched and optional modules update
            $setClauses = ['plan_id = ?', 'ia_daily_limit = ?'];
            $params = [$planId, $iaLimit];

            if ($modulesJson !== null) {
                $setClauses[] = 'modulos_habilitados = ?';
                $params[] = $modulesJson;
            }

            if ($clearApiKey) {
                $setClauses[] = 'gemini_api_key = NULL';
            } elseif (!empty($apiKey)) {
                $setClauses[] = 'gemini_api_key = ?';
                $params[] = SecretCipher::encrypt($apiKey);
            }

            $params[] = $id;
            $stmt = $this->db->prepare("UPDATE organizaciones SET " . implode(', ', $setClauses) . " WHERE id = ?");
            $stmt->execute($params);

            $planNames = [1 => 'Starter', 2 => 'Profesional', 3 => 'Elite'];
            $modulesLog = $validatedModules !== null ? ', módulos: ' . count($validatedModules) . '/' . count(ModuleCatalog::ALL_MODULES) : '';
            AuditLogger::log('modificacion', "SuperAdmin actualizó plan de org ID $id ($orgName) a {$planNames[$planId]}, límite IA: $iaLimit/día$modulesLog");

            $this->sendJson([
                'success' => true,
                'message' => "Plan de \"$orgName\" actualizado a {$planNames[$planId]} con límite de $iaLimit consultas/día."
            ]);
        } catch (\Throwable $e) {
            $this->sendJson(ErrorResponder::serverErrorPayload($e, 'SuperadminController'), 500);
        }
    }

    /**
     * Send structured JSON response.
     */
    private function sendJson(array $data, int $statusCode = 200): void {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    }
}
