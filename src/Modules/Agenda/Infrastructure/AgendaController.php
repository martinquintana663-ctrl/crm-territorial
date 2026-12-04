<?php

namespace App\Modules\Agenda\Infrastructure;

use App\Shared\Infrastructure\Security\TenantContext;
use App\Shared\Infrastructure\Security\AuditLogger;
use Exception;

class AgendaController {
    private EventRepository $eventRepository;

    public function __construct() {
        $this->eventRepository = new EventRepository();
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
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * POST /api/agenda/eventos
     */
    public function crearEvento(): void {
        $this->enforceAuth();
        $data = $_POST;

        if (empty($data['titulo']) || empty($data['fecha_hora'])) {
            $this->sendJson(['success' => false, 'error' => 'El título y la fecha/hora son obligatorios.'], 400);
            return;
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
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * POST /api/agenda/eventos/{id} (or PUT)
     */
    public function actualizarEvento(int $id): void {
        $this->enforceAuth();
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

            $ok = $this->eventRepository->update($id, $data);
            if ($ok) {
                AuditLogger::log('modificacion', "Modificado evento de agenda ID $id: " . $data['titulo']);
                $this->sendJson(['success' => true]);
            } else {
                throw new Exception("Error al actualizar el evento en la base de datos.");
            }
        } catch (\Throwable $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * DELETE /api/agenda/eventos/{id}
     */
    public function eliminarEvento(int $id): void {
        $this->enforceAuth();
        try {
            $existing = $this->eventRepository->findById($id);
            if (!$existing) {
                $this->sendJson(['success' => false, 'error' => 'El evento no existe o no tiene acceso.'], 404);
                return;
            }

            $ok = $this->eventRepository->deleteById($id);
            if ($ok) {
                AuditLogger::log('eliminacion', "Eliminado evento de agenda ID $id");
                $this->sendJson(['success' => true]);
            } else {
                throw new Exception("Error al eliminar el evento de la base de datos.");
            }
        } catch (\Throwable $e) {
            $this->sendJson(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    private function sendJson(array $data, int $statusCode = 200): void {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
    }
}
