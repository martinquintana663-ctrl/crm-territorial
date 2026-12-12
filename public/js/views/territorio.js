/* TERRITORIO VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

import { apiBase } from '../config.js';
import { escapeHtml } from '../utils/escape.js';

let map = null;
let markersGroup = null;
let schoolsGroup = null;
let searchHighlightGroup = null;
let geolocatedPeople = [];
let allSchools = [];
let markersMap = {};
let currentViewMode = 'markers';
let heatLayer = null;
let mapFetchController = null;
let searchFetchController = null;
let hasFittedInitialBounds = false;

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
        return;
    }

    // Reset state on view mount
    if (mapFetchController) mapFetchController.abort();
    if (searchFetchController) searchFetchController.abort();
    if (map) {
        try { map.remove(); } catch (_) {}
    }
    map = null;
    markersGroup = null;
    schoolsGroup = null;
    searchHighlightGroup = null;
    geolocatedPeople = [];
    allSchools = [];
    markersMap = {};
    currentViewMode = 'markers';
    heatLayer = null;
    hasFittedInitialBounds = false;

    container.innerHTML = `
            <!-- Main Content Panel -->
            <main class="main-content">
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Gestión Territorial</h1>
                        <p style="color: var(--text-secondary);">Mapa operativo de ciudadanos asistidos, red de punteros y grupos familiares</p>
                    </div>
                </header>

                <div style="margin-top: 24px;">
                    <div class="glass-card" style="display: flex; flex-direction: column; min-height: 540px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; gap: 16px; flex-wrap: wrap;">
                            <div>
                                <h3 style="font-family: 'Outfit'; margin: 0; display: flex; align-items: center; gap: 8px;">
                                    <i data-lucide="map" style="color: var(--primary); width: 20px; height: 20px;"></i>
                                    Mapa de Ubicaciones
                                </h3>
                                <div id="map-results-summary" style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">
                                    Cargando capas territoriales...
                                </div>
                            </div>
                            <!-- Search Input (server-side autocomplete for any geolocated citizen) -->
                            <div class="autocomplete-container" style="position: relative; width: 320px; max-width: 100%;">
                                <input type="text" id="map-search-input" class="form-input" placeholder="Buscar vecino por DNI o nombre..." autocomplete="off" style="padding-left: 16px; padding-right: 36px;">
                                <span style="position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none;">
                                    <i data-lucide="search" style="width: 16px; height: 16px;"></i>
                                </span>
                                <div id="map-search-suggestions" class="autocomplete-suggestions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: 1000; max-height: 260px; overflow-y: auto;"></div>
                            </div>
                        </div>

                        <!-- Map Filters Bar -->
                        <div style="display: flex; gap: 12px; margin-bottom: 16px; padding: 12px 14px; background: rgba(15, 23, 42, 0.06); border: 1px solid var(--border-color); border-radius: var(--radius-sm); align-items: center; justify-content: space-between; flex-wrap: wrap;">
                            <div style="display: flex; gap: 12px; align-items: center; flex-wrap: wrap;">
                                <!-- Category Filter (strictly relevant segments only) -->
                                <div class="form-group" style="margin: 0; display: flex; align-items: center; gap: 6px;">
                                    <label for="filter-map-categoria" class="form-label" style="margin: 0; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--text-muted);">Mostrar:</label>
                                    <select id="filter-map-categoria" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 34px; padding: 0 10px; margin: 0; min-width: 210px; font-size: 13px;">
                                        <option value="relevantes">Ayudados, Punteros y Familias</option>
                                        <option value="ayudados">Solo Ayudados (Gestiones)</option>
                                        <option value="punteros">Punteros Políticos y su Gente</option>
                                        <option value="familias">Grupos Familiares</option>
                                    </select>
                                </div>
                                <!-- Circuito Filter -->
                                <div class="form-group" style="margin: 0; display: flex; align-items: center; gap: 6px;">
                                    <label for="filter-map-circuito" class="form-label" style="margin: 0; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--text-muted);">Circuito:</label>
                                    <select id="filter-map-circuito" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 34px; padding: 0 10px; margin: 0; width: 130px; font-size: 13px;">
                                        <option value="all">Todos</option>
                                    </select>
                                </div>
                                <!-- Barrio Filter -->
                                <div class="form-group" style="margin: 0; display: flex; align-items: center; gap: 6px;">
                                    <label for="filter-map-barrio" class="form-label" style="margin: 0; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--text-muted);">Barrio:</label>
                                    <select id="filter-map-barrio" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 34px; padding: 0 10px; margin: 0; max-width: 190px; font-size: 13px;">
                                        <option value="all">Todos</option>
                                    </select>
                                </div>
                                <!-- Age Min Filter -->
                                <div class="form-group" style="margin: 0; display: flex; align-items: center; gap: 6px;">
                                    <label for="filter-map-age-min" class="form-label" style="margin: 0; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--text-muted);">Edad:</label>
                                    <input type="number" id="filter-map-age-min" class="form-input" style="height: 34px; width: 62px; padding: 0 8px; margin: 0; font-size: 13px;" placeholder="Min" min="0" max="120">
                                    <span style="color: var(--text-muted); font-size: 12px;">-</span>
                                    <input type="number" id="filter-map-age-max" class="form-input" style="height: 34px; width: 62px; padding: 0 8px; margin: 0; font-size: 13px;" placeholder="Max" min="0" max="120">
                                </div>
                                <button type="button" id="btn-clear-map-filters" class="btn" style="padding: 6px 10px; font-size: 12px; height: 34px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-secondary);" title="Limpiar filtros">
                                    <i data-lucide="rotate-ccw" style="width: 13px; height: 13px; margin-right: 4px;"></i>
                                    Limpiar
                                </button>
                            </div>
                            <!-- View Toggle (Heatmap vs Markers) -->
                            <div style="display: flex; gap: 8px;">
                                <button type="button" id="btn-toggle-markers" class="btn btn-primary" style="padding: 6px 12px; font-size: 12px; height: 34px;">
                                    <i data-lucide="map-pin" style="width: 14px; height: 14px; margin-right: 4px;"></i>
                                    Marcadores
                                </button>
                                <button type="button" id="btn-toggle-heatmap" class="btn" style="padding: 6px 12px; font-size: 12px; height: 34px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-secondary);">
                                    <i data-lucide="flame" style="width: 14px; height: 14px; margin-right: 4px;"></i>
                                    Calor
                                </button>
                            </div>
                        </div>

                        <div id="territory-map" style="flex-grow: 1; min-height: 460px; border-radius: var(--radius-md); border: 1px solid var(--border-color); z-index: 1;"></div>
                    </div>
                </div>
            </main>
    `;

    if (window.lucide) {
        window.lucide.createIcons({ node: container });
    }

    setupMapSearch();
    setupMapFilters();
    await initMap();
}

async function initMap() {
    const mapContainer = document.getElementById('territory-map');
    if (!mapContainer) return;

    map = L.map('territory-map').setView([-26.8241, -65.2222], 13);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
    }).addTo(map);

    markersGroup = L.layerGroup().addTo(map);
    schoolsGroup = L.layerGroup().addTo(map);
    searchHighlightGroup = L.layerGroup().addTo(map);

    // Legend Control (only active operational categories + electoral schools)
    const legend = L.control({ position: 'bottomright' });
    legend.onAdd = function () {
        const div = L.DomUtil.create('div', 'info legend');
        div.style.background = 'rgba(30, 30, 36, 0.92)';
        div.style.backdropFilter = 'blur(8px)';
        div.style.border = '1px solid var(--border-color)';
        div.style.borderRadius = 'var(--radius-md)';
        div.style.padding = '12px';
        div.style.color = '#ffffff';
        div.style.fontSize = '12px';
        div.style.fontFamily = "'Inter', sans-serif";
        div.style.boxShadow = 'var(--glass-shadow)';
        div.style.lineHeight = '1.8';
        div.style.zIndex = '999';

        div.innerHTML = `
            <h4 style="margin: 0 0 8px 0; font-family: 'Outfit'; font-size: 13px; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 4px; color: #93c5fd;">Referencias de Colores</h4>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #10b981; border: 2px solid #ffffff; box-shadow: 0 0 6px #10b981;"></span>
                <span><strong>Ayudados:</strong> Con gestiones registradas</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #f59e0b; border: 2px solid #ffffff; box-shadow: 0 0 6px #f59e0b;"></span>
                <span><strong>Punteros y su Gente:</strong> Referentes y vinculados</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #8b5cf6; border: 2px solid #ffffff; box-shadow: 0 0 6px #8b5cf6;"></span>
                <span><strong>Grupos Familiares:</strong> Con familia asignada</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; border-top: 1px solid rgba(255,255,255,0.1); margin-top: 6px; padding-top: 6px;">
                <span style="display: inline-block; width: 14px; height: 14px; border-radius: 4px; background: #ffd700; border: 2px solid #1e1e24; box-shadow: 0 0 6px #ffd700;"></span>
                <span><strong>Escuelas Electorales</strong></span>
            </div>
        `;
        return div;
    };
    legend.addTo(map);

    map.on('popupopen', (e) => {
        const popupEl = e.popup && e.popup.getElement ? e.popup.getElement() : null;
        if (window.lucide && popupEl) {
            window.lucide.createIcons({ node: popupEl });
        }
    });

    await Promise.all([
        loadFilterCatalogs(),
        loadEscuelasOnMap(),
        loadGeolocalizadosOnMap()
    ]);
}

function refreshMapIcons() {
    const mapEl = document.getElementById('territory-map');
    if (window.lucide && mapEl) {
        window.lucide.createIcons({ node: mapEl });
    }
}

async function loadFilterCatalogs() {
    const circuitoSelect = document.getElementById('filter-map-circuito');
    const barrioSelect = document.getElementById('filter-map-barrio');

    const [circRes, barrioRes] = await Promise.allSettled([
        fetch(`${apiBase}/social/circuitos`),
        fetch(`${apiBase}/territory/barrios-all`)
    ]);

    if (circuitoSelect && circRes.status === 'fulfilled') {
        try {
            const json = await circRes.value.json();
            if (json.success && Array.isArray(json.data)) {
                const circuitos = [...json.data].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }));
                circuitoSelect.innerHTML = '<option value="all">Todos</option>';
                circuitos.forEach(c => {
                    const opt = document.createElement('option');
                    opt.value = c;
                    opt.textContent = c;
                    circuitoSelect.appendChild(opt);
                });
            }
        } catch (err) {
            console.error('Error loading circuitos:', err);
        }
    }

    if (barrioSelect && barrioRes.status === 'fulfilled') {
        try {
            const json = await barrioRes.value.json();
            if (json.success && Array.isArray(json.data)) {
                const barrios = [...json.data].sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' }));
                barrioSelect.innerHTML = '<option value="all">Todos</option>';
                barrios.forEach(b => {
                    const opt = document.createElement('option');
                    opt.value = String(b.id);
                    opt.textContent = b.nombre;
                    barrioSelect.appendChild(opt);
                });
            }
        } catch (err) {
            console.error('Error loading barrios:', err);
        }
    }
}

function getInitialMapBounds(items) {
    const validPoints = [];
    const byLocality = new Map();

    items.forEach(p => {
        const lat = parseFloat(p.latitud);
        const lng = parseFloat(p.longitud);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return;

        const point = [lat, lng];
        validPoints.push(point);

        const localityKey = typeof p.localidad === 'string' ? p.localidad.trim().toLowerCase() : '';
        if (localityKey) {
            if (!byLocality.has(localityKey)) {
                byLocality.set(localityKey, []);
            }
            byLocality.get(localityKey).push(point);
        }
    });

    let majorityBounds = [];
    byLocality.forEach(points => {
        if (points.length > majorityBounds.length) {
            majorityBounds = points;
        }
    });

    return majorityBounds.length > 0 ? majorityBounds : validPoints;
}

function buildFilterQueryParams() {
    const params = new URLSearchParams();
    const categoria = document.getElementById('filter-map-categoria')?.value || 'relevantes';
    const circuito = document.getElementById('filter-map-circuito')?.value || 'all';
    const barrioId = document.getElementById('filter-map-barrio')?.value || 'all';
    const ageMin = document.getElementById('filter-map-age-min')?.value.trim() || '';
    const ageMax = document.getElementById('filter-map-age-max')?.value.trim() || '';

    params.set('categoria', categoria);
    if (circuito !== 'all') params.set('circuito', circuito);
    if (barrioId !== 'all') params.set('barrio_id', barrioId);
    if (ageMin !== '') params.set('edad_min', ageMin);
    if (ageMax !== '') params.set('edad_max', ageMax);

    return params;
}

async function loadGeolocalizadosOnMap() {
    if (!map || !markersGroup) return;

    if (mapFetchController) {
        mapFetchController.abort();
    }
    mapFetchController = new AbortController();

    const summaryEl = document.getElementById('map-results-summary');
    if (summaryEl) {
        summaryEl.textContent = 'Actualizando puntos del mapa...';
    }

    try {
        const params = buildFilterQueryParams();
        const res = await fetch(`${apiBase}/territory/geolocalizados?${params.toString()}`, {
            signal: mapFetchController.signal
        });
        const json = await res.json();

        if (json.success && Array.isArray(json.data)) {
            geolocatedPeople = json.data;
            renderCurrentMapLayer(json.meta || null);

            if (!hasFittedInitialBounds && map) {
                const bounds = getInitialMapBounds(geolocatedPeople.length > 0 ? geolocatedPeople : allSchools);
                if (bounds.length > 0) {
                    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
                    hasFittedInitialBounds = true;
                }
            }
        } else {
            if (summaryEl) summaryEl.textContent = 'No se pudieron cargar los puntos del mapa.';
        }
    } catch (error) {
        if (error.name === 'AbortError') return;
        console.error('Error loading map geolocated markers:', error);
        if (summaryEl) summaryEl.textContent = 'Error de conexión al cargar el mapa.';
        toast.error('Error del Mapa', 'No se pudieron cargar los ciudadanos geolocalizados.');
    }
}

async function loadEscuelasOnMap() {
    if (!map || !schoolsGroup) return;

    try {
        const res = await fetch(`${apiBase}/territory/escuelas`);
        const json = await res.json();

        if (json.success && Array.isArray(json.data)) {
            allSchools = json.data;
            renderSchoolsForCurrentFilter();
            if (!hasFittedInitialBounds && geolocatedPeople.length === 0 && allSchools.length > 0 && map) {
                const bounds = getInitialMapBounds(allSchools);
                if (bounds.length > 0) {
                    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
                }
            }
        }
    } catch (error) {
        console.error('Error loading schools on map:', error);
    }
}

function renderSchoolsForCurrentFilter() {
    const circuitoFilter = document.getElementById('filter-map-circuito')?.value || 'all';
    if (circuitoFilter === 'all') {
        renderEscuelasOnMap(allSchools);
    } else {
        const activeSchoolNames = new Set(geolocatedPeople.map(p => p.escuela_votacion).filter(Boolean));
        const filteredSchools = activeSchoolNames.size > 0
            ? allSchools.filter(s => activeSchoolNames.has(s.nombre))
            : allSchools;
        renderEscuelasOnMap(filteredSchools);
    }
}

function renderEscuelasOnMap(list) {
    if (!map || !schoolsGroup) return;

    schoolsGroup.clearLayers();

    list.forEach(s => {
        const lat = parseFloat(s.latitud);
        const lng = parseFloat(s.longitud);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return;

        const schoolIcon = L.divIcon({
            html: `<div style="background-color: #ffd700; width: 22px; height: 22px; border: 3px solid #1e1e24; border-radius: 6px; box-shadow: 0 0 12px #ffd700; display: flex; align-items: center; justify-content: center;"><i data-lucide="school" style="width: 12px; height: 12px; color: #1e1e24;"></i></div>`,
            className: 'custom-school-marker',
            iconSize: [26, 26],
            iconAnchor: [13, 13]
        });

        L.marker([lat, lng], { icon: schoolIcon })
            .bindPopup(() => `
                <div style="color: #ffffff; font-family: 'Inter', sans-serif; min-width: 200px; padding: 4px;">
                    <h4 style="margin: 0 0 6px 0; font-family: 'Outfit'; font-size: 14px; border-bottom: 1px solid var(--border-color); padding-bottom: 4px; display: flex; align-items: center; gap: 6px; color: #ffd700;">
                        <i data-lucide="school" style="width: 14px; height: 14px;"></i>
                        ${escapeHtml(s.nombre)}
                    </h4>
                    <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 500;">Establecimiento Electoral</p>
                    <p style="margin: 0; font-size: 11px; color: var(--text-secondary);"><i data-lucide="map-pin" style="width: 10px; height: 10px; display:inline; vertical-align:middle; margin-right: 2px;"></i> ${escapeHtml(s.direccion || 'Dirección sin registrar')}</p>
                    <p style="margin: 2px 0 0 0; font-size: 11px; color: var(--text-secondary);">${escapeHtml(s.localidad)}</p>
                </div>
            `)
            .addTo(schoolsGroup);
    });

    refreshMapIcons();
}

function calcularEdad(fechaNac) {
    const birth = new Date(fechaNac);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
        age--;
    }
    return age;
}

function getLocationColor(personas) {
    const hasHelped = personas.some(p => parseInt(p.total_gestiones || 0, 10) > 0);
    const hasPuntero = personas.some(p => Number(p.es_puntero) === 1 || p.puntero_id !== null);
    const hasFamilia = personas.some(p => p.familia_id !== null || Boolean(p.nombre_familia));

    if (hasHelped) return '#10b981'; // Verde: Ayudados
    if (hasPuntero) return '#f59e0b'; // Naranja: Punteros y su gente
    if (hasFamilia) return '#8b5cf6'; // Violeta: Grupos Familiares
    return '#3b82f6'; // Azul: Búsqueda puntual
}

function buildLocationPopupHtml(loc, markerColor) {
    let html = `
        <div style="color: #ffffff; font-family: 'Inter', sans-serif; min-width: 240px;">
            <h4 style="margin: 0 0 6px 0; font-family: 'Outfit'; font-size: 14px; border-bottom: 1px solid var(--border-color); padding-bottom: 4px; display: flex; align-items: center; gap: 6px;">
                <i data-lucide="map-pin" style="width: 14px; height: 14px; color: ${markerColor};"></i>
                ${escapeHtml(loc.calle)} ${escapeHtml(loc.numero || '')}
            </h4>
            <p style="margin: 0 0 10px 0; font-size: 11px; color: var(--text-muted);">${escapeHtml(loc.barrio)} (${escapeHtml(loc.localidad)})</p>
            <div style="display: flex; flex-direction: column; gap: 8px; max-height: 210px; overflow-y: auto; padding-right: 4px;">
    `;

    loc.personas.forEach(pers => {
        const edad = pers.fecha_nacimiento ? `${calcularEdad(pers.fecha_nacimiento)} años` : 'Edad N/A';
        const tel = pers.telefono || 'Sin teléfono';
        const personaIdNum = Number(pers.id) || 0;
        const totalGestionesNum = Number(pers.total_gestiones) || 0;

        const badges = [];
        if (Number(pers.es_puntero) === 1) {
            badges.push(`<span style="font-size: 10px; background: rgba(245, 158, 11, 0.2); color: #fbbf24; padding: 2px 6px; border-radius: 4px; font-weight: 600;">Puntero Político</span>`);
        } else if (pers.puntero_id !== null) {
            badges.push(`<span style="font-size: 10px; background: rgba(245, 158, 11, 0.15); color: #fcd34d; padding: 2px 6px; border-radius: 4px; font-weight: 600;">Gente de Puntero</span>`);
        }
        if (pers.nombre_familia) {
            badges.push(`<span style="font-size: 10px; background: rgba(139, 92, 246, 0.22); color: #c4b5fd; padding: 2px 6px; border-radius: 4px; font-weight: 600;">Fam: ${escapeHtml(pers.nombre_familia)}</span>`);
        }
        const badgesHtml = badges.length > 0
            ? `<div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px;">${badges.join('')}</div>`
            : '';

        let electoralInfoHtml = '';
        if (pers.escuela_votacion || pers.mesa_votacion || pers.circuito_votacion) {
            const esc = escapeHtml(pers.escuela_votacion || 'N/A');
            const mesa = escapeHtml(pers.mesa_votacion || 'N/A');
            const circ = escapeHtml(pers.circuito_votacion || 'N/A');
            electoralInfoHtml = `
                <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px; border-top: 1px dashed rgba(255,255,255,0.08); padding-top: 4px;">
                    <span style="font-weight: 500;">Escuela:</span> ${esc} |
                    <span style="font-weight: 500;">Mesa:</span> ${mesa} |
                    <span style="font-weight: 500;">Circ:</span> ${circ}
                </div>
            `;
        }

        html += `
            <div style="border-top: 1px dashed rgba(255,255,255,0.1); padding-top: 8px;">
                <div style="font-weight: 600; font-size: 13px; color: ${totalGestionesNum > 0 ? '#6ee7b7' : '#e2e8f0'};">${escapeHtml(pers.apellido)}, ${escapeHtml(pers.nombre)}</div>
                <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">
                    <span>DNI: ${escapeHtml(pers.dni)}</span> | <span>${escapeHtml(edad)}</span>
                </div>
                <div style="font-size: 11px; color: var(--text-secondary);">${escapeHtml(tel)}</div>
                ${badgesHtml}
                ${electoralInfoHtml}
                <div style="margin-top: 6px; display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 11px; color: var(--text-muted);">${totalGestionesNum} gestiones</span>
                    <a href="/personas" data-link onclick="window.pendingDetailPersonaId = ${personaIdNum};" class="btn btn-primary" style="padding: 4px 8px; font-size: 10px; cursor: pointer; border-radius: var(--radius-sm); text-decoration: none; display: inline-block;">
                        Ver Ficha
                    </a>
                </div>
            </div>
        `;
    });

    html += `
            </div>
        </div>
    `;
    return html;
}

function setupMapSearch() {
    const input = document.getElementById('map-search-input');
    const suggestionsBox = document.getElementById('map-search-suggestions');
    if (!input || !suggestionsBox) return;

    let searchTimer = null;

    const triggerSearch = () => {
        const query = input.value.trim();
        if (query.length < 2) {
            suggestionsBox.style.display = 'none';
            return;
        }

        if (searchFetchController) {
            searchFetchController.abort();
        }
        searchFetchController = new AbortController();

        suggestionsBox.innerHTML = `<div style="padding: 10px 16px; font-size: 12px; color: var(--text-muted); text-align: center;">Buscando...</div>`;
        suggestionsBox.style.display = 'block';

        fetch(`${apiBase}/territory/geolocalizados?q=${encodeURIComponent(query)}`, {
            signal: searchFetchController.signal
        })
            .then(r => r.json())
            .then(json => {
                if (json.success && Array.isArray(json.data)) {
                    renderMapSuggestions(json.data);
                } else {
                    renderMapSuggestions([]);
                }
            })
            .catch(err => {
                if (err.name !== 'AbortError') {
                    console.error('Error searching map citizens:', err);
                    suggestionsBox.style.display = 'none';
                }
            });
    };

    input.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(triggerSearch, 250);
    });

    document.addEventListener('click', e => {
        if (!e.target.closest('#map-search-input') && !e.target.closest('#map-search-suggestions')) {
            suggestionsBox.style.display = 'none';
        }
    });

    input.addEventListener('focus', () => {
        if (input.value.trim().length >= 2) {
            triggerSearch();
        }
    });

    function renderMapSuggestions(list) {
        suggestionsBox.innerHTML = '';
        if (list.length === 0) {
            suggestionsBox.innerHTML = `
                <div style="padding: 10px 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
                    No se encontraron ciudadanos geolocalizados.
                </div>
            `;
            suggestionsBox.style.display = 'block';
            return;
        }

        list.forEach(p => {
            const div = document.createElement('div');
            div.className = 'suggestion-item';
            div.innerHTML = `
                <span>${escapeHtml(p.apellido)}, ${escapeHtml(p.nombre)}</span>
                <span class="suggestion-sub">DNI: ${escapeHtml(p.dni)} · ${escapeHtml(p.barrio_nombre || '')}</span>
            `;
            div.addEventListener('click', () => {
                input.value = `${p.apellido}, ${p.nombre}`;
                suggestionsBox.style.display = 'none';
                focusCitizenOnMap(p);
            });
            suggestionsBox.appendChild(div);
        });

        suggestionsBox.style.display = 'block';
    }
}

function focusCitizenOnMap(person) {
    if (!map) return;

    const existingMarker = markersMap[person.id];
    if (existingMarker && currentViewMode === 'markers') {
        if (searchHighlightGroup) searchHighlightGroup.clearLayers();
        map.setView(existingMarker.getLatLng(), 16);
        existingMarker.openPopup();
        return;
    }

    const lat = parseFloat(person.latitud);
    const lng = parseFloat(person.longitud);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
        toast.error('Sin coordenadas', 'Esta persona no posee una ubicación georreferenciada.');
        return;
    }

    if (searchHighlightGroup) {
        searchHighlightGroup.clearLayers();
        const loc = {
            lat,
            lng,
            calle: person.calle,
            numero: person.numero,
            barrio: person.barrio_nombre,
            localidad: person.localidad,
            personas: [person]
        };
        const color = getLocationColor([person]);
        const highlightIcon = L.divIcon({
            html: `<div style="background-color: ${color}; width: 18px; height: 18px; border: 3px solid #ffffff; border-radius: 50%; box-shadow: 0 0 14px ${color};"></div>`,
            className: 'custom-map-marker',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        });
        const tempMarker = L.marker([lat, lng], { icon: highlightIcon })
            .bindPopup(() => buildLocationPopupHtml(loc, color))
            .addTo(searchHighlightGroup);

        map.setView([lat, lng], 16);
        tempMarker.openPopup();
    }
}

async function loadHeatmapPlugin() {
    if (L.heatLayer) return true;
    return new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js';
        script.integrity = 'sha384-mFKkGiGvT5vo1fEyGCD3hshDdKmW3wzXW/x+fWriYJArD0R3gawT6lMvLboM22c0';
        script.crossOrigin = 'anonymous';
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.head.appendChild(script);
    });
}

function setupMapFilters() {
    const categoriaSelect = document.getElementById('filter-map-categoria');
    const circuitoSelect = document.getElementById('filter-map-circuito');
    const barrioSelect = document.getElementById('filter-map-barrio');
    const ageMinInput = document.getElementById('filter-map-age-min');
    const ageMaxInput = document.getElementById('filter-map-age-max');
    const clearBtn = document.getElementById('btn-clear-map-filters');
    const btnMarkers = document.getElementById('btn-toggle-markers');
    const btnHeatmap = document.getElementById('btn-toggle-heatmap');

    if (!categoriaSelect || !ageMinInput || !ageMaxInput || !btnMarkers || !btnHeatmap) return;

    let ageDebounce = null;
    const onAgeChange = () => {
        clearTimeout(ageDebounce);
        ageDebounce = setTimeout(loadGeolocalizadosOnMap, 350);
    };

    categoriaSelect.addEventListener('change', loadGeolocalizadosOnMap);
    if (circuitoSelect) circuitoSelect.addEventListener('change', loadGeolocalizadosOnMap);
    if (barrioSelect) barrioSelect.addEventListener('change', loadGeolocalizadosOnMap);
    ageMinInput.addEventListener('input', onAgeChange);
    ageMaxInput.addEventListener('input', onAgeChange);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            categoriaSelect.value = 'relevantes';
            if (circuitoSelect) circuitoSelect.value = 'all';
            if (barrioSelect) barrioSelect.value = 'all';
            ageMinInput.value = '';
            ageMaxInput.value = '';
            const searchInput = document.getElementById('map-search-input');
            if (searchInput) searchInput.value = '';
            if (searchHighlightGroup) searchHighlightGroup.clearLayers();
            loadGeolocalizadosOnMap();
        });
    }

    btnMarkers.addEventListener('click', () => {
        currentViewMode = 'markers';
        btnMarkers.className = 'btn btn-primary';
        btnMarkers.style.background = '';
        btnMarkers.style.borderColor = '';
        btnMarkers.style.color = '';
        btnHeatmap.className = 'btn';
        btnHeatmap.style.background = 'var(--bg-surface)';
        btnHeatmap.style.borderColor = 'var(--border-color)';
        btnHeatmap.style.color = 'var(--text-secondary)';
        renderCurrentMapLayer();
    });

    btnHeatmap.addEventListener('click', () => {
        currentViewMode = 'heatmap';
        btnHeatmap.className = 'btn btn-primary';
        btnHeatmap.style.background = '';
        btnHeatmap.style.borderColor = '';
        btnHeatmap.style.color = '';
        btnMarkers.className = 'btn';
        btnMarkers.style.background = 'var(--bg-surface)';
        btnMarkers.style.borderColor = 'var(--border-color)';
        btnMarkers.style.color = 'var(--text-secondary)';
        renderCurrentMapLayer();
    });
}

function renderCurrentMapLayer(meta = null) {
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();
    if (heatLayer && map.hasLayer(heatLayer)) {
        map.removeLayer(heatLayer);
    }
    markersMap = {};

    const summaryEl = document.getElementById('map-results-summary');

    if (currentViewMode === 'heatmap') {
        const heatPoints = geolocatedPeople
            .map(p => [parseFloat(p.latitud), parseFloat(p.longitud), 0.5])
            .filter(([lat, lng]) => !Number.isNaN(lat) && !Number.isNaN(lng));

        loadHeatmapPlugin().then(loaded => {
            if (loaded && L.heatLayer && currentViewMode === 'heatmap') {
                heatLayer = L.heatLayer(heatPoints, {
                    radius: 25,
                    blur: 15,
                    maxZoom: 17
                }).addTo(map);
            } else if (!loaded) {
                toast.error('Error del Mapa', 'No se pudo cargar la capa de calor.');
            }
        });

        if (summaryEl) {
            const extra = meta?.truncado ? ` (tope ${meta.limite.toLocaleString('es-AR')} — refiná con filtros)` : '';
            summaryEl.textContent = `Mapa de calor: ${geolocatedPeople.length.toLocaleString('es-AR')} ciudadanos filtrados${extra}`;
        }
    } else {
        const locations = {};
        geolocatedPeople.forEach(p => {
            const lat = parseFloat(p.latitud);
            const lng = parseFloat(p.longitud);
            if (Number.isNaN(lat) || Number.isNaN(lng)) return;

            const key = `${lat},${lng}`;
            if (!locations[key]) {
                locations[key] = {
                    lat,
                    lng,
                    calle: p.calle,
                    numero: p.numero,
                    barrio: p.barrio_nombre,
                    localidad: p.localidad,
                    personas: []
                };
            }
            locations[key].personas.push(p);
        });

        const locationValues = Object.values(locations);

        locationValues.forEach(loc => {
            const markerColor = getLocationColor(loc.personas);
            const customIcon = L.divIcon({
                html: `<div style="background-color: ${markerColor}; width: 14px; height: 14px; border: 3px solid #ffffff; border-radius: 50%; box-shadow: 0 0 8px ${markerColor};"></div>`,
                className: 'custom-map-marker',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            });

            const marker = L.marker([loc.lat, loc.lng], { icon: customIcon })
                .bindPopup(() => buildLocationPopupHtml(loc, markerColor))
                .addTo(markersGroup);

            loc.personas.forEach(pers => {
                markersMap[pers.id] = marker;
            });
        });

        if (summaryEl) {
            if (geolocatedPeople.length === 0) {
                summaryEl.textContent = 'No hay ciudadanos en esta categoría/filtro (usá el buscador superior para ubicar a cualquier vecino).';
            } else {
                const extra = meta?.truncado ? ` (límite ${meta.limite.toLocaleString('es-AR')} — refiná con filtros)` : '';
                summaryEl.textContent = `Mostrando ${geolocatedPeople.length.toLocaleString('es-AR')} ciudadanos en ${locationValues.length.toLocaleString('es-AR')} ubicaciones${extra}`;
            }
        }
    }

    renderSchoolsForCurrentFilter();
}
