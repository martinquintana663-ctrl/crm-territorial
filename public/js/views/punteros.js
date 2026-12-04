/* PUNTEROS VIEW CONTROLLER - CRM TERRITORIAL */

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
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Punteros Políticos</h1>
                        <p style="color: var(--text-secondary);">Gestión de referentes territoriales y asignación de ciudadanos</p>
                    </div>
                </header>
                
                <div class="tab-content" id="tab-content-punteros" style="display: block;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h3 style="font-family: 'Outfit'; font-size: 18px; margin: 0; display:flex; align-items:center; gap:8px;">
                            <i data-lucide="shield" style="color:var(--warning); width:20px; height:20px;"></i>
                            Estructura de Referentes Territoriales (Punteros)
                        </h3>
                        <button id="btn-promote-puntero" class="btn btn-primary" style="display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="user-plus" style="width: 16px; height: 16px;"></i>
                            Promover Ciudadano a Puntero
                        </button>
                    </div>

                    <div class="glass-card" style="padding: 0; overflow: hidden;">
                        <table style="width: 100%; border-collapse: collapse; text-align: left;">
                            <thead>
                                <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                                    <th style="padding: 16px;">Nombre / Apellido</th>
                                    <th style="padding: 16px;">DNI</th>
                                    <th style="padding: 16px;">Teléfono</th>
                                    <th style="padding: 16px; text-align: center; width: 180px;">Personas a Cargo</th>
                                    <th style="padding: 16px; text-align: center; width: 200px;">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="punteros-table-body" style="font-size: 14px;">
                                <tr>
                                    <td colspan="5" style="padding: 32px; text-align: center; color: var(--text-muted);">
                                        <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
                                        Cargando punteros políticos...
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <div id="punteros-pagination"></div>
                    </div>
                </div>
            </main>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Attach listeners
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    
    // Initialize paginators
    if (!punterosPagination) {
        punterosPagination = new Pagination({
            containerId: 'punteros-pagination',
            onChange: () => renderPunterosTable(allPunteros)
        });
    }

    loadPunterosConfig();
 
    document.getElementById('btn-promote-puntero').addEventListener('click', handlePromotePunteroModal);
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

let punterosPagination = null;
let allPunteros = [];

async function loadPunterosConfig() {
    const tbody = document.getElementById('punteros-table-body');
    if (!tbody) return;

    try {
        const res = await fetch(`${apiBase}/social/punteros`);
        const json = await res.json();

        if (json.success && json.data) {
            allPunteros = json.data;
            if (punterosPagination) punterosPagination.reset();
            renderPunterosTable(allPunteros);
        } else {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--danger);">Error al recuperar datos.</td></tr>`;
        }
    } catch (err) {
        console.error('Error fetching punteros:', err);
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--danger);">Error de conexión.</td></tr>`;
    }
}

function renderPunterosTable(list) {
    const tbody = document.getElementById('punteros-table-body');
    if (!tbody) return;

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--text-muted);">No hay punteros políticos registrados en tu organización.</td></tr>`;
        const paginationContainer = document.getElementById('punteros-pagination');
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    // Paginate data
    punterosPagination.setTotalItems(list.length);
    const paginated = punterosPagination.getCurrentPageData(list);

    tbody.innerHTML = '';
    paginated.forEach(p => {
        const tel = p.telefono || '<span style="color: var(--text-muted);">N/A</span>';
        tbody.innerHTML += `
            <tr class="puntero-row" data-id="${p.id}" data-name="${p.nombre} ${p.apellido}" style="border-bottom: 1px solid var(--border-color); cursor: pointer; transition: background 0.2s;">
                <td style="padding: 14px 16px; font-weight: 600;">${p.apellido}, ${p.nombre}</td>
                <td style="padding: 14px 16px; color: var(--text-secondary);">${p.dni}</td>
                <td style="padding: 14px 16px;">${tel}</td>
                <td style="padding: 14px 16px; text-align: center; font-weight: bold;">
                    <span style="background: rgba(16, 185, 129, 0.12); color: var(--success); padding: 4px 10px; border-radius: var(--radius-sm); font-size:13px;">
                        ${p.total_votantes || 0}
                    </span>
                </td>
                <td style="padding: 14px 16px; text-align: center;">
                    <div style="display:flex; justify-content:center; gap:8px;">
                        <button class="btn btn-view-puntero" data-id="${p.id}" style="background:none; border:none; color:var(--text-secondary); cursor:pointer; padding:4px;" title="Ver Ficha"><i data-lucide="eye" style="width:16px; height:16px;"></i></button>
                        <button class="btn btn-demote-puntero" data-id="${p.id}" style="background:none; border:none; color:var(--danger); cursor:pointer; padding:4px;" title="Quitar Rol de Puntero"><i data-lucide="user-x" style="width:16px; height:16px;"></i></button>
                    </div>
                </td>
            </tr>
        `;
    });

    if (window.lucide) window.lucide.createIcons();

    // Render pagination controls
    punterosPagination.render(list.length);

    // Row click to view detail
    document.querySelectorAll('.puntero-row').forEach(row => {
        row.addEventListener('click', (e) => {
            if (e.target.closest('.btn-demote-puntero') || e.target.closest('.btn-view-puntero')) return;
            window.pendingDetailPunteroId = row.getAttribute('data-id');
            window.pendingDetailPunteroName = row.getAttribute('data-name');
            if (window.router) window.router.navigate('/puntero-detalle');
        });
    });

    // Action buttons
    tbody.querySelectorAll('.btn-view-puntero').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            window.pendingDetailPersonaId = id;
            if (window.router) window.router.navigate('/personas');
        });
    });

    tbody.querySelectorAll('.btn-demote-puntero').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            handleDemotePuntero(id);
        });
    });
}

async function handleDemotePuntero(id) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Quitar Rol de Puntero',
        text: '¿Estás seguro de quitar el rol de puntero político a este ciudadano? Sus votantes a cargo quedarán sin puntero asignado.',
        icon: 'warning',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        showCancelButton: true,
        confirmButtonText: 'Quitar Rol',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--danger)',
        cancelButtonColor: 'var(--border-color)'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                const params = new URLSearchParams();
                params.append('es_puntero', 0);

                const res = await fetch(`${apiBase}/social/personas/${id}/rol-puntero`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });

                const json = await res.json();
                if (json.success) {
                    toast.success('Rol Actualizado', 'El rol de puntero político ha sido revocado.');
                    loadPunterosConfig();
                } else {
                    toast.error('Error', json.error || 'No se pudo actualizar el rol.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

async function handlePromotePunteroModal() {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Promover Ciudadano a Puntero',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        width: '600px',
        customClass: {
            popup: 'swal2-overflow-visible',
            htmlContainer: 'swal2-overflow-visible'
        },
        html: `
            <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                <div class="form-group" style="position: relative;">
                    <label class="form-label" style="color: var(--text-secondary); margin-bottom: 6px;">Ciudadano *</label>
                    <div class="input-container">
                        <div class="input-icon">
                            <i data-lucide="search" style="width: 18px; height: 18px;"></i>
                        </div>
                        <input type="text" id="modal-promote-search" class="form-input" placeholder="Buscar por DNI, Nombre o Apellido..." autocomplete="off" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);">
                    </div>
                    <input type="hidden" id="modal-promote-id" value="">
                    <div id="modal-promote-suggestions" class="autocomplete-suggestions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: 9999; max-height: 250px; overflow-y: auto;"></div>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Promover',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
        cancelButtonColor: 'var(--border-color)',
        didOpen: () => {
            if (window.lucide) window.lucide.createIcons();
            const searchInput = document.getElementById('modal-promote-search');
            const suggestionsBox = document.getElementById('modal-promote-suggestions');
            const hiddenInput = document.getElementById('modal-promote-id');

            if (!searchInput || !suggestionsBox || !hiddenInput) return;

            let timeout = null;

            searchInput.addEventListener('input', () => {
                clearTimeout(timeout);
                const query = searchInput.value.trim();

                if (query.length < 2) {
                    suggestionsBox.innerHTML = '';
                    suggestionsBox.style.display = 'none';
                    hiddenInput.value = '';
                    return;
                }

                timeout = setTimeout(async () => {
                    try {
                        const res = await fetch(`${apiBase}/social/personas?search=${encodeURIComponent(query)}`);
                        const json = await res.json();

                        if (json.success && json.data) {
                            // Filter out those who are already punteros
                            const eligible = json.data.filter(p => parseInt(p.es_puntero, 10) !== 1);
                            renderSuggestions(eligible);
                        }
                    } catch (err) {
                        console.error('Error fetching citizens for promotion:', err);
                    }
                }, 300);
            });

            function renderSuggestions(filtered) {
                suggestionsBox.innerHTML = '';
                if (filtered.length === 0) {
                    suggestionsBox.innerHTML = `
                        <div style="padding: 10px 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
                            Sin coincidencias (o ya son punteros).
                        </div>
                    `;
                    suggestionsBox.style.display = 'block';
                    return;
                }

                filtered.forEach(p => {
                    const div = document.createElement('div');
                    div.className = 'suggestion-item';
                    div.style.padding = '10px 16px';
                    div.style.cursor = 'pointer';
                    div.style.borderBottom = '1px solid var(--border-color)';
                    div.style.fontSize = '13px';
                    div.innerHTML = `<strong>${p.apellido}, ${p.nombre}</strong> <span class="suggestion-sub" style="font-size: 11px; margin-left: 8px;">(DNI: ${p.dni})</span>`;
                    
                    div.addEventListener('click', () => {
                        searchInput.value = `${p.apellido}, ${p.nombre} (DNI: ${p.dni})`;
                        hiddenInput.value = p.id;
                        suggestionsBox.innerHTML = '';
                        suggestionsBox.style.display = 'none';
                    });

                    suggestionsBox.appendChild(div);
                });

                suggestionsBox.style.display = 'block';
            }

            // Close suggestions when clicking outside
            document.addEventListener('click', (e) => {
                if (e.target !== searchInput && e.target !== suggestionsBox) {
                    suggestionsBox.style.display = 'none';
                }
            });
        },
        preConfirm: () => {
            const id = document.getElementById('modal-promote-id').value;
            if (!id) {
                window.Swal.showValidationMessage('Debes buscar y seleccionar un ciudadano de la lista de sugerencias.');
                return false;
            }
            return { id };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const { id } = result.value;
            try {
                const params = new URLSearchParams();
                params.append('es_puntero', 1);

                const resPromote = await fetch(`${apiBase}/social/personas/${id}/rol-puntero`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });

                const jsonPromote = await resPromote.json();
                if (jsonPromote.success) {
                    toast.success('¡Promovido!', 'El ciudadano ahora es puntero político.');
                    loadPunterosConfig();
                } else {
                    toast.error('Error', jsonPromote.error || 'No se pudo promover al ciudadano.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}