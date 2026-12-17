/* PERSONAS & FAMILIAS VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';
import { Pagination } from '../components/pagination.js';

import { apiBase } from '../config.js';
import { escapeHtml } from '../utils/escape.js';

// Internal state to manage current view context ('list' | 'create' | 'detail') and active data
let currentSubView = 'list';
let selectedPersonaId = null;
let activeBarrioId = null;
let personasPagination = null;
let personasLoadSeq = 0;
let personaFormMap = null;

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
        return;
    }

    // Reset module-level navigation state on fresh render
    currentSubView = 'list';
    selectedPersonaId = null;
    activeBarrioId = null;

    renderStructure(container, user);
    
    if (window.pendingDetailPersonaId) {
        navigateSubView('detail', window.pendingDetailPersonaId);
        window.pendingDetailPersonaId = null;
    }
}

function renderStructure(container, user) {
    container.innerHTML = `

            <!-- Main Dynamic Workspace -->
            <main class="main-content" id="social-workspace">
                <!-- Sub-views are injected here -->
            </main>
    `;

    if (window.lucide) window.lucide.createIcons({ node: container });


    // Initial sub-view dispatch
    navigateSubView(currentSubView);
}

function navigateSubView(view, id = null) {
    if (personaFormMap) {
        personaFormMap.remove();
        personaFormMap = null;
    }
    currentSubView = view;
    selectedPersonaId = id;
    const workspace = document.getElementById('social-workspace');

    if (view === 'list') {
        renderList(workspace);
    } else if (view === 'create') {
        renderForm(workspace);
    } else if (view === 'detail') {
        renderDetail(workspace, id);
    } else if (view === 'edit') {
        renderForm(workspace, id);
    }
}

// === 1. LIST SUB-VIEW ===
async function renderList(target) {
    target.innerHTML = `
        <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
            <div>
                <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Ficha del Ciudadano</h1>
                <p style="color: var(--text-secondary);">Registro unificado y territorial de los ciudadanos asistidos</p>
            </div>
            <button id="btn-show-create" class="btn btn-primary ripple-btn">
                <i data-lucide="user-plus"></i>
                <span>Registrar Ciudadano</span>
            </button>
        </header>

        <div style="margin-bottom: 24px; display: flex; flex-direction: column; gap: 16px;">
            <div class="glass-card" style="display: flex; gap: 16px; padding: 20px; align-items: center;">
                <div style="flex-grow: 1;" class="input-container">
                    <input type="text" id="persona-search" class="form-input" placeholder="Buscar por DNI, Nombre o Apellido..." style="margin: 0;">
                    <span class="input-icon">
                        <i data-lucide="search"></i>
                    </span>
                </div>
                <button id="btn-toggle-advanced-filters" class="btn" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-secondary); display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px;">
                    <i data-lucide="sliders"></i>
                    <span>Filtros Avanzados</span>
                </button>
                <button id="btn-clear-filters" type="button" class="btn" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-secondary); display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px;" title="Borrar filtros">
                    <i data-lucide="rotate-ccw"></i>
                    <span>Borrar filtros</span>
                </button>
            </div>

            <!-- Expandable Filter Panel -->
            <div id="advanced-filters-panel" class="glass-card" style="display: none; padding: 20px; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; border: 1px dashed var(--border-color);">
                <div class="form-group" style="margin: 0;">
                    <label class="form-label" style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-secondary);">Circuito</label>
                    <select id="filter-circuito" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 40px; padding-left: 12px; margin: 0;">
                        <option value="">Todos los Circuitos</option>
                    </select>
                </div>
                <div class="form-group" style="margin: 0;">
                    <label class="form-label" style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-secondary);">Rango de Edad</label>
                    <select id="filter-edad" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 40px; padding-left: 12px; margin: 0;">
                        <option value="">Todas las Edades</option>
                        <option value="menor">Menores (< 18)</option>
                        <option value="electoral">Electoral (18-60)</option>
                        <option value="mayor">Adultos Mayores (61+)</option>
                    </select>
                </div>
                <div class="form-group" style="margin: 0;">
                    <label class="form-label" style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-secondary);">Demanda Pendiente</label>
                    <select id="filter-demanda-pendiente" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 40px; padding-left: 12px; margin: 0;">
                        <option value="">Cualquier Ayuda</option>
                    </select>
                </div>
                <div class="form-group" style="margin: 0;">
                    <label class="form-label" style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-secondary);">Referente Asignado</label>
                    <select id="filter-puntero" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 40px; padding-left: 12px; margin: 0;">
                        <option value="">Todos los Referentes</option>
                    </select>
                </div>
                <div class="form-group" style="margin: 0;">
                    <label class="form-label" style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-secondary);">Estado en Padrón</label>
                    <select id="filter-estado-padron" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 40px; padding-left: 12px; margin: 0;">
                        <option value="">Todos los Estados</option>
                        <option value="vigentes">Vigentes (Sin bajas)</option>
                        <option value="activo">Activos en Padrón</option>
                        <option value="baja_padron">Baja de Padrón</option>
                        <option value="manual">Carga Manual</option>
                    </select>
                </div>
            </div>
        </div>

        <div class="glass-card" style="padding: 0; overflow: hidden;">
            <table class="table-premium" style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                        <th style="padding: 16px;">Ciudadano</th>
                        <th style="padding: 16px;">DNI</th>
                        <th style="padding: 16px;">Teléfono</th>
                        <th style="padding: 16px;">Dirección / Barrio</th>
                        <th style="padding: 16px; text-align: center; width: 140px;">Acciones</th>
                    </tr>
                </thead>
                <tbody id="personas-table-body" style="font-size: 14px;">
                    <tr>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 130px; height: 16px; display: block;"></span></td>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 80px; height: 16px; display: block;"></span></td>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 90px; height: 16px; display: block;"></span></td>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 150px; height: 16px; display: block;"></span></td>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 80px; height: 16px; display: block; margin: 0 auto;"></span></td>
                    </tr>
                    <tr>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 100px; height: 16px; display: block;"></span></td>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 80px; height: 16px; display: block;"></span></td>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 90px; height: 16px; display: block;"></span></td>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 120px; height: 16px; display: block;"></span></td>
                        <td style="padding: 16px;"><span class="skeleton" style="width: 80px; height: 16px; display: block; margin: 0 auto;"></span></td>
                    </tr>
                </tbody>
            </table>
            <div id="personas-pagination"></div>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Initialize paginator (server-side: 10, 20, 50, 100)
    personasPagination = new Pagination({
        containerId: 'personas-pagination',
        defaultSize: 10,
        pageSizeOptions: [10, 20, 50, 100],
        onChange: () => loadPersonasTable(undefined, false)
    });

    // Load data
    await loadPersonasTable('', true);
    loadAdvancedFilterOptions();

    // Toggle advanced filters panel
    const btnToggleFilters = document.getElementById('btn-toggle-advanced-filters');
    const filtersPanel = document.getElementById('advanced-filters-panel');
    btnToggleFilters.addEventListener('click', () => {
        if (filtersPanel.style.display === 'none') {
            filtersPanel.style.display = 'grid';
            btnToggleFilters.style.background = 'var(--primary-soft)';
            btnToggleFilters.style.color = 'var(--primary)';
        } else {
            filtersPanel.style.display = 'none';
            btnToggleFilters.style.background = 'var(--bg-surface)';
            btnToggleFilters.style.color = 'var(--text-secondary)';
        }
    });

    // Add change listeners to filters
    const filterIds = ['filter-circuito', 'filter-edad', 'filter-demanda-pendiente', 'filter-puntero', 'filter-estado-padron'];
    filterIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('change', () => loadPersonasTable());
        }
    });

    // Attach events
    document.getElementById('btn-show-create').addEventListener('click', () => navigateSubView('create'));
    
    // Search with debounce
    let searchDebounce = null;
    document.getElementById('persona-search').addEventListener('input', e => {
        const query = e.target.value.trim();
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(() => {
            loadPersonasTable(query);
        }, 350);
    });

    // Clear all filters button
    document.getElementById('btn-clear-filters').addEventListener('click', () => {
        clearTimeout(searchDebounce);
        const searchInput = document.getElementById('persona-search');
        if (searchInput) searchInput.value = '';
        filterIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        loadPersonasTable('', true);
    });
}

async function loadPersonasTable(query, resetPage = true) {
    const tbody = document.getElementById('personas-table-body');
    const requestSeq = ++personasLoadSeq;

    if (resetPage && personasPagination) {
        personasPagination.reset();
    }

    // Gather all filter values
    const searchVal = query !== undefined ? query : (document.getElementById('persona-search')?.value.trim() || '');
    const circuito = document.getElementById('filter-circuito')?.value || '';
    const edadRange = document.getElementById('filter-edad')?.value || '';
    const demandaPendiente = document.getElementById('filter-demanda-pendiente')?.value || '';
    const punteroId = document.getElementById('filter-puntero')?.value || '';
    const estadoPadron = document.getElementById('filter-estado-padron')?.value || '';
    const page = personasPagination ? personasPagination.currentPage : 1;
    const limit = Math.max(10, Math.min(100, parseInt(personasPagination ? personasPagination.pageSize : 10, 10) || 10));

    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="padding: 24px; text-align: center; color: var(--text-muted);">
                    Cargando ciudadanos...
                </td>
            </tr>
        `;
    }

    try {
        let url = `${apiBase}/social/personas?search=${encodeURIComponent(searchVal)}&page=${page}&limit=${limit}`;
        if (circuito) url += `&circuito_votacion=${encodeURIComponent(circuito)}`;
        if (edadRange) url += `&rango_edad=${edadRange}`;
        if (demandaPendiente) url += `&tipo_gestion_pendiente_id=${demandaPendiente}`;
        if (punteroId) url += `&puntero_id=${punteroId}`;
        if (estadoPadron) url += `&estado_padron=${encodeURIComponent(estadoPadron)}`;

        const res = await fetch(url);
        const json = await res.json();

        if (requestSeq !== personasLoadSeq) return;

        if (json.success && json.data) {
            const total = json.pagination?.total ?? json.data.length;
            if (personasPagination && json.pagination?.page) {
                personasPagination.currentPage = json.pagination.page;
            }
            renderPersonasTable(json.data, total);
        }
    } catch (error) {
        if (requestSeq !== personasLoadSeq) return;
        console.error('Error loading personas:', error);
        if (tbody) tbody.innerHTML = `<tr><td colspan="5" style="padding: 24px; text-align: center; color: var(--danger);">Error de conexión.</td></tr>`;
    }
}

function renderPersonasTable(list, totalItems = list.length) {
    const tbody = document.getElementById('personas-table-body');
    if (!tbody) return;

    tbody.innerHTML = '';
    if (list.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="padding: 32px; text-align: center; color: var(--text-muted);">
                    No se encontraron ciudadanos registrados.
                </td>
            </tr>
        `;
        const paginationContainer = document.getElementById('personas-pagination');
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    personasPagination.setTotalItems(totalItems);

    list.forEach(p => {
        const tel = p.telefono ? escapeHtml(p.telefono) : '<span style="color: var(--text-muted);">N/A</span>';
        const direccion = p.calle 
            ? `${escapeHtml(p.calle)} ${escapeHtml(p.numero || '')} <span style="font-size: 11px; color: var(--text-muted); display: block;">${escapeHtml(p.barrio_nombre || '')} (${escapeHtml(p.localidad || '')})</span>`
            : '<span style="color: var(--text-muted);">Sin dirección registrada</span>';

        const punteroBadge = parseInt(p.es_puntero, 10) === 1 
            ? '<span style="background: rgba(245, 158, 11, 0.15); color: var(--warning); padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600; margin-left: 8px; vertical-align: middle; display: inline-block;">Puntero</span>' 
            : '';

        const bajaPadronBadge = p.estado_padron === 'baja_padron'
            ? '<span style="background: rgba(239, 68, 68, 0.15); color: var(--danger); padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600; margin-left: 6px; vertical-align: middle; display: inline-block;">Baja Padrón</span>'
            : '';

        const assignedPunteroText = p.puntero_nombre_completo 
            ? `<span style="font-size: 11px; color: var(--warning); display: block; margin-top: 4px;"><i data-lucide="user-check" style="width: 12px; height: 12px; display: inline-block; vertical-align: middle; margin-right: 4px;"></i>Puntero: ${escapeHtml(p.puntero_nombre_completo)}</span>` 
            : '';

        const safeId = escapeHtml(p.id);
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid var(--border-color)';
        tr.className = 'row-hover';
        tr.innerHTML = `
            <td style="padding: 14px 16px; font-weight: 600;">
                ${escapeHtml(p.apellido)}, ${escapeHtml(p.nombre)} ${punteroBadge}${bajaPadronBadge}
                ${assignedPunteroText}
            </td>
            <td style="padding: 14px 16px; color: var(--text-secondary);">${escapeHtml(p.dni)}</td>
            <td style="padding: 14px 16px;">${tel}</td>
            <td style="padding: 14px 16px;">${direccion}</td>
            <td style="padding: 14px 16px; text-align: center; display: flex; gap: 8px; justify-content: center;">
                <button class="btn btn-view" data-id="${safeId}" style="padding: 6px 12px; font-size: 12px;" title="Ver Ficha">
                    <i data-lucide="eye" style="width: 14px; height: 14px; margin: 0;"></i>
                </button>
                <button class="btn btn-edit-row" data-id="${safeId}" style="padding: 6px 12px; font-size: 12px; background: var(--accent-soft); color: var(--accent); border-color: var(--accent-soft);" title="Editar">
                    <i data-lucide="edit-3" style="width: 14px; height: 14px; margin: 0;"></i>
                </button>
                <button class="btn btn-delete" data-id="${safeId}" style="padding: 6px 12px; font-size: 12px; background: var(--danger-soft); color: var(--danger); border-color: var(--danger-soft);" title="Eliminar">
                    <i data-lucide="trash-2" style="width: 14px; height: 14px; margin: 0;"></i>
                </button>
            </td>
        `;

        // Attach actions
        tr.querySelector('.btn-view').addEventListener('click', () => navigateSubView('detail', p.id));
        tr.querySelector('.btn-edit-row').addEventListener('click', () => navigateSubView('edit', p.id));
        tr.querySelector('.btn-delete').addEventListener('click', () => handleDeletePersona(p.id, `${p.nombre} ${p.apellido}`));

        tbody.appendChild(tr);
    });

    if (window.lucide) window.lucide.createIcons();

    // Render pagination controls
    personasPagination.render(totalItems);
}

// === 2. CREATE FORM SUB-VIEW ===
function renderForm(target, id = null) {
    activeBarrioId = null;
    const isEdit = id !== null;

    target.innerHTML = `
        <header style="display: flex; align-items: center; gap: 16px; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
            <button id="btn-back-list" class="btn" style="background: var(--bg-surface); border: 1px solid var(--border-color);" title="Volver">
                <i data-lucide="arrow-left" style="margin: 0;"></i>
            </button>
            <div>
                <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">${isEdit ? 'Editar Ciudadano' : 'Registrar Ciudadano'}</h1>
                <p style="color: var(--text-secondary);">${isEdit ? 'Modificación de ficha personal y geolocalización atómica' : 'Carga de ficha personal y geolocalización atómica'}</p>
            </div>
        </header>

        <form id="persona-form">
            <div class="territorio-grid" style="margin-top: 0;">
                
                <!-- Col 1: Datos Personales -->
                <div class="glass-card" style="display: flex; flex-direction: column; gap: 16px;">
                    <h3 style="font-family: 'Outfit'; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
                        <i data-lucide="user" style="color: var(--primary);"></i>
                        Datos Personales
                    </h3>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label for="form-nombre" class="form-label">Nombre *</label>
                            <div class="input-container">
                                <input type="text" id="form-nombre" class="form-input" placeholder="Ej. Juan" required>
                                <span class="input-icon"><i data-lucide="user"></i></span>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="form-apellido" class="form-label">Apellido *</label>
                            <div class="input-container">
                                <input type="text" id="form-apellido" class="form-input" placeholder="Ej. Perez" required>
                                <span class="input-icon"><i data-lucide="user"></i></span>
                            </div>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label for="form-dni" class="form-label">DNI / Documento *</label>
                            <div class="input-container">
                                <input type="text" id="form-dni" class="form-input" placeholder="Ej. 38123456" required>
                                <span class="input-icon"><i data-lucide="credit-card"></i></span>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="form-sexo" class="form-label">Sexo *</label>
                            <div class="input-container">
                                <select id="form-sexo" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" required>
                                    <option value="M">M</option>
                                    <option value="F">F</option>
                                    <option value="X">X (Otro)</option>
                                </select>
                                <span class="input-icon"><i data-lucide="users"></i></span>
                            </div>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label for="form-telefono" class="form-label">Teléfono</label>
                            <div class="input-container">
                                <input type="text" id="form-telefono" class="form-input" placeholder="Ej. 3815554433">
                                <span class="input-icon"><i data-lucide="phone"></i></span>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="form-fecha-nac" class="form-label">Fecha de Nacimiento</label>
                            <div class="input-container">
                                <input type="date" id="form-fecha-nac" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);">
                                <span class="input-icon"><i data-lucide="calendar"></i></span>
                            </div>
                        </div>
                    </div>

                    <!-- Información Electoral (Opcional) -->
                    <div style="border-top: 1px dashed rgba(255, 255, 255, 0.1); padding-top: 12px; display: flex; flex-direction: column; gap: 12px;">
                        <h4 style="font-size: 13px; font-family: 'Outfit'; font-weight: 600; color: var(--primary-light); margin: 0; text-transform: uppercase; letter-spacing: 0.05em; display: flex; align-items: center; gap: 6px;">
                             <i data-lucide="award" style="width: 14px; height: 14px;"></i>
                             Información Electoral (Opcional)
                        </h4>
                        <div class="form-group" style="margin: 0;">
                            <label for="form-escuela" class="form-label">Escuela de Votación</label>
                            <div class="input-container">
                                <input type="text" id="form-escuela" class="form-input" placeholder="Ej. Escuela Técnica Nº 1">
                                <span class="input-icon"><i data-lucide="building-2"></i></span>
                            </div>
                        </div>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                            <div class="form-group" style="margin: 0;">
                                <label for="form-mesa" class="form-label">Mesa</label>
                                <div class="input-container">
                                    <input type="text" id="form-mesa" class="form-input" placeholder="Ej. 2228">
                                    <span class="input-icon"><i data-lucide="hash"></i></span>
                                </div>
                            </div>
                            <div class="form-group" style="margin: 0;">
                                <label for="form-circuito" class="form-label">Circuito</label>
                                <div class="input-container">
                                    <input type="text" id="form-circuito" class="form-input" placeholder="Ej. 89">
                                    <span class="input-icon"><i data-lucide="navigation"></i></span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Estructura Política / Referente (Opcional) -->
                    <div style="border-top: 1px dashed rgba(255, 255, 255, 0.1); padding-top: 12px; display: flex; flex-direction: column; gap: 12px;">
                        <h4 style="font-size: 13px; font-family: 'Outfit'; font-weight: 600; color: var(--primary-light); margin: 0; text-transform: uppercase; letter-spacing: 0.05em; display: flex; align-items: center; gap: 6px;">
                            <i data-lucide="shield" style="width: 14px; height: 14px;"></i>
                            Estructura Política
                        </h4>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <input type="checkbox" id="form-es-puntero" style="width: 18px; height: 18px; cursor: pointer;">
                            <label for="form-es-puntero" style="font-size: 14px; font-weight: 600; cursor: pointer; user-select: none;">¿Es Puntero Político (Referente)?</label>
                        </div>
                        <div class="form-group" id="puntero-selector-group" style="margin: 0;">
                            <label for="form-puntero-id" class="form-label">Puntero Político Asignado</label>
                            <div class="input-container">
                                <select id="form-puntero-id" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                                    <option value="">Cargando punteros...</option>
                                </select>
                                <span class="input-icon"><i data-lucide="user-check"></i></span>
                            </div>
                        </div>
                    </div>
 
                    <div class="form-group" style="margin-top: 12px;">
                        <label for="form-obs" class="form-label">Observaciones</label>
                        <textarea id="form-obs" class="form-input" style="height: 100px; resize: none; padding-left: 16px;" placeholder="Comentarios o notas de interés..."></textarea>
                    </div>
                </div>

                <!-- Col 2: Dirección Atómica (Opcional) -->
                <div class="glass-card" style="display: flex; flex-direction: column; gap: 16px;">
                    <h3 style="font-family: 'Outfit'; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
                        <i data-lucide="map-pinned" style="color: var(--primary);"></i>
                        Dirección (Opcional)
                    </h3>

                    <div style="display: grid; grid-template-columns: 3fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label for="form-calle" class="form-label">Calle</label>
                            <div class="input-container">
                                <input type="text" id="form-calle" class="form-input" placeholder="Ej. Av. Sarmiento">
                                <span class="input-icon"><i data-lucide="map-pin"></i></span>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="form-numero" class="form-label">Número</label>
                            <div class="input-container">
                                <input type="text" id="form-numero" class="form-input" placeholder="Ej. 123">
                                <span class="input-icon"><i data-lucide="hash"></i></span>
                            </div>
                        </div>
                    </div>

                    <div class="form-group autocomplete-container" id="barrio-autocomplete-parent">
                        <label for="form-barrio-input" class="form-label">Barrio</label>
                        <div style="display: flex; gap: 8px;">
                            <div style="flex-grow: 1;" class="input-container">
                                <input type="text" id="form-barrio-input" class="form-input" placeholder="Buscar barrio..." autocomplete="off">
                                <span class="input-icon"><i data-lucide="map"></i></span>
                            </div>
                            <button type="button" id="form-crear-barrio" class="btn" style="background: var(--accent-soft); color: var(--accent); border: 1px solid var(--accent-soft);" title="Crear Barrio">
                                <i data-lucide="plus" style="margin:0;"></i>
                            </button>
                        </div>
                        <div id="form-suggestions-box" class="autocomplete-suggestions" style="display: none;"></div>
                    </div>

                    <div class="form-group">
                        <label for="form-localidad" class="form-label">Localidad</label>
                        <div class="input-container">
                            <input type="text" id="form-localidad" class="form-input" placeholder="Ej. Yerba Buena">
                            <span class="input-icon"><i data-lucide="globe"></i></span>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group" style="margin: 0;">
                            <label for="form-latitud" class="form-label">Latitud</label>
                            <div class="input-container">
                                <input type="text" inputmode="decimal" id="form-latitud" class="form-input" placeholder="-26.824100">
                                <span class="input-icon"><i data-lucide="map"></i></span>
                            </div>
                        </div>
                        <div class="form-group" style="margin: 0;">
                            <label for="form-longitud" class="form-label">Longitud</label>
                            <div class="input-container">
                                <input type="text" inputmode="decimal" id="form-longitud" class="form-input" placeholder="-65.222200">
                                <span class="input-icon"><i data-lucide="map"></i></span>
                            </div>
                        </div>
                    </div>

                    <div>
                        <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 6px;">
                            Hacé clic en el mapa o arrastrá el pin para marcar la ubicación exacta (también podés pegar "lat, lng" desde Google Maps).
                        </div>
                        <div id="form-persona-map" style="width: 100%; height: 260px; border-radius: 10px; border: 1px solid var(--border-color); overflow: hidden; z-index: 1;"></div>
                    </div>

                    <div style="display: flex; gap: 16px; margin-top: auto; padding-top: 16px;">
                        <button type="button" id="btn-cancel" class="btn" style="flex: 1; background: var(--bg-surface); border: 1px solid var(--border-color);">Cancelar</button>
                        <button type="submit" id="btn-save" class="btn btn-primary ripple-btn" style="flex: 1;">
                            <i data-lucide="save"></i>
                            <span>${isEdit ? 'Guardar Cambios' : 'Guardar'}</span>
                        </button>
                    </div>
                </div>

            </div>
        </form>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Setup events
    document.getElementById('btn-back-list').addEventListener('click', () => {
        if (isEdit) {
            navigateSubView('detail', id);
        } else {
            navigateSubView('list');
        }
    });
    document.getElementById('btn-cancel').addEventListener('click', () => {
        if (isEdit) {
            navigateSubView('detail', id);
        } else {
            navigateSubView('list');
        }
    });
    document.getElementById('persona-form').addEventListener('submit', handleFormCreateSubmit);
    document.getElementById('form-crear-barrio').addEventListener('click', handleCrearBarrioModal);
 
    setupFormAutocomplete();
    const mapPicker = setupPersonaFormMapPicker();

    if (isEdit) {
        const inputs = target.querySelectorAll('.form-input, input[type="checkbox"], button[type="submit"]');
        inputs.forEach(inp => inp.disabled = true);
        
        fetch(`${apiBase}/social/personas/${id}`)
            .then(res => res.json())
            .then(json => {
                inputs.forEach(inp => inp.disabled = false);
                if (json.success && json.data) {
                    const p = json.data.persona;
                    document.getElementById('form-nombre').value = p.nombre || '';
                    document.getElementById('form-apellido').value = p.apellido || '';
                    document.getElementById('form-dni').value = p.dni || '';
                    document.getElementById('form-sexo').value = p.sexo || 'M';
                    document.getElementById('form-telefono').value = p.telefono || '';
                    document.getElementById('form-fecha-nac').value = p.fecha_nacimiento || '';
                    document.getElementById('form-escuela').value = p.escuela_votacion || '';
                    document.getElementById('form-mesa').value = p.mesa_votacion || '';
                    document.getElementById('form-circuito').value = p.circuito_votacion || '';
                    
                    const esPunteroCheckbox = document.getElementById('form-es-puntero');
                    esPunteroCheckbox.checked = parseInt(p.es_puntero, 10) === 1;
                    
                    const punteroGroup = document.getElementById('puntero-selector-group');
                    if (esPunteroCheckbox.checked) {
                        punteroGroup.style.display = 'none';
                    } else {
                        punteroGroup.style.display = 'block';
                    }
                    
                    loadPunterosDropdown(p.puntero_id);
                    
                    document.getElementById('form-obs').value = p.observaciones || '';
                    
                    document.getElementById('form-calle').value = p.calle || '';
                    document.getElementById('form-numero').value = p.numero || '';
                    document.getElementById('form-barrio-input').value = p.barrio_nombre || '';
                    activeBarrioId = p.barrio_id || null;
                    document.getElementById('form-localidad').value = p.localidad || '';
                    document.getElementById('form-latitud').value = p.latitud || '';
                    document.getElementById('form-longitud').value = p.longitud || '';
                    if (mapPicker) {
                        mapPicker.syncFromCoords(p.latitud, p.longitud);
                    }
                } else {
                    toast.error('Error', 'No se pudieron cargar los datos del ciudadano.');
                    navigateSubView('list');
                }
            })
            .catch(err => {
                console.error(err);
                toast.error('Error', 'Error al consultar el servidor.');
                navigateSubView('list');
            });
    } else {
        loadPunterosDropdown();
    }

    // Toggle puntero select based on "es puntero" checkbox
    const esPunteroCheckbox = document.getElementById('form-es-puntero');
    const punteroGroup = document.getElementById('puntero-selector-group');
    esPunteroCheckbox.addEventListener('change', () => {
        if (esPunteroCheckbox.checked) {
            punteroGroup.style.display = 'none';
            document.getElementById('form-puntero-id').value = '';
        } else {
            punteroGroup.style.display = 'block';
        }
    });
}

function setupPersonaFormMapPicker() {
    const mapEl = document.getElementById('form-persona-map');
    const latEl = document.getElementById('form-latitud');
    const lngEl = document.getElementById('form-longitud');
    if (!mapEl || !latEl || !lngEl || !window.L) return null;

    if (personaFormMap) {
        personaFormMap.remove();
        personaFormMap = null;
    }

    const defaultLat = -26.8241;
    const defaultLng = -65.2222;
    let marker = null;

    personaFormMap = window.L.map(mapEl).setView([defaultLat, defaultLng], 12);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
    }).addTo(personaFormMap);

    const placePin = (lat, lng, center = false) => {
        const fLat = Number(lat);
        const fLng = Number(lng);
        if (Number.isNaN(fLat) || Number.isNaN(fLng)) return;
        if (!marker) {
            marker = window.L.marker([fLat, fLng], { draggable: true }).addTo(personaFormMap);
            marker.on('dragend', () => {
                const pos = marker.getLatLng();
                latEl.value = pos.lat.toFixed(6);
                lngEl.value = pos.lng.toFixed(6);
            });
        } else {
            marker.setLatLng([fLat, fLng]);
        }
        if (center) {
            personaFormMap.setView([fLat, fLng], Math.max(personaFormMap.getZoom(), 16));
        }
    };

    personaFormMap.on('click', (e) => {
        latEl.value = e.latlng.lat.toFixed(6);
        lngEl.value = e.latlng.lng.toFixed(6);
        placePin(e.latlng.lat, e.latlng.lng, false);
    });

    const syncFromInputs = () => {
        if (latEl.value.includes(',')) {
            const parts = latEl.value.split(',').map(s => s.trim());
            if (parts.length === 2 && !Number.isNaN(Number(parts[0])) && !Number.isNaN(Number(parts[1]))) {
                latEl.value = parts[0];
                lngEl.value = parts[1];
            }
        }
        const latVal = parseFloat(latEl.value);
        const lngVal = parseFloat(lngEl.value);
        if (!Number.isNaN(latVal) && !Number.isNaN(lngVal) && latVal >= -90 && latVal <= 90 && lngVal >= -180 && lngVal <= 180) {
            placePin(latVal, lngVal, true);
        }
    };

    latEl.addEventListener('change', syncFromInputs);
    lngEl.addEventListener('change', syncFromInputs);
    latEl.addEventListener('paste', () => setTimeout(syncFromInputs, 0));

    setTimeout(() => {
        if (personaFormMap) personaFormMap.invalidateSize();
    }, 150);

    return {
        syncFromCoords: (lat, lng) => {
            if (lat === null || lat === undefined || lat === '' || lng === null || lng === undefined || lng === '') return;
            const nLat = Number(lat);
            const nLng = Number(lng);
            if (!Number.isNaN(nLat) && !Number.isNaN(nLng)) {
                placePin(nLat, nLng, true);
            }
        }
    };
}

function setupFormAutocomplete() {
    const input = document.getElementById('form-barrio-input');
    const suggestionsBox = document.getElementById('form-suggestions-box');
    const localidadInput = document.getElementById('form-localidad');
    let debounceTimer = null;

    input.addEventListener('input', () => {
        const query = input.value.trim();
        activeBarrioId = null; // Reset
        
        clearTimeout(debounceTimer);
        if (query.length < 2) {
            suggestionsBox.style.display = 'none';
            return;
        }

        debounceTimer = setTimeout(async () => {
            try {
                const res = await fetch(`${apiBase}/territory/barrios?q=${encodeURIComponent(query)}`);
                const json = await res.json();
                
                if (json.success && json.data) {
                    renderSuggestions(json.data);
                }
            } catch (err) {
                console.error(err);
            }
        }, 300);
    });

    document.addEventListener('click', e => {
        if (!e.target.closest('#barrio-autocomplete-parent')) {
            suggestionsBox.style.display = 'none';
        }
    });

    function renderSuggestions(list) {
        suggestionsBox.innerHTML = '';
        if (list.length === 0) {
            suggestionsBox.innerHTML = `
                <div style="padding: 10px 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
                    No se encontraron barrios.
                </div>
            `;
            suggestionsBox.style.display = 'block';
            return;
        }

        list.forEach(b => {
            const div = document.createElement('div');
            div.className = 'suggestion-item';
            div.innerHTML = `
                <span>${escapeHtml(b.nombre)}</span>
                <span class="suggestion-sub">${escapeHtml(b.localidad)}</span>
            `;
            div.addEventListener('click', () => {
                input.value = b.nombre;
                activeBarrioId = b.id;
                localidadInput.value = b.localidad;
                suggestionsBox.style.display = 'none';
            });
            suggestionsBox.appendChild(div);
        });

        suggestionsBox.style.display = 'block';
    }
}

async function handleCrearBarrioModal() {
    const input = document.getElementById('form-barrio-input');
    const localidadInput = document.getElementById('form-localidad');

    if (window.Swal) {
        window.Swal.fire({
            title: 'Crear Nuevo Barrio',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            html: `
                <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                    <div class="form-group">
                        <label for="modal-barrio-nombre" class="form-label" style="color: var(--text-secondary);">Nombre del Barrio *</label>
                        <input type="text" id="modal-barrio-nombre" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Barrio Norte">
                    </div>
                    <div class="form-group">
                        <label for="modal-barrio-localidad" class="form-label" style="color: var(--text-secondary);">Localidad *</label>
                        <input type="text" id="modal-barrio-localidad" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. San Miguel de Tucumán">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Crear Barrio',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
            cancelButtonColor: 'var(--border-color)',
            preConfirm: () => {
                const nombre = document.getElementById('modal-barrio-nombre').value.trim();
                const localidad = document.getElementById('modal-barrio-localidad').value.trim();
                if (!nombre || !localidad) {
                    window.Swal.showValidationMessage('Todos los campos son obligatorios.');
                    return false;
                }
                return { nombre, localidad };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const { nombre, localidad } = result.value;
                try {
                    const res = await fetch(`${apiBase}/territory/barrios`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({ nombre, localidad })
                    });

                    const json = await res.json();

                    if (json.success && json.data) {
                        toast.success('Barrio Creado', 'El barrio ha sido agregado.');
                        input.value = json.data.nombre;
                        activeBarrioId = json.data.id;
                        localidadInput.value = json.data.localidad;
                    } else {
                        toast.error('Error', json.error);
                    }
                } catch (err) {
                    console.error(err);
                }
            }
        });
    }
}

async function handleFormCreateSubmit(e) {
    e.preventDefault();

    const saveBtn = document.getElementById('btn-save');
    const originalText = saveBtn.innerHTML;

    const nombre = document.getElementById('form-nombre').value.trim();
    const apellido = document.getElementById('form-apellido').value.trim();
    const dni = document.getElementById('form-dni').value.trim();
    const sexo = document.getElementById('form-sexo').value;
    const telefono = document.getElementById('form-telefono').value.trim();
    const fechaNacimiento = document.getElementById('form-fecha-nac').value;
    const observaciones = document.getElementById('form-obs').value.trim();
    const escuelaVotacion = document.getElementById('form-escuela').value.trim();
    const mesaVotacion = document.getElementById('form-mesa').value.trim();
    const circuitoVotacion = document.getElementById('form-circuito').value.trim();
    const esPuntero = document.getElementById('form-es-puntero').checked ? 1 : 0;
    const punteroId = document.getElementById('form-puntero-id').value;

    // Domicilio params
    const calle = document.getElementById('form-calle').value.trim();
    const numero = document.getElementById('form-numero').value.trim();
    const localidad = document.getElementById('form-localidad').value.trim();
    const latitud = document.getElementById('form-latitud').value.trim();
    const longitud = document.getElementById('form-longitud').value.trim();

    if (calle && (!activeBarrioId || !localidad)) {
        toast.error('Dirección incompleta', 'Si ingresa calle, debe especificar barrio y localidad.');
        return;
    }

    saveBtn.disabled = true;
    saveBtn.innerHTML = `<div class="btn-spinner"></div><span>Guardando...</span>`;

    try {
        const payload = {
            dni,
            nombre,
            apellido,
            sexo,
            es_puntero: esPuntero
        };
        if (telefono) payload.telefono = telefono;
        if (fechaNacimiento) payload.fecha_nacimiento = fechaNacimiento;
        if (observaciones) payload.observaciones = observaciones;
        if (escuelaVotacion) payload.escuela_votacion = escuelaVotacion;
        if (mesaVotacion) payload.mesa_votacion = mesaVotacion;
        if (circuitoVotacion) payload.circuito_votacion = circuitoVotacion;
        if (punteroId) payload.puntero_id = punteroId;

        if (calle) {
            payload.calle = calle;
            if (numero) payload.numero = numero;
            payload.barrio_id = activeBarrioId;
            payload.localidad = localidad;
            if (latitud) payload.latitud = latitud;
            if (longitud) payload.longitud = longitud;
        }

        const url = selectedPersonaId 
            ? `${apiBase}/social/personas/${selectedPersonaId}` 
            : `${apiBase}/social/personas`;

        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify(payload)
        });

        const json = await res.json();

        if (json.success) {
            toast.success(selectedPersonaId ? '¡Modificado con éxito!' : '¡Creado con éxito!', selectedPersonaId ? 'El ciudadano ha sido actualizado.' : 'El ciudadano ha sido registrado.');
            if (selectedPersonaId) {
                navigateSubView('detail', selectedPersonaId);
            } else {
                navigateSubView('list');
            }
        } else {
            toast.error('Error al guardar', json.error || 'Ocurrió un error inesperado.');
        }
    } catch (err) {
        console.error(err);
        toast.error('Error de red', 'No pudimos conectar con el servidor.');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalText;
        if (window.lucide) window.lucide.createIcons();
    }
}

// === 3. DETAIL SUB-VIEW (FICHA DEL CIUDADANO) ===
async function renderDetail(target, id) {
    target.innerHTML = `
        <header style="display: flex; align-items: center; gap: 16px; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
            <button id="btn-back-list-det" class="btn" style="background: var(--bg-surface); border: 1px solid var(--border-color);" title="Volver">
                <i data-lucide="arrow-left" style="margin: 0;"></i>
            </button>
            <div>
                <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Ficha del Ciudadano</h1>
                <p style="color: var(--text-secondary);">Detalle completo e integrantes del grupo familiar</p>
            </div>
            <button id="btn-edit-persona" class="btn btn-primary" style="margin-left: auto; display: flex; align-items: center; gap: 8px;">
                <i data-lucide="edit" style="width: 16px; height: 16px; margin: 0;"></i>
                <span>Modificar Ficha</span>
            </button>
        </header>

        <div id="detail-loading" style="padding: 40px; text-align: center; color: var(--text-muted);">
            <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
            Cargando ficha detallada...
        </div>
        <div id="detail-content" style="display: none;" class="territorio-grid">
            <!-- Left Panel: Ficha Civil -->
            <div style="display: flex; flex-direction: column; gap: 24px;">
                <div class="glass-card" style="text-align: left;">
                    <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 20px;">
                        <div style="width: 50px; height: 50px; border-radius: var(--radius-sm); background: var(--primary-soft); color: var(--primary); display: flex; align-items: center; justify-content: center;">
                            <i data-lucide="user" style="width: 24px; height: 24px; margin: 0;"></i>
                        </div>
                        <div>
                            <h2 id="det-nombre-completo" style="font-family: 'Outfit'; font-size: 22px;"></h2>
                            <p id="det-dni-label" style="font-size: 13px; color: var(--text-secondary);"></p>
                        </div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 12px; font-size: 14px;">
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                            <span style="color: var(--text-muted);">Sexo:</span>
                            <span id="det-sexo" style="font-weight: 600;"></span>
                        </div>
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                            <span style="color: var(--text-muted);">Teléfono:</span>
                            <span id="det-telefono" style="font-weight: 600;"></span>
                        </div>
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                            <span style="color: var(--text-muted);">Fecha de Nac.:</span>
                            <span id="det-fecha-nac" style="font-weight: 600;"></span>
                        </div>
                        <div id="det-electoral-section" style="display: none; border-bottom: 1px solid var(--border-color); padding-bottom: 8px; flex-direction: column; gap: 8px;">
                            <div style="font-weight: 600; font-size: 13px; color: var(--primary-light); text-transform: uppercase; letter-spacing: 0.05em; display: flex; align-items: center; gap: 6px; margin-top: 4px; margin-bottom: 2px;">
                                <i data-lucide="award" style="width: 14px; height: 14px;"></i> Información Electoral
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span style="color: var(--text-muted);">Escuela:</span>
                                <span id="det-escuela" style="font-weight: 600; text-align: right; max-width: 70%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"></span>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span style="color: var(--text-muted);">Mesa / Circuito:</span>
                                <span id="det-mesa-circuito" style="font-weight: 600;"></span>
                            </div>
                        </div>
                        <div id="det-puntero-section" style="display: none; border-bottom: 1px solid var(--border-color); padding-bottom: 8px; flex-direction: column; gap: 8px;">
                            <div style="font-weight: 600; font-size: 13px; color: var(--warning); text-transform: uppercase; letter-spacing: 0.05em; display: flex; align-items: center; gap: 6px; margin-top: 4px; margin-bottom: 2px;">
                                <i data-lucide="shield" style="width: 14px; height: 14px;"></i> Estructura Política
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span style="color: var(--text-muted);">Puntero Asignado:</span>
                                <span id="det-puntero-nombre" style="font-weight: 600;"></span>
                            </div>
                        </div>
                        <div style="display: flex; flex-direction: column; gap: 4px; padding-top: 4px;">
                            <span style="color: var(--text-muted);">Observaciones:</span>
                            <p id="det-obs" style="color: var(--text-secondary); background: rgba(0,0,0,0.15); padding: 10px; border-radius: var(--radius-sm); min-height: 50px;"></p>
                        </div>
                    </div>
                </div>

                <div class="glass-card" style="text-align: left;">
                    <h3 style="font-family: 'Outfit'; margin-bottom: 16px; display: flex; align-items: center; gap: 8px;">
                        <i data-lucide="map-pin" style="color: var(--primary); width: 18px; height: 18px;"></i>
                        Domicilio Vinculado
                    </h3>
                    <div id="det-domicilio-block" style="font-size: 14px; display: flex; flex-direction: column; gap: 8px;">
                        <!-- Injected -->
                    </div>
                </div>
            </div>

            <!-- Right Panel: Familia y Gestiones -->
            <div style="display: flex; flex-direction: column; gap: 24px;">
                <div class="glass-card" style="display: flex; flex-direction: column; gap: 20px; text-align: left; display: none;" id="votantes-panel">
                    <!-- Injected via loadDetailData -->
                </div>
                <div class="glass-card" style="display: flex; flex-direction: column; gap: 20px; text-align: left;" id="family-panel">
                    <!-- Injected via loadDetailData -->
                </div>
                <div class="glass-card" style="display: flex; flex-direction: column; gap: 20px; text-align: left;" id="gestiones-panel">
                    <!-- Injected via loadDetailData -->
                </div>
                <div class="glass-card" style="display: flex; flex-direction: column; gap: 20px; text-align: left;" id="timeline-panel">
                    <!-- Injected via loadDetailData -->
                </div>
            </div>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();
    document.getElementById('btn-back-list-det').addEventListener('click', () => navigateSubView('list'));
    document.getElementById('btn-edit-persona').addEventListener('click', () => navigateSubView('edit', id));

    await loadDetailData(id);
}

async function loadDetailData(id) {
    const loading = document.getElementById('detail-loading');
    const content = document.getElementById('detail-content');

    try {
        const res = await fetch(`${apiBase}/social/personas/${id}`);
        const json = await res.json();

        if (json.success && json.data) {
            const { persona, familia } = json.data;

            // Load left panel info
            const estadoBadge = persona.estado_padron === 'baja_padron'
                ? '<span style="background: rgba(239, 68, 68, 0.15); color: var(--danger); padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; margin-left: 8px; vertical-align: middle; display: inline-block;">Baja de padrón / No vota</span>'
                : (persona.estado_padron === 'activo'
                    ? '<span style="background: rgba(16, 185, 129, 0.15); color: #10b981; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; margin-left: 8px; vertical-align: middle; display: inline-block;">En Padrón</span>'
                    : '');
            document.getElementById('det-nombre-completo').innerHTML = `${escapeHtml(persona.apellido)}, ${escapeHtml(persona.nombre)} ${parseInt(persona.es_puntero, 10) === 1 ? '<span style="background: rgba(245, 158, 11, 0.15); color: var(--warning); padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; margin-left: 8px; vertical-align: middle; display: inline-block;">Puntero Político</span>' : ''}${estadoBadge}`;
            document.getElementById('det-dni-label').textContent = `DNI: ${persona.dni}`;
            document.getElementById('det-sexo').textContent = persona.sexo === 'M' ? 'Masculino (M)' : (persona.sexo === 'F' ? 'Femenino (F)' : 'Otro (X)');
            document.getElementById('det-telefono').textContent = persona.telefono || 'No registrado';
            document.getElementById('det-fecha-nac').textContent = persona.fecha_nacimiento ? formatDate(persona.fecha_nacimiento) : 'No registrada';
            document.getElementById('det-obs').textContent = persona.observaciones || 'Sin observaciones.';

            // Puntero section
            const punteroSection = document.getElementById('det-puntero-section');
            if (persona.puntero_nombre_completo) {
                document.getElementById('det-puntero-nombre').textContent = persona.puntero_nombre_completo;
                punteroSection.style.display = 'flex';
            } else {
                punteroSection.style.display = 'none';
            }

            // Electoral info
            const electoralSection = document.getElementById('det-electoral-section');
            if (persona.escuela_votacion || persona.mesa_votacion || persona.circuito_votacion) {
                document.getElementById('det-escuela').textContent = persona.escuela_votacion || 'N/A';
                document.getElementById('det-escuela').title = persona.escuela_votacion || '';
                
                const mesa = persona.mesa_votacion || 'N/A';
                const circ = persona.circuito_votacion || 'N/A';
                document.getElementById('det-mesa-circuito').textContent = `Mesa: ${mesa} | Circuito: ${circ}`;
                
                electoralSection.style.display = 'flex';
            } else {
                electoralSection.style.display = 'none';
            }

            // Domicilio block
            const domBlock = document.getElementById('det-domicilio-block');
            if (persona.calle) {
                const calleCompleta = persona.numero ? `${persona.calle} ${persona.numero}` : persona.calle;
                const protegidoBadge = parseInt(persona.domicilio_editado_manual, 10) === 1
                    ? `<div style="margin-top: 6px;"><span style="background: rgba(99, 102, 241, 0.15); color: var(--primary); padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;">Editado manualmente (protegido de padrón)</span></div>`
                    : '';
                domBlock.innerHTML = `
                    <div style="font-weight: 600; font-size: 16px;">${escapeHtml(calleCompleta)}</div>
                    <div style="color: var(--text-secondary);">${escapeHtml(persona.barrio_nombre || '')} (${escapeHtml(persona.localidad)})</div>
                    ${persona.latitud ? `<div style="font-size: 12px; color: var(--text-muted); margin-top: 8px; font-family: monospace;">GPS: ${escapeHtml(persona.latitud)}, ${escapeHtml(persona.longitud)}</div>` : ''}
                    ${protegidoBadge}
                `;
            } else {
                domBlock.innerHTML = `<p style="color: var(--text-muted);">Esta persona no posee un domicilio cargado en el sistema.</p>`;
            }

            // Right Panel: Family Groups
            renderFamilyPanel(persona.id, familia);

            // Votantes Panel for political leaders
            const votantesPanel = document.getElementById('votantes-panel');
            if (parseInt(persona.es_puntero, 10) === 1) {
                votantesPanel.style.display = 'flex';
                await loadVotantesPanel(persona.id);
            } else {
                votantesPanel.style.display = 'none';
            }

            // Load and render gestiones history
            await loadGestionesPanel(persona.id);

            // Load and render activity timeline
            await loadTimelinePanel(persona.id);

            loading.style.display = 'none';
            content.style.display = 'grid';
            if (window.lucide) window.lucide.createIcons();
        } else {
            toast.error('Error', json.error);
        }
    } catch (err) {
        console.error(err);
        loading.textContent = 'Error al cargar la información del servidor.';
    }
}

function renderFamilyPanel(personaId, familia) {
    const panel = document.getElementById('family-panel');

    if (!familia) {
        // Option to create a group
        panel.innerHTML = `
            <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px;">
                <i data-lucide="users" style="color: var(--primary); width: 20px; height: 20px;"></i>
                Grupo Familiar
            </h3>
            <p style="color: var(--text-secondary); font-size: 14px;">El ciudadano no se encuentra asociado a ningún grupo familiar de la organización.</p>
            
            <div style="border: 1px solid var(--border-color); padding: 20px; border-radius: var(--radius-md); background: rgba(0,0,0,0.15); margin-top: 8px; display: flex; flex-direction: column; gap: 12px;">
                <h4 style="font-size: 14px; font-family: 'Outfit'; font-weight: 600;">¿Crear nuevo grupo familiar?</h4>
                <div class="form-group">
                    <input type="text" id="new-family-name" class="form-input" placeholder="Ej. Familia Gomez Perez">
                </div>
                <button id="btn-create-family" class="btn btn-primary" style="align-self: flex-start; padding: 8px 16px; font-size: 13px;">
                    <i data-lucide="plus"></i> Crear e Integrar
                </button>
            </div>
        `;

        document.getElementById('btn-create-family').addEventListener('click', () => handleCreateFamilyAndLink(personaId));
    } else {
        // Render current family list
        let membersRows = '';
        familia.miembros.forEach(m => {
            const isMe = parseInt(m.persona_id, 10) === parseInt(personaId, 10);
            membersRows += `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 12px; font-weight: ${isMe ? '700' : '500'};">${escapeHtml(m.apellido)}, ${escapeHtml(m.nombre)} ${isMe ? '<span style="color: var(--primary); font-size: 11px;">(Ficha)</span>' : ''}</td>
                    <td style="padding: 12px; color: var(--text-secondary);">${escapeHtml(m.parentesco)}</td>
                    <td style="padding: 12px; color: var(--text-muted); font-size: 12px;">DNI: ${escapeHtml(m.dni)}</td>
                    <td style="padding: 12px; text-align: right;">
                        <button class="toast-close btn-remove-member" data-id="${escapeHtml(m.persona_id)}" style="width: 28px; height: 28px;" title="Remover de la Familia">
                            <i data-lucide="x" style="color: var(--danger); width: 14px; height: 14px;"></i>
                        </button>
                    </td>
                </tr>
            `;
        });

        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px;">
                    <i data-lucide="users" style="color: var(--primary); width: 20px; height: 20px;"></i>
                    Grupo: ${escapeHtml(familia.nombre_familia)}
                </h3>
                <button id="btn-add-member" class="btn" style="background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft); padding: 6px 12px; font-size: 12px;">
                    <i data-lucide="plus-circle" style="width: 14px; height: 14px; margin-right: 4px;"></i> Agregar Integrante
                </button>
            </div>

            <div style="overflow-x: auto; margin-top: 10px;">
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-muted); font-size: 11px; text-transform: uppercase;">
                            <th style="padding: 8px 12px; text-align: left;">Nombre</th>
                            <th style="padding: 8px 12px; text-align: left;">Parentesco</th>
                            <th style="padding: 8px 12px; text-align: left;">DNI</th>
                            <th style="padding: 8px 12px; text-align: right;"></th>
                        </tr>
                    </thead>
                    <tbody>
                        ${membersRows}
                    </tbody>
                </table>
            </div>
        `;

        document.getElementById('btn-add-member').addEventListener('click', () => handleAddMemberModal(familia.id));
        panel.querySelectorAll('.btn-remove-member').forEach(btn => {
            const mId = btn.getAttribute('data-id');
            btn.addEventListener('click', () => handleRemoveMember(familia.id, mId));
        });
    }

    if (window.lucide) window.lucide.createIcons();
}

// === 4. ACTIONS AND EVENT HANDLERS ===

async function handleCreateFamilyAndLink(personaId) {
    const input = document.getElementById('new-family-name');
    const name = input.value.trim();

    if (!name) {
        toast.error('Nombre Obligatorio', 'Debe escribir el nombre del grupo familiar.');
        return;
    }

    try {
        // 1. Create family
        const resFam = await fetch(`${apiBase}/social/familias`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify({ nombre_familia: name })
        });

        const jsonFam = await resFam.json();

        if (jsonFam.success && jsonFam.data) {
            const familiaId = jsonFam.data.id;
            
            // 2. Link persona as 'Jefe de hogar'
            const resLink = await fetch(`${apiBase}/social/familias/${familiaId}/miembros`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({
                    persona_id: personaId,
                    parentesco: 'Jefe de hogar'
                })
            });

            const jsonLink = await resLink.json();

            if (jsonLink.success) {
                toast.success('Familia creada', 'Grupo familiar e integrante registrados correctamente.');
                loadDetailData(personaId);
            } else {
                toast.error('Error al vincular', jsonLink.error);
            }
        } else {
            toast.error('Error al crear familia', jsonFam.error);
        }
    } catch (err) {
        console.error(err);
        toast.error('Error de red', 'No se pudo crear el grupo familiar.');
    }
}

async function handleAddMemberModal(familiaId) {
    if (!window.Swal) return;

    try {
        const MAX_VISIBLE_OPTIONS = 5;
        let outsideClickHandler = null;
        let searchDebounce = null;
        let searchSeq = 0;

        // Fetch initial 5 personas so opening the modal is fast even on large datasets
        const res = await fetch(`${apiBase}/social/personas-list?limit=${MAX_VISIBLE_OPTIONS}`);
        const json = await res.json();

        if (!json.success || !json.data) {
            toast.error('Error', 'No se pudo cargar la lista de personas elegibles.');
            return;
        }

        const initialPersonas = Array.isArray(json.data) ? json.data : [];

        window.Swal.fire({
            title: 'Agregar Miembro Familiar',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            customClass: {
                popup: 'swal2-overflow-visible'
            },
            html: `
                <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Ciudadano *</label>
                        <input type="hidden" id="modal-miembro-id" value="">
                        <div id="modal-miembro-select" style="position: relative;">
                            <button
                                type="button"
                                id="modal-miembro-trigger"
                                class="form-input"
                                aria-haspopup="listbox"
                                aria-expanded="false"
                                style="width: 100%; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; text-align: left;"
                            >
                                <span id="modal-miembro-label" style="color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Seleccione un ciudadano...</span>
                                <i data-lucide="chevron-down" style="width: 16px; height: 16px; color: var(--text-muted); flex-shrink: 0;"></i>
                            </button>
                            <div id="modal-miembro-dropdown" class="crm-combo-dropdown" style="display: none; max-height: none; overflow: visible;">
                                <div style="position: relative; margin-bottom: 6px;">
                                    <input
                                        type="text"
                                        id="modal-miembro-search"
                                        class="form-input"
                                        placeholder="Buscar por DNI, nombre o apellido..."
                                        autocomplete="off"
                                        style="height: 36px; margin: 0; padding: 6px 10px 6px 32px; font-size: 13px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);"
                                    >
                                    <span style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; display: flex;">
                                        <i data-lucide="search" style="width: 14px; height: 14px;"></i>
                                    </span>
                                </div>
                                <div id="modal-miembro-options" role="listbox" style="display: flex; flex-direction: column; gap: 2px;"></div>
                                <div id="modal-miembro-footer" style="display: none; padding: 6px 10px 2px; margin-top: 4px; border-top: 1px solid var(--border-color); font-size: 11px; color: var(--text-muted);"></div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Parentesco *</label>
                        <select id="modal-miembro-parentesco" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                            <option value="Hijo/a">Hijo/a</option>
                            <option value="Cónyuge">Cónyuge</option>
                            <option value="Padre/Madre">Padre/Madre</option>
                            <option value="Hermano/a">Hermano/a</option>
                            <option value="Abuelo/a">Abuelo/a</option>
                            <option value="Tío/a">Tío/a</option>
                            <option value="Primo/a">Primo/a</option>
                            <option value="Otro">Otro</option>
                        </select>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Vincular Miembro',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
            cancelButtonColor: 'var(--border-color)',
            didOpen: (popup) => {
                if (window.lucide) window.lucide.createIcons({ node: popup });

                const selectWrap = document.getElementById('modal-miembro-select');
                const triggerBtn = document.getElementById('modal-miembro-trigger');
                const labelEl = document.getElementById('modal-miembro-label');
                const dropdownEl = document.getElementById('modal-miembro-dropdown');
                const searchInput = document.getElementById('modal-miembro-search');
                const optionsEl = document.getElementById('modal-miembro-options');
                const footerEl = document.getElementById('modal-miembro-footer');
                const hiddenInput = document.getElementById('modal-miembro-id');

                const closeDropdown = () => {
                    dropdownEl.style.display = 'none';
                    triggerBtn.setAttribute('aria-expanded', 'false');
                };

                const renderOptions = (list) => {
                    const visible = list.slice(0, MAX_VISIBLE_OPTIONS);
                    optionsEl.innerHTML = '';

                    if (visible.length === 0) {
                        optionsEl.innerHTML = `
                            <div style="padding: 10px 12px; font-size: 13px; color: var(--text-muted); text-align: center;">
                                No se encontraron ciudadanos.
                            </div>
                        `;
                        footerEl.style.display = 'none';
                        return;
                    }

                    visible.forEach((p) => {
                        const item = document.createElement('div');
                        const isSelected = String(hiddenInput.value) === String(p.id);
                        item.className = `crm-combo-item${isSelected ? ' active' : ''}`;
                        item.setAttribute('role', 'option');
                        item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
                        item.innerHTML = `
                            <div style="min-width: 0;">
                                <div style="font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    ${escapeHtml(p.apellido)}, ${escapeHtml(p.nombre)}
                                </div>
                                <div style="font-size: 11px; color: var(--text-muted);">
                                    DNI: ${escapeHtml(p.dni)}
                                </div>
                            </div>
                        `;
                        item.addEventListener('mousedown', (e) => {
                            e.preventDefault();
                            hiddenInput.value = p.id;
                            labelEl.textContent = `${p.apellido}, ${p.nombre} (DNI: ${p.dni})`;
                            labelEl.style.color = 'var(--text-primary)';
                            closeDropdown();
                            window.Swal.resetValidationMessage();
                        });
                        optionsEl.appendChild(item);
                    });

                    if (visible.length === MAX_VISIBLE_OPTIONS) {
                        footerEl.textContent = `Mostrando hasta ${MAX_VISIBLE_OPTIONS} ciudadanos. Use el buscador para filtrar.`;
                        footerEl.style.display = 'block';
                    } else {
                        footerEl.style.display = 'none';
                    }
                };

                const fetchOptions = async (query) => {
                    const trimmed = query.trim();
                    if (!trimmed) {
                        renderOptions(initialPersonas);
                        return;
                    }

                    const currentSeq = ++searchSeq;
                    optionsEl.innerHTML = `
                        <div style="padding: 10px 12px; font-size: 13px; color: var(--text-muted); text-align: center;">
                            Buscando ciudadanos...
                        </div>
                    `;
                    footerEl.style.display = 'none';

                    try {
                        const r = await fetch(`${apiBase}/social/personas-list?search=${encodeURIComponent(trimmed)}&limit=${MAX_VISIBLE_OPTIONS}`);
                        const j = await r.json();
                        if (currentSeq !== searchSeq) return;
                        renderOptions(j.success && Array.isArray(j.data) ? j.data : []);
                    } catch (err) {
                        if (currentSeq !== searchSeq) return;
                        console.error(err);
                        optionsEl.innerHTML = `
                            <div style="padding: 10px 12px; font-size: 13px; color: var(--danger); text-align: center;">
                                Error al buscar ciudadanos.
                            </div>
                        `;
                    }
                };

                const openDropdown = () => {
                    dropdownEl.style.display = 'block';
                    triggerBtn.setAttribute('aria-expanded', 'true');
                    if (searchInput.value.trim()) {
                        fetchOptions(searchInput.value);
                    } else {
                        renderOptions(initialPersonas);
                    }
                    searchInput.focus();
                };

                triggerBtn.addEventListener('click', () => {
                    if (dropdownEl.style.display === 'none') {
                        openDropdown();
                    } else {
                        closeDropdown();
                    }
                });

                searchInput.addEventListener('input', () => {
                    clearTimeout(searchDebounce);
                    searchDebounce = setTimeout(() => {
                        fetchOptions(searchInput.value);
                    }, 250);
                });

                searchInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        closeDropdown();
                        triggerBtn.focus();
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                    }
                });

                outsideClickHandler = (e) => {
                    if (!selectWrap.contains(e.target)) {
                        closeDropdown();
                    }
                };
                document.addEventListener('mousedown', outsideClickHandler);
            },
            willClose: () => {
                if (outsideClickHandler) {
                    document.removeEventListener('mousedown', outsideClickHandler);
                    outsideClickHandler = null;
                }
            },
            preConfirm: () => {
                const personaId = document.getElementById('modal-miembro-id').value;
                const parentesco = document.getElementById('modal-miembro-parentesco').value;

                if (!personaId || !parentesco) {
                    window.Swal.showValidationMessage('Todos los campos con asterisco (*) son obligatorios.');
                    return false;
                }
                return { personaId, parentesco };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const { personaId, parentesco } = result.value;
                try {
                    const resLink = await fetch(`${apiBase}/social/familias/${familiaId}/miembros`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({
                            persona_id: personaId,
                            parentesco
                        })
                    });

                    const jsonLink = await resLink.json();

                    if (jsonLink.success) {
                        toast.success('Miembro vinculado', 'El integrante ha sido agregado al grupo familiar.');
                        loadDetailData(selectedPersonaId);
                    } else {
                        toast.error('Error al vincular', jsonLink.error || 'Ocurrió un error.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'No se pudo procesar la solicitud.');
                }
            }
        });

    } catch (error) {
        console.error(error);
    }
}

async function handleRemoveMember(familiaId, personaId) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Desvincular Integrante',
        text: '¿Está seguro que desea quitar a este miembro del grupo familiar?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Desvincular',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--danger)',
        cancelButtonColor: 'var(--border-color)',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                const res = await fetch(`${apiBase}/social/familias/${familiaId}/miembros/${personaId}`, {
                    method: 'DELETE',
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest'
                    }
                });

                const json = await res.json();

                if (json.success) {
                    toast.success('Desvinculado', 'El miembro ha sido removido del grupo familiar.');
                    loadDetailData(selectedPersonaId);
                } else {
                    toast.error('Error', json.error);
                }
            } catch (err) {
                console.error(err);
                toast.error('Error de red', 'No se pudo desvincular al integrante.');
            }
        }
    });
}

async function handleDeletePersona(id, name) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Eliminar Ciudadano',
        text: `¿Está seguro que desea eliminar la ficha de "${name}"? Esta acción eliminará permanentemente su domicilio y vínculos de parentesco, y no podrá deshacerse.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Eliminar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--danger)',
        cancelButtonColor: 'var(--border-color)',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                const res = await fetch(`${apiBase}/social/personas/${id}`, {
                    method: 'DELETE',
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest'
                    }
                });

                const json = await res.json();

                if (json.success) {
                    toast.success('Eliminado', 'La ficha del ciudadano ha sido eliminada.');
                    loadPersonasTable('');
                } else {
                    toast.error('Error', json.error);
                }
            } catch (err) {
                console.error(err);
                toast.error('Error de red', 'No se pudo eliminar la ficha.');
            }
        }
    });
}


// Helpers
function formatDate(sqlDate) {
    const parts = sqlDate.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return sqlDate;
}

async function loadGestionesPanel(personaId) {
    const panel = document.getElementById('gestiones-panel');
    if (!panel) return;

    panel.innerHTML = `
        <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px;">
            <i data-lucide="activity" style="color: var(--primary); width: 20px; height: 20px;"></i>
            Gestiones & Pedidos de Asistencia
        </h3>
        <div class="btn-spinner" style="margin: 20px auto; border-top-color: var(--primary);"></div>
    `;
    if (window.lucide) window.lucide.createIcons();

    try {
        const res = await fetch(`${apiBase}/social/personas/${personaId}/gestiones`);
        const json = await res.json();

        if (json.success && json.data) {
            renderGestionesPanel(personaId, json.data);
        } else {
            panel.innerHTML = `<p style="color: var(--danger);">Error al cargar gestiones.</p>`;
        }
    } catch (err) {
        console.error(err);
        panel.innerHTML = `<p style="color: var(--danger);">Error de conexión.</p>`;
    }
}

function renderGestionesPanel(personaId, gestiones) {
    const panel = document.getElementById('gestiones-panel');
    if (!panel) return;

    let rows = '';
    if (gestiones.length === 0) {
        rows = `
            <tr>
                <td colspan="4" style="padding: 20px; text-align: center; color: var(--text-muted);">
                    Sin gestiones ni pedidos registrados.
                </td>
            </tr>
        `;
    } else {
        gestiones.forEach(g => {
            const badgeColor = g.estado_nombre === 'Pendiente' ? 'var(--warning)' : (g.estado_nombre === 'En Proceso' ? 'var(--primary)' : 'var(--success)');
            const badgeBg = g.estado_nombre === 'Pendiente' ? 'rgba(245, 158, 11, 0.15)' : (g.estado_nombre === 'En Proceso' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(16, 185, 129, 0.15)');
            
            rows += `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px 12px; font-weight: 600;">${escapeHtml(g.tipo_nombre)}</td>
                    <td style="padding: 10px 12px; color: var(--text-secondary); max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(g.descripcion)}">${escapeHtml(g.descripcion)}</td>
                    <td style="padding: 10px 12px; text-align: center;">
                        <span style="background: ${badgeBg}; color: ${badgeColor}; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;">
                            ${escapeHtml(g.estado_nombre)}
                        </span>
                    </td>
                    <td style="padding: 10px 12px; color: var(--text-muted); font-size: 11px; text-align: right;">
                        <div>${escapeHtml(formatDate((g.fecha_gestion || '').split(' ')[0]))}</div>
                        <div style="font-size: 9px; opacity: 0.7;">Por: ${escapeHtml(g.usuario_nombre)}</div>
                    </td>
                </tr>
            `;
        });
    }

    panel.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
            <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px;">
                <i data-lucide="activity" style="color: var(--primary); width: 20px; height: 20px;"></i>
                Gestiones & Pedidos (${gestiones.length})
            </h3>
            <button id="btn-add-gestion" class="btn btn-primary" style="padding: 6px 12px; font-size: 12px;">
                <i data-lucide="plus-circle" style="width: 14px; height: 14px; margin-right: 4px;"></i> Registrar
            </button>
        </div>

        <div style="overflow-x: auto; margin-top: 10px;">
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-muted); font-size: 11px; text-transform: uppercase;">
                        <th style="padding: 8px 12px; text-align: left;">Tipo</th>
                        <th style="padding: 8px 12px; text-align: left;">Detalle</th>
                        <th style="padding: 8px 12px; text-align: center;">Estado</th>
                        <th style="padding: 8px 12px; text-align: right;">Fecha</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    document.getElementById('btn-add-gestion').addEventListener('click', () => handleAddGestionModal(personaId));
}

async function handleAddGestionModal(personaId) {
    if (!window.Swal) return;

    try {
        const resTypes = await fetch(`${apiBase}/social/tipos-gestion`);
        const jsonTypes = await resTypes.json();
        if (!jsonTypes.success || !jsonTypes.data) {
            toast.error('Error', 'No se pudieron recuperar los tipos de asistencia.');
            return;
        }
        const types = jsonTypes.data;

        window.Swal.fire({
            title: 'Registrar Nueva Gestión',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            customClass: {
                popup: 'swal2-overflow-visible',
                htmlContainer: 'swal2-overflow-visible'
            },
            html: `
                <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                    <div class="form-group" style="position: relative;">
                        <label class="form-label" style="color: var(--text-secondary); margin-bottom: 6px;">Tipo de Gestión *</label>
                        <div class="input-container">
                            <div class="input-icon">
                                <i data-lucide="search" style="width: 18px; height: 18px;"></i>
                            </div>
                            <input type="text" id="modal-gestion-tipo-search" class="form-input" placeholder="Buscar tipo de asistencia... (ej: Alimentos)" autocomplete="off" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);">
                        </div>
                        <input type="hidden" id="modal-gestion-tipo-id" value="">
                        <div id="modal-gestion-tipo-suggestions" class="autocomplete-suggestions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: 9999; max-height: 150px; overflow-y: auto;"></div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary); margin-bottom: 6px;">Detalle / Solicitud *</label>
                        <textarea id="modal-gestion-descripcion" class="form-input" style="height: 100px; padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); resize: none;" placeholder="Describa el pedido o trámite realizado..."></textarea>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Registrar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
            cancelButtonColor: 'var(--border-color)',
            didOpen: () => {
                if (window.lucide) window.lucide.createIcons();
                const searchInput = document.getElementById('modal-gestion-tipo-search');
                const suggestionsBox = document.getElementById('modal-gestion-tipo-suggestions');
                const hiddenInput = document.getElementById('modal-gestion-tipo-id');

                if (!searchInput || !suggestionsBox || !hiddenInput) return;

                function normalizeText(str) {
                    if (!str) return '';
                    return str
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .toLowerCase()
                        .trim();
                }

                function renderSuggestions(filtered) {
                    suggestionsBox.innerHTML = '';
                    if (filtered.length === 0) {
                        suggestionsBox.innerHTML = `
                            <div style="padding: 10px 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
                                Sin coincidencias.
                            </div>
                        `;
                        suggestionsBox.style.display = 'block';
                        return;
                    }

                    filtered.forEach(t => {
                        const div = document.createElement('div');
                        div.className = 'suggestion-item';
                        div.style.padding = '8px 12px';
                        div.style.cursor = 'pointer';
                        div.innerHTML = `
                            <div style="font-weight: 500;">${escapeHtml(t.nombre)}</div>
                            ${t.descripcion ? `<div style="font-size:11px; color: var(--text-muted);">${escapeHtml(t.descripcion)}</div>` : ''}
                        `;
                        div.addEventListener('click', () => {
                            searchInput.value = t.nombre;
                            hiddenInput.value = t.id;
                            suggestionsBox.style.display = 'none';
                        });
                        suggestionsBox.appendChild(div);
                    });
                    suggestionsBox.style.display = 'block';
                }

                searchInput.addEventListener('input', () => {
                    const val = normalizeText(searchInput.value);
                    hiddenInput.value = '';

                    if (!val) {
                        suggestionsBox.style.display = 'none';
                        return;
                    }

                    const filtered = types.filter(t => normalizeText(t.nombre).includes(val) || (t.descripcion && normalizeText(t.descripcion).includes(val)));
                    renderSuggestions(filtered);
                });

                searchInput.addEventListener('focus', () => {
                    if (!searchInput.value.trim()) {
                        renderSuggestions(types);
                    }
                });

                document.addEventListener('click', e => {
                    if (!e.target.closest('#modal-gestion-tipo-search') && !e.target.closest('#modal-gestion-tipo-suggestions')) {
                        suggestionsBox.style.display = 'none';
                    }
                });
            },
            preConfirm: () => {
                const tipoId = document.getElementById('modal-gestion-tipo-id').value;
                const tipoName = document.getElementById('modal-gestion-tipo-search').value.trim();
                const descripcion = document.getElementById('modal-gestion-descripcion').value.trim();

                if (!tipoId || !tipoName) {
                    window.Swal.showValidationMessage('Debe seleccionar un tipo de gestión válido de la lista de sugerencias.');
                    return false;
                }
                if (!descripcion) {
                    window.Swal.showValidationMessage('La descripción es obligatoria.');
                    return false;
                }
                return { tipoId, descripcion };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const { tipoId, descripcion } = result.value;
                try {
                    const res = await fetch(`${apiBase}/social/personas/${personaId}/gestiones`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({
                            tipo_gestion_id: tipoId,
                            descripcion
                        })
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('Gestión Registrada', 'El trámite se ha guardado en el historial.');
                        await loadGestionesPanel(personaId);
                    } else {
                        toast.error('Error', json.error || 'Ocurrió un error.');
                    }
                } catch (error) {
                    console.error(error);
                    toast.error('Error de red', 'No pudimos conectarnos al servidor.');
                }
            }
        });
    } catch (err) {
        console.error('Error loading kinds of assistance:', err);
        toast.error('Error', 'No se pudieron cargar los tipos de asistencia.');
    }
}

async function loadPunterosDropdown() {
    const select = document.getElementById('form-puntero-id');
    if (!select) return;
    try {
        const res = await fetch(`${apiBase}/social/punteros`);
        const json = await res.json();
        if (json.success && json.data) {
            select.innerHTML = '<option value="">Ninguno / Sin asignar</option>';
            json.data.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = `${p.apellido}, ${p.nombre} (DNI: ${p.dni})`;
                select.appendChild(opt);
            });
        } else {
            select.innerHTML = '<option value="">Error al cargar punteros</option>';
        }
    } catch (err) {
        console.error(err);
        select.innerHTML = '<option value="">Error al cargar punteros</option>';
    }
}

async function loadVotantesPanel(punteroId) {
    const panel = document.getElementById('votantes-panel');
    if (!panel) return;

    panel.innerHTML = `
        <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px;">
            <i data-lucide="users" style="color: var(--warning); width: 20px; height: 20px;"></i>
            Personas a Cargo (Votantes)
        </h3>
        <div class="btn-spinner" style="margin: 20px auto; border-top-color: var(--warning);"></div>
    `;
    if (window.lucide) window.lucide.createIcons();

    try {
        const res = await fetch(`${apiBase}/social/punteros/${punteroId}/votantes`);
        const json = await res.json();

        if (json.success && json.data) {
            renderVotantesPanel(punteroId, json.data);
        } else {
            panel.innerHTML = `<p style="color: var(--danger);">Error al cargar personas a cargo.</p>`;
        }
    } catch (err) {
        console.error(err);
        panel.innerHTML = `<p style="color: var(--danger);">Error de conexión.</p>`;
    }
}

function renderVotantesPanel(punteroId, votantes) {
    const panel = document.getElementById('votantes-panel');
    if (!panel) return;

    let rows = '';
    if (votantes.length === 0) {
        rows = `
            <tr>
                <td colspan="3" style="padding: 20px; text-align: center; color: var(--text-muted);">
                    Ninguna persona asignada a este puntero político todavía.
                </td>
            </tr>
        `;
    } else {
        votantes.forEach(v => {
            rows += `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px 12px; font-weight: 600;">
                        <a href="#" class="voter-link" data-id="${escapeHtml(v.id)}" style="color: var(--primary); text-decoration: none; hover: text-decoration: underline;">
                            ${escapeHtml(v.apellido)}, ${escapeHtml(v.nombre)}
                        </a>
                    </td>
                    <td style="padding: 10px 12px; color: var(--text-secondary);">${escapeHtml(v.dni)}</td>
                    <td style="padding: 10px 12px; color: var(--text-muted); font-size: 12px;">${escapeHtml(v.telefono || 'N/A')}</td>
                </tr>
            `;
        });
    }

    panel.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px;">
            <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px; margin: 0;">
                <i data-lucide="users" style="color: var(--warning); width: 20px; height: 20px;"></i>
                Personas a Cargo (Votantes: ${votantes.length})
            </h3>
            <button id="btn-add-votante" class="btn" style="background: var(--warning-soft); color: var(--warning); border: 1px solid var(--warning-soft); padding: 6px 12px; font-size: 12px; display: flex; align-items: center; gap: 4px;">
                <i data-lucide="plus-circle" style="width: 14px; height: 14px;"></i> Vincular Persona
            </button>
        </div>
        <div style="overflow-x: auto;">
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-muted); font-size: 11px; text-transform: uppercase;">
                        <th style="padding: 8px 12px; text-align: left;">Nombre</th>
                        <th style="padding: 8px 12px; text-align: left;">DNI</th>
                        <th style="padding: 8px 12px; text-align: left;">Teléfono</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Add navigation click handlers to voter links
    panel.querySelectorAll('.voter-link').forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            const voterId = link.getAttribute('data-id');
            navigateSubView('detail', voterId);
        });
    });

    const btnAddVotante = document.getElementById('btn-add-votante');
    if (btnAddVotante) {
        btnAddVotante.addEventListener('click', () => handleAddVotanteModal(punteroId));
    }
}

async function handleAddVotanteModal(punteroId) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Vincular Persona a Puntero',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        width: '600px',
        customClass: {
            popup: 'swal2-overflow-visible',
            htmlContainer: 'swal2-overflow-visible'
        },
        html: `
            <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                <p style="font-size: 13px; color: var(--text-secondary); margin: 0;">Busque al ciudadano que desea asignar a este puntero político.</p>
                <div class="form-group" style="position: relative; margin-bottom: 0;">
                    <label class="form-label" style="color: var(--text-secondary); margin-bottom: 6px;">Ciudadano *</label>
                    <div class="input-container">
                        <div class="input-icon">
                            <i data-lucide="search" style="width: 18px; height: 18px;"></i>
                        </div>
                        <input type="text" id="modal-votante-search" class="form-input" placeholder="Buscar por DNI, Nombre o Apellido..." autocomplete="off" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);">
                    </div>
                    <input type="hidden" id="modal-votante-id" value="">
                    <div id="modal-votante-suggestions" class="autocomplete-suggestions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: 9999; max-height: 250px; overflow-y: auto;"></div>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Vincular',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--warning)',
        cancelButtonColor: 'var(--border-color)',
        didOpen: () => {
            if (window.lucide) window.lucide.createIcons();
            const searchInput = document.getElementById('modal-votante-search');
            const suggestionsBox = document.getElementById('modal-votante-suggestions');
            const hiddenInput = document.getElementById('modal-votante-id');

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
                            // Filter out the puntero itself
                            const eligible = json.data.filter(p => parseInt(p.id, 10) !== parseInt(punteroId, 10));
                            renderSuggestions(eligible);
                        }
                    } catch (err) {
                        console.error('Error fetching citizens for linking:', err);
                    }
                }, 300);
            });

            function renderSuggestions(filtered) {
                suggestionsBox.innerHTML = '';
                if (filtered.length === 0) {
                    suggestionsBox.innerHTML = `
                        <div style="padding: 10px 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
                            Sin coincidencias.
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
                    
                    let extra = '';
                    if (p.puntero_nombre_completo) {
                        extra = `<span style="font-size: 11px; color: var(--warning); margin-left: 8px;">(Puntero actual: ${escapeHtml(p.puntero_nombre_completo)})</span>`;
                    } else if (parseInt(p.es_puntero, 10) === 1) {
                        extra = `<span style="font-size: 11px; color: var(--primary); margin-left: 8px;">(Es puntero)</span>`;
                    }
                    
                    div.innerHTML = `<strong>${escapeHtml(p.apellido)}, ${escapeHtml(p.nombre)}</strong> <span class="suggestion-sub" style="font-size: 11px; margin-left: 8px;">(DNI: ${escapeHtml(p.dni)})</span>${extra}`;
                    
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
            const id = document.getElementById('modal-votante-id').value;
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
                const resLink = await fetch(`${apiBase}/social/personas/${id}/asignar-puntero`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: JSON.stringify({ puntero_id: punteroId })
                });

                const jsonLink = await resLink.json();
                if (jsonLink.success) {
                    toast.success('¡Vinculado!', 'El ciudadano ha sido asignado a este puntero.');
                    await loadVotantesPanel(punteroId);
                } else {
                    toast.error('Error', jsonLink.error || 'No se pudo vincular la persona.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

async function loadAdvancedFilterOptions() {
    // 1. Circuito Options
    try {
        const res = await fetch(`${apiBase}/social/circuitos`);
        const json = await res.json();
        const select = document.getElementById('filter-circuito');
        if (select && json.success && json.data) {
            select.innerHTML = '<option value="">Todos los Circuitos</option>';
            json.data.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c;
                opt.textContent = c;
                select.appendChild(opt);
            });
        }
    } catch(e){ console.error(e); }

    // 3. Demanda Options (tipos de gestion)
    try {
        const res = await fetch(`${apiBase}/social/tipos-gestion`);
        const json = await res.json();
        const select = document.getElementById('filter-demanda-pendiente');
        if (select && json.success && json.data) {
            select.innerHTML = '<option value="">Cualquier Ayuda</option>';
            json.data.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.id;
                opt.textContent = t.nombre;
                select.appendChild(opt);
            });
        }
    } catch(e){ console.error(e); }

    // 4. Puntero Options
    try {
        const res = await fetch(`${apiBase}/social/punteros`);
        const json = await res.json();
        const select = document.getElementById('filter-puntero');
        if (select && json.success && json.data) {
            select.innerHTML = '<option value="">Todos los Referentes</option>';
            json.data.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = `${p.apellido}, ${p.nombre}`;
                select.appendChild(opt);
            });
        }
    } catch(e){ console.error(e); }
}

async function loadTimelinePanel(personaId) {
    const panel = document.getElementById('timeline-panel');
    if (!panel) return;

    panel.innerHTML = `
        <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px;">
            <i data-lucide="clock" style="color: var(--primary); width: 20px; height: 20px;"></i>
            Historial de Actividades (Línea de Tiempo)
        </h3>
        <div class="btn-spinner" style="margin: 20px auto; border-top-color: var(--primary);"></div>
    `;
    if (window.lucide) window.lucide.createIcons();

    try {
        const res = await fetch(`${apiBase}/social/personas/${personaId}/timeline`);
        const json = await res.json();

        if (json.success && json.data) {
            renderTimelinePanel(personaId, json.data);
        } else {
            panel.innerHTML = `<p style="color: var(--danger);">Error al cargar la línea de tiempo.</p>`;
        }
    } catch (err) {
        console.error(err);
        panel.innerHTML = `<p style="color: var(--danger);">Error de conexión.</p>`;
    }
}

function renderTimelinePanel(personaId, timeline) {
    const panel = document.getElementById('timeline-panel');
    if (!panel) return;

    let itemsHtml = '';
    if (timeline.length === 0) {
        itemsHtml = `
            <p style="color: var(--text-muted); font-size: 13px; text-align: center; padding: 20px 0;">
                No hay actividades registradas en el historial de este ciudadano.
            </p>
        `;
    } else {
        itemsHtml = '<div style="position: relative; padding-left: 20px; border-left: 2px dashed var(--border-color); display: flex; flex-direction: column; gap: 20px; margin-top: 16px; margin-left: 10px;">';
        
        timeline.forEach(item => {
            let itemBg = 'rgba(148, 163, 184, 0.15)';
            let itemGlow = '#94a3b8';
            let itemColor = 'var(--text-secondary)';
            let itemIcon = 'circle';
            let itemTitle = 'Actividad';

            if (item.tipo === 'nota') {
                itemBg = 'rgba(59, 130, 246, 0.15)';
                itemGlow = '#3b82f6';
                itemColor = '#3b82f6';
                itemIcon = 'file-text';
                itemTitle = 'Nota de Seguimiento';
            } else if (item.tipo === 'visita') {
                itemBg = 'rgba(245, 158, 11, 0.15)';
                itemGlow = '#f59e0b';
                itemColor = '#f59e0b';
                itemIcon = 'map-pin';
                const resultText = item.extra_estado ? item.extra_estado.toUpperCase() : 'CONTACTADO';
                itemTitle = `Visita Registrada: ${item.extra_tipo || 'General'} - [${resultText}]`;
            } else if (item.tipo === 'gestion') {
                itemBg = 'rgba(168, 85, 247, 0.15)';
                itemGlow = '#a855f7';
                itemColor = '#a855f7';
                itemIcon = 'activity';
                itemTitle = `Demanda de Asistencia: ${item.extra_tipo} - [${item.extra_estado}]`;
            } else if (item.tipo === 'entrega') {
                itemBg = 'rgba(16, 185, 129, 0.15)';
                itemGlow = '#10b981';
                itemColor = '#10b981';
                itemIcon = 'gift';
                itemTitle = `Beneficio Entregado: ${item.extra_tipo}`;
            }

            itemsHtml += `
                <div style="position: relative; text-align: left;">
                    <!-- Bullet indicator -->
                    <span style="position: absolute; left: -29px; top: 2px; width: 18px; height: 18px; border-radius: 50%; background: ${itemBg}; border: 3px solid var(--bg-card); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 6px ${itemGlow};">
                        <i data-lucide="${itemIcon}" style="width: 10px; height: 10px; color: ${itemColor};"></i>
                    </span>
                    <!-- Content -->
                    <div style="font-size: 13px;">
                        <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 8px;">
                            <span style="font-weight: 600; color: var(--text-primary);">${escapeHtml(itemTitle)}</span>
                            <span style="font-size: 10px; color: var(--text-muted); font-family: monospace;">${escapeHtml(formatDateWithTime(item.date))}</span>
                        </div>
                        <p style="margin: 4px 0 0 0; color: var(--text-secondary); line-height: 1.4; white-space: pre-wrap;">${escapeHtml(item.content)}</p>
                        <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px;">Registrado por: <strong>${escapeHtml(item.operator || 'Sistema')}</strong></div>
                    </div>
                </div>
            `;
        });
        
        itemsHtml += '</div>';
    }

    panel.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
            <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px; margin: 0;">
                <i data-lucide="clock" style="color: var(--primary); width: 20px; height: 20px;"></i>
                Historial de Actividades
            </h3>
            <div style="display: flex; gap: 8px;">
                <button id="btn-add-nota" class="btn" style="padding: 6px 12px; font-size: 12px; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
                    <i data-lucide="file-plus" style="width: 14px; height: 14px; margin-right: 4px;"></i> Nota
                </button>
                <button id="btn-add-visita" class="btn" style="padding: 6px 12px; font-size: 12px; background: var(--warning-soft); color: var(--warning); border: 1px solid var(--warning-soft);">
                    <i data-lucide="footprints" style="width: 14px; height: 14px; margin-right: 4px;"></i> Visita
                </button>
            </div>
        </div>
        <div style="margin-top: 10px;">
            ${itemsHtml}
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    document.getElementById('btn-add-nota').addEventListener('click', () => handleAddNotaModal(personaId));
    document.getElementById('btn-add-visita').addEventListener('click', () => handleAddVisitaModal(personaId));
}

function formatDateWithTime(dateTimeStr) {
    if (!dateTimeStr) return '';
    const parts = dateTimeStr.split(' ');
    const dateParts = parts[0].split('-');
    if (dateParts.length === 3) {
        const dateFormatted = `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`;
        const timeFormatted = parts[1] ? parts[1].substring(0, 5) : '';
        return timeFormatted ? `${dateFormatted} - ${timeFormatted} hs` : dateFormatted;
    }
    return dateTimeStr;
}

async function handleAddNotaModal(personaId) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Agregar Nota de Seguimiento',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        html: `
            <div class="form-group" style="text-align: left; margin-top: 12px;">
                <label for="modal-nota-content" class="form-label" style="color: var(--text-secondary);">Detalle de la Nota *</label>
                <textarea id="modal-nota-content" class="form-input" style="height: 120px; resize: none; padding-left: 16px;" placeholder="Escribí aquí los detalles o novedades sobre el ciudadano..."></textarea>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Guardar Nota',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: 'var(--border-color)',
        preConfirm: () => {
            const nota = document.getElementById('modal-nota-content').value.trim();
            if (!nota) {
                window.Swal.showValidationMessage('La nota no puede estar vacía.');
                return false;
            }
            return { nota };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const { nota } = result.value;
            try {
                const res = await fetch(`${apiBase}/social/personas/${personaId}/notas`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: JSON.stringify({ nota })
                });

                const json = await res.json();
                if (json.success) {
                    toast.success('Nota Agregada', 'La nota de seguimiento se registró con éxito.');
                    loadTimelinePanel(personaId);
                } else {
                    toast.error('Error', json.error || 'No se pudo guardar la nota.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error de red', 'No pudimos conectar con el servidor.');
            }
        }
    });
}

async function handleAddVisitaModal(personaId) {
    if (!window.Swal) return;

    // Load visit types
    let tiposHtml = '<option value="">Seleccionar tipo...</option>';
    try {
        const res = await fetch(`${apiBase}/territory/tipos-visita`);
        const json = await res.json();
        if (json.success && json.data) {
            tiposHtml = json.data.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.nombre)}</option>`).join('');
        }
    } catch (e) { /* ignore */ }

    window.Swal.fire({
        title: 'Registrar Visita Territorial',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        width: '560px',
        html: `
            <div style="text-align: left; display: flex; flex-direction: column; gap: 14px; margin-top: 12px;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                    <div class="form-group" style="margin:0;">
                        <label for="modal-visita-tipo" class="form-label" style="color: var(--text-secondary);">Tipo de Visita</label>
                        <select id="modal-visita-tipo" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                            ${tiposHtml}
                        </select>
                    </div>
                    <div class="form-group" style="margin:0;">
                        <label for="modal-visita-resultado" class="form-label" style="color: var(--text-secondary);">Resultado *</label>
                        <select id="modal-visita-resultado" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                            <option value="contactado">Contactado</option>
                            <option value="ausente">Ausente</option>
                            <option value="rechazado">Rechazado</option>
                            <option value="reprogramar">Reprogramar</option>
                        </select>
                    </div>
                </div>

                <div class="form-group" style="margin:0;">
                    <label for="modal-visita-observacion" class="form-label" style="color: var(--text-secondary);">Observación / Bitácora *</label>
                    <textarea id="modal-visita-observacion" class="form-input" style="height: 90px; resize: none; padding-left: 16px;" placeholder="Comentá los detalles de la visita..."></textarea>
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                    <div class="form-group" style="margin:0;">
                        <label for="modal-visita-lat" class="form-label" style="color: var(--text-secondary);">Latitud (Opcional)</label>
                        <input type="number" step="any" id="modal-visita-lat" class="form-input" placeholder="-26.8">
                    </div>
                    <div class="form-group" style="margin:0;">
                        <label for="modal-visita-lng" class="form-label" style="color: var(--text-secondary);">Longitud (Opcional)</label>
                        <input type="number" step="any" id="modal-visita-lng" class="form-input" placeholder="-65.2">
                    </div>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Registrar Visita',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--warning)',
        cancelButtonColor: 'var(--border-color)',
        preConfirm: () => {
            const observacion = document.getElementById('modal-visita-observacion').value.trim();
            const resultado = document.getElementById('modal-visita-resultado').value;
            const tipoVisitaId = document.getElementById('modal-visita-tipo').value;
            const latitud = document.getElementById('modal-visita-lat').value.trim();
            const longitud = document.getElementById('modal-visita-lng').value.trim();

            if (!observacion) {
                window.Swal.showValidationMessage('La observación es obligatoria.');
                return false;
            }
            return { observacion, resultado, tipoVisitaId, latitud, longitud };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const { observacion, resultado, tipoVisitaId, latitud, longitud } = result.value;
            try {
                const payload = {
                    observacion,
                    resultado
                };
                if (tipoVisitaId) payload.tipo_visita_id = tipoVisitaId;
                if (latitud) payload.latitud = latitud;
                if (longitud) payload.longitud = longitud;

                const res = await fetch(`${apiBase}/social/personas/${personaId}/visitas`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: JSON.stringify(payload)
                });

                const json = await res.json();
                if (json.success) {
                    toast.success('Visita Registrada', 'La visita territorial se guardó correctamente.');
                    loadTimelinePanel(personaId);
                } else {
                    toast.error('Error', json.error || 'No se pudo guardar la visita.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error de red', 'No pudimos conectar con el servidor.');
            }
        }
    });
}

