/* CONFIGURACION VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';
import { Pagination } from '../components/pagination.js';

const apiBase = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public/api' 
    : '/api';

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<div class="initial-loader"><div class="loader-spinner"></div><p>Cargando sesión...</p></div>`;
        return;
    }

    container.innerHTML = `
        <div class="main-layout">
            <!-- Sidebar -->
            <aside class="sidebar">
                <div class="brand-logo" style="width: 48px; height: 48px; margin-bottom: 24px;">
                    <i data-lucide="globe"></i>
                </div>
                <h3 style="font-family: 'Outfit'; font-size: 18px; margin-bottom: 4px;">${user.organizacion}</h3>
                <p style="color: var(--text-muted); font-size: 12px; margin-bottom: 32px; text-transform: uppercase; letter-spacing: 0.05em;">
                    <i data-lucide="map-pin" style="width: 12px; height: 12px; display: inline; vertical-align: middle; margin-right: 4px;"></i>${user.sede || 'Sede Central'}
                </p>

                <!-- Sidebar navigation menu -->
                <nav style="display: flex; flex-direction: column; gap: 8px; flex-grow: 1;">
                    <a href="/inicio" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="home"></i>
                        <span>Inicio</span>
                    </a>
                    <a href="/dashboard" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="layout-dashboard"></i>
                        <span>Dashboard / Métricas</span>
                    </a>
                    <a href="/territorio" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="map"></i>
                        <span>Territorio</span>
                    </a>
                    <a href="/personas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="users"></i>
                        <span>Personas</span>
                    </a>
                    <a href="/habitantes" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="file-spreadsheet"></i>
                        <span>Habitantes (Padrón)</span>
                    </a>
                    <a href="/punteros" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
                        <i data-lucide="shield"></i>
                        <span>Punteros Políticos</span>
                    </a>
</a>
                    <a href="/gestiones" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="activity"></i>
                        <span>Gestiones</span>
                    </a>
                    
                    <a href="/configuracion" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="sliders"></i>
                        <span>Configuración</span>
                    </a>
                    <a href="/agenda" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="calendar"></i>
                        <span>Agenda y Actividades</span>
                    </a>
                    <a href="/encuestas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="bar-chart-3"></i>
                        <span>Encuestas y Sondeos</span>
                    </a>
                    <a href="/campanas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="flag"></i>
                        <span>Campañas Políticas</span>
                    </a>
                </nav>

                <!-- Sidebar Footer User Profile -->
                <div style="border-top: 1px solid var(--border-color); padding-top: 16px; margin-top: auto; display: flex; align-items: center; justify-content: space-between;">
                    <div style="text-align: left; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding-right: 8px;">
                        <div style="font-weight: 600; font-size: 14px; text-overflow: ellipsis; overflow: hidden;">${user.nombre} ${user.apellido}</div>
                        <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; font-family: 'Outfit';">${user.rol}</div>
                    </div>
                    <button id="logout-btn" class="toast-close" style="width: 32px; height: 32px; flex-shrink: 0;" title="Cerrar Sesión">
                        <i data-lucide="log-out" style="color: var(--danger);"></i>
                    </button>
                </div>
            </aside>

            <!-- Main Content Panel -->
            
            <main class="main-content">
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
                    <div>
                        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 4px;">
                            <button id="btn-back-punteros" class="btn" style="padding: 6px; background: rgba(255,255,255,0.05); border: 1px solid var(--border-color); color: var(--text-secondary); border-radius: 50%;" title="Volver">
                                <i data-lucide="arrow-left" style="width: 18px; height: 18px;"></i>
                            </button>
                            <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin: 0;" id="detail-puntero-name">Detalle de Puntero</h1>
                        </div>
                        <p style="color: var(--text-secondary); margin-left: 42px;">Gestión de ciudadanos a cargo</p>
                    </div>
                </header>

                <div class="glass-card" style="margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center;">
                    <div style="display:flex; align-items: center; gap: 16px;">
                        <div style="width: 48px; height: 48px; border-radius: 50%; background: rgba(16, 185, 129, 0.1); display: flex; align-items: center; justify-content: center; color: var(--success);">
                            <i data-lucide="users" style="width: 24px; height: 24px;"></i>
                        </div>
                        <div>
                            <div style="font-size: 13px; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.5px;">Total a Cargo</div>
                            <div style="font-size: 24px; font-weight: 700; font-family: 'Outfit';" id="detail-total-votantes">0</div>
                        </div>
                    </div>
                    <div>
                        <button id="btn-add-votante" class="btn btn-primary" style="display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="user-plus" style="width: 16px; height: 16px;"></i>
                            Vincular Ciudadano
                        </button>
                    </div>
                </div>
                
                <!-- Búsqueda para vincular (Oculto por defecto) -->
                <div id="vincular-container" class="glass-card" style="display: none; margin-bottom: 24px; border: 1px solid var(--primary-soft);">
                    <h3 style="font-family: 'Outfit'; font-size: 16px; margin: 0 0 16px 0; color: var(--primary);">Vincular Ciudadano</h3>
                    <div style="position: relative; width: 100%;">
                        <div style="position: relative;">
                            <i data-lucide="search" style="position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--text-muted); width: 18px; height: 18px;"></i>
                            <input type="text" id="search-persona-input" class="form-input" style="padding-left: 44px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); width: 100%;" placeholder="Buscar por Nombre, Apellido o DNI...">
                        </div>
                        <div id="search-persona-suggestions" style="position: absolute; top: 100%; left: 0; right: 0; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); margin-top: 4px; max-height: 250px; overflow-y: auto; z-index: 50; display: none; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
                            <!-- Suggestions go here -->
                        </div>
                    </div>
                    <div style="margin-top: 16px; display: flex; justify-content: flex-end; gap: 12px;">
                        <button id="btn-cancel-vincular" class="btn" style="background: rgba(255,255,255,0.05); color: var(--text-primary); border: 1px solid var(--border-color);">Cancelar</button>
                    </div>
                </div>

                <div class="glass-card" style="padding: 0; overflow: hidden;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                                <th style="padding: 16px;">Nombre / Apellido</th>
                                <th style="padding: 16px;">DNI</th>
                                <th style="padding: 16px;">Teléfono</th>
                                <th style="padding: 16px; text-align: center; width: 120px;">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="votantes-table-body" style="font-size: 14px;">
                            <tr>
                                <td colspan="4" style="padding: 32px; text-align: center; color: var(--text-muted);">
                                    <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
                                    Cargando ciudadanos a cargo...
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <div id="votantes-pagination"></div>
                </div>
            </main>

        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Attach listeners
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    
    // Initialize paginators
        
    const punteroId = window.pendingDetailPunteroId;
    const punteroName = window.pendingDetailPunteroName || 'Puntero Político';

    if (!punteroId) {
        if (window.router) window.router.navigate('/punteros');
        return;
    }

    document.getElementById('detail-puntero-name').textContent = punteroName;

    if (window.lucide) window.lucide.createIcons();

    // Attach listeners
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    
    document.getElementById('btn-back-punteros').addEventListener('click', () => {
        if (window.router) window.router.navigate('/punteros');
    });

    const vincularContainer = document.getElementById('vincular-container');
    const searchInput = document.getElementById('search-persona-input');
    const suggestionsBox = document.getElementById('search-persona-suggestions');

    document.getElementById('btn-add-votante').addEventListener('click', () => {
        vincularContainer.style.display = 'block';
        searchInput.focus();
    });

    document.getElementById('btn-cancel-vincular').addEventListener('click', () => {
        vincularContainer.style.display = 'none';
        searchInput.value = '';
        suggestionsBox.style.display = 'none';
    });

    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        const term = e.target.value.trim();
        clearTimeout(searchTimeout);
        if (term.length < 3) {
            suggestionsBox.style.display = 'none';
            return;
        }
        searchTimeout = setTimeout(() => {
            fetch(`${apiBase}/social/personas?search=${encodeURIComponent(term)}`)
                .then(res => res.json())
                .then(json => {
                    if (json.success && json.data.length > 0) {
                        suggestionsBox.innerHTML = '';
                        json.data.forEach(persona => {
                            const div = document.createElement('div');
                            div.style.cssText = 'padding: 12px 16px; border-bottom: 1px solid var(--border-color); cursor: pointer; display: flex; justify-content: space-between; align-items: center; transition: background 0.2s;';
                            div.innerHTML = `
                                <div>
                                    <div style="font-weight: 600;">${persona.apellido}, ${persona.nombre}</div>
                                    <div style="font-size: 11px; color: var(--text-muted);">DNI: ${persona.dni}</div>
                                </div>
                                <div style="font-size: 11px; color: var(--primary); font-weight: 600;">Vincular</div>
                            `;
                            div.addEventListener('mouseover', () => div.style.background = 'rgba(255,255,255,0.05)');
                            div.addEventListener('mouseout', () => div.style.background = 'transparent');
                            div.addEventListener('click', () => linkVotante(persona.id, persona.nombre, persona.apellido));
                            suggestionsBox.appendChild(div);
                        });
                        suggestionsBox.style.display = 'block';
                    } else {
                        suggestionsBox.innerHTML = '<div style="padding: 12px 16px; color: var(--text-muted); font-size: 13px;">No se encontraron resultados.</div>';
                        suggestionsBox.style.display = 'block';
                    }
                })
                .catch(err => console.error(err));
        }, 400);
    });

    document.addEventListener('click', (e) => {
        if (e.target !== searchInput && e.target !== suggestionsBox && !suggestionsBox.contains(e.target)) {
            suggestionsBox.style.display = 'none';
        }
    });

    async function linkVotante(personaId, personaNombre, personaApellido) {
        try {
            const params = new URLSearchParams();
            params.append('puntero_id', punteroId);

            const res = await fetch(`${apiBase}/social/personas/${personaId}/asignar-puntero`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: params
            });

            const json = await res.json();
            if (json.success) {
                toast.success('Ciudadano Vinculado', `${personaNombre} ${personaApellido} ha sido asignado a cargo.`);
                vincularContainer.style.display = 'none';
                searchInput.value = '';
                suggestionsBox.style.display = 'none';
                loadVotantes();
            } else {
                toast.error('Error', json.error || 'No se pudo vincular al ciudadano.');
            }
        } catch (err) {
            console.error(err);
            toast.error('Error', 'Error de red al vincular.');
        }
    }

    async function loadVotantes() {
        const tbody = document.getElementById('votantes-table-body');
        try {
            const res = await fetch(`${apiBase}/social/punteros/${punteroId}/votantes`);
            const json = await res.json();
            if (json.success && json.data) {
                document.getElementById('detail-total-votantes').textContent = json.data.length;
                renderVotantesTable(json.data);
            } else {
                const errorMsg = json.error || 'Error al cargar los datos.';
                tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--danger);">${errorMsg}</td></tr>`;
            }
        } catch (err) {
            console.error(err);
            tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--danger);">Error de conexión.</td></tr>`;
        }
    }

    function renderVotantesTable(list) {
        const tbody = document.getElementById('votantes-table-body');
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--text-muted);">Este puntero no tiene ciudadanos asignados a cargo en este momento.</td></tr>`;
            return;
        }

        tbody.innerHTML = '';
        list.forEach(v => {
            const tel = v.telefono || '<span style="color: var(--text-muted);">N/A</span>';
            tbody.innerHTML += `
                <tr style="border-bottom: 1px solid var(--border-color); hover: background: rgba(255,255,255,0.01);">
                    <td style="padding: 14px 16px; font-weight: 600;">${v.apellido}, ${v.nombre}</td>
                    <td style="padding: 14px 16px; color: var(--text-secondary);">${v.dni}</td>
                    <td style="padding: 14px 16px;">${tel}</td>
                    <td style="padding: 14px 16px; text-align: center;">
                        <button class="btn btn-unlink-votante" data-id="${v.id}" data-name="${v.nombre} ${v.apellido}" style="background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.2); color: var(--danger); padding: 6px; border-radius: var(--radius-sm); cursor: pointer;" title="Desvincular">
                            <i data-lucide="user-minus" style="width: 16px; height: 16px;"></i>
                        </button>
                    </td>
                </tr>
            `;
        });

        if (window.lucide) window.lucide.createIcons();

        document.querySelectorAll('.btn-unlink-votante').forEach(btn => {
            btn.addEventListener('click', async () => {
                const voterId = btn.getAttribute('data-id');
                const voterName = btn.getAttribute('data-name');

                if (!window.Swal) return;
                
                window.Swal.fire({
                    title: '¿Desvincular Ciudadano?',
                    text: `Vas a desvincular a "${voterName}" de la lista a cargo.`,
                    icon: 'warning',
                    background: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    showCancelButton: true,
                    confirmButtonText: 'Sí, desvincular',
                    cancelButtonText: 'Cancelar',
                    confirmButtonColor: 'var(--danger)',
                    cancelButtonColor: 'var(--border-color)'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        try {
                            const params = new URLSearchParams();
                            params.append('puntero_id', '');

                            const res = await fetch(`${apiBase}/social/personas/${voterId}/asignar-puntero`, {
                                method: 'POST',
                                headers: {
                                    'Content-Type': 'application/x-www-form-urlencoded',
                                    'X-Requested-With': 'XMLHttpRequest'
                                },
                                body: params
                            });

                            const json = await res.json();
                            if (json.success) {
                                toast.success('Desvinculado', 'Ciudadano removido con éxito.');
                                loadVotantes(); // reload table
                            } else {
                                toast.error('Error', json.error || 'No se pudo desvincular al ciudadano.');
                            }
                        } catch (err) {
                            console.error(err);
                            toast.error('Error de red', 'No se pudo procesar la solicitud.');
                        }
                    }
                });
            });
        });
    }

    loadVotantes();
}

// Sidebar handle logout
async function handleLogout() {
    try {
        const response = await fetch(`${apiBase}/auth/logout`, {
            method: 'POST',
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        });
        const data = await response.json();
        if (data.success) {
            toast.success('Sesión Cerrada', 'Hasta luego.');
            store.clearUser();
        } else {
            toast.error('Error', 'No se pudo cerrar la sesión.');
        }
    } catch (err) {
        console.error(err);
        toast.error('Error', 'Error de red.');
    }
}
