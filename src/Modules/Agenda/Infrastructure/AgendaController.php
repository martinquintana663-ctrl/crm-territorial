<?php

namespace App\Modules\Agenda\Infrastructure;

use App\Shared\Infrastructure\Config\Config;
use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use Exception;

class AgendaController {
    private EventRepository $eventRepository;

    public function __construct(?EventRepository $eventRepository = null) {
        $this->eventRepository = $eventRepository ?? new EventRepository();
    }

    /**
     * Enforce authentication, returning the current user or responding with 401.
     */
    private function enforceAuth(): array {
        $user = TenantContext::getCurrentUser();
        if (!$user) {
            $this->sendJson(['success' => false, 'error' => 'No autorizado.'], 401);
            exit;
        }
        return $user;
    }

    private function isAdminUser(array $user): bool {
        return in_array((int)($user['rol_id'] ?? 0), [1, 2], true);
    }

    private function handleException(\Throwable $e): void {
        if ($e instanceof \InvalidArgumentException) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 400);
            return;
        }
        if ($e instanceof \DomainException) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 404);
            return;
        }
        error_log('[AgendaController] ' . $e->getMessage());
        $msg = Config::isDebug() ? $e->getMessage() : 'Error interno del servidor.';
        $this->sendJson(['success' => false, 'error' => $msg], 500);
    }

    /**
     * GET /api/agenda/eventos
     */
    public function listarEventos(): void {
        $user = $this->enforceAuth();
        $start = $_GET['start'] ?? date('Y-m-01 00:00:00');
        $end = $_GET['end'] ?? date('Y-m-t 23:59:59');

        try {
            $events = $this->eventRepository->listByTenant($start, $end, $user);
            $this->sendJson(['success' => true, 'data' => $events]);
        } catch (\Throwable $e) {
            $this->handleException($e);
        }
    }

    /**
     * POST /api/agenda/eventos
     */
    public function crearEvento(): void {
        $user = $this->enforceAuth();
        $data = $_POST;

        if (empty($data['titulo']) || empty($data['fecha_hora'])) {
            $this->sendJson(['success' => false, 'error' => 'El título y la fecha/hora son obligatorios.'], 400);
            return;
        }

        $currentUserId = (int)($user['id'] ?? 0);
        if (!$this->isAdminUser($user)) {
            if (isset($data['usuario_id']) && $data['usuario_id'] !== '' && (int)$data['usuario_id'] !== $currentUserId) {
                $this->sendJson(['success' => false, 'error' => 'No tiene permisos para asignar eventos a otro usuario.'], 403);
                return;
            }
            $data['usuario_id'] = $currentUserId;
        }

        try {
            $ok = $this->eventRepository->create($data);
            if ($ok) {
                AuditLogger::log('alta', "Creado evento de agenda: " . $data['titulo']);
                $this->sendJson(['success' => true]);
            } else {
                throw new Exception("Error al insertar el evento en la base de datos.");
            }
        } catch (\Throwable $e) {
            $this->handleException($e);
        }
    }

    /**
     * POST /api/agenda/eventos/{id} (or PUT)
     */
    public function actualizarEvento(int $id): void {
        $user = $this->enforceAuth();
        $data = $_POST;

        if (empty($data['titulo']) || empty($data['fecha_hora'])) {
            $this->sendJson(['success' => false, 'error' => 'El título y la fecha/hora son obligatorios.'], 400);
            return;
        }

        try {
            // Verify existence and tenancy first
            $existing = $this->eventRepository->findById($id);
            if (!$existing) {
                $this->sendJson(['success' => false, 'error' => 'El evento no existe o no tiene acceso.'], 404);
                return;
            }

            $currentUserId = (int)($user['id'] ?? 0);
            if (!$this->isAdminUser($user)) {
                if ($currentUserId <= 0 || (int)($existing['usuario_id'] ?? 0) !== $currentUserId) {
                    $this->sendJson(['success' => false, 'error' => 'No tiene permisos para modificar este evento.'], 403);
                    return;
                }
                if (isset($data['usuario_id']) && $data['usuario_id'] !== '' && (int)$data['usuario_id'] !== $currentUserId) {
                    $this->sendJson(['success' => false, 'error' => 'No tiene permisos para reasignar este evento a otro usuario.'], 403);
                    return;
                }
                $data['usuario_id'] = $currentUserId;
            }

            $ok = $this->eventRepository->update($id, $data);
            if ($ok) {
                AuditLogger::log('modificacion', "Modificado evento de agenda ID $id: " . $data['titulo']);
                $this->sendJson(['success' => true]);
            } else {
                throw new Exception("Error al actualizar el evento en la base de datos.");
            }
        } catch (\Throwable $e) {
            $this->handleException($e);
        }
    }

    /**
     * DELETE /api/agenda/eventos/{id}
     */
    public function eliminarEvento(int $id): void {
        $user = $this->enforceAuth();
        try {
            $existing = $this->eventRepository->findById($id);
            if (!$existing) {
                $this->sendJson(['success' => false, 'error' => 'El evento no existe o no tiene acceso.'], 404);
                return;
            }

            $currentUserId = (int)($user['id'] ?? 0);
            if (!$this->isAdminUser($user) && ($currentUserId <= 0 || (int)($existing['usuario_id'] ?? 0) !== $currentUserId)) {
                $this->sendJson(['success' => false, 'error' => 'No tiene permisos para eliminar este evento.'], 403);
                return;
            }

            $ok = $this->eventRepository->deleteById($id);
            if ($ok) {
                AuditLogger::log('eliminacion', "Eliminado evento de agenda ID $id");
                $this->sendJson(['success' => true]);
            } else {
                $this->sendJson(['success' => false, 'error' => 'El evento no existe o no tiene acceso.'], 404);
            }
        } catch (\Throwable $e) {
            $this->handleException($e);
        }
    }

    private function sendJson(array $data, int $statusCode = 200): void {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
    }
}
