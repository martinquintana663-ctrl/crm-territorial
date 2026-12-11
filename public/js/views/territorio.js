/* TERRITORIO VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

import { apiBase } from '../config.js';
import { escapeHtml } from '../utils/escape.js';

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
        return;
    }

    container.innerHTML = `

            <!-- Main Content Panel -->
            <main class="main-content">
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Gestión Territorial</h1>
                        <p style="color: var(--text-secondary);">Administración y catalogación de domicilios y barrios por organización</p>
                    </div>
                </header>

                <div style="margin-top: 24px;">
                    <!-- Right: Mapa Territorial -->
                    <div class="glass-card" style="display: flex; flex-direction: column; min-height: 500px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; gap: 16px; flex-wrap: wrap;">
                            <h3 style="font-family: 'Outfit'; margin: 0; display: flex; align-items: center; gap: 8px;">
                                <i data-lucide="map" style="color: var(--primary); width: 20px; height: 20px;"></i>
                                Mapa de Ubicaciones
                            </h3>
                            <!-- Search Input -->
                            <div class="autocomplete-container" style="position: relative; width: 300px;">
                                <input type="text" id="map-search-input" class="form-input" placeholder="Buscar por DNI o nombre..." autocomplete="off" style="padding-left: 16px; padding-right: 36px;">
                                <span style="position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none;">
                                    <i data-lucide="search" style="width: 16px; height: 16px;"></i>
                                </span>
                                <div id="map-search-suggestions" class="autocomplete-suggestions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: 1000; max-height: 250px; overflow-y: auto;"></div>
                            </div>
                        </div>

                        <!-- Map Filters Bar -->
                        <div style="display: flex; gap: 16px; margin-bottom: 16px; padding: 12px; background: rgba(0, 0, 0, 0.15); border-radius: var(--radius-sm); align-items: center; justify-content: space-between; flex-wrap: wrap;">
                            <div style="display: flex; gap: 12px; align-items: center; flex-wrap: wrap;">
                                <!-- Help Status Filter -->
                                <div class="form-group" style="margin: 0; display: flex; align-items: center; gap: 8px;">
                                    <label for="filter-map-helped" class="form-label" style="margin: 0; font-size: 11px; font-weight: 500; text-transform: uppercase;">Ayuda:</label>
                                    <select id="filter-map-helped" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 34px; padding: 0 10px; margin: 0; width: 140px; font-size: 13px;">
                                        <option value="all">Todos</option>
                                        <option value="helped">Ayudados (Verde)</option>
                                        <option value="not_helped">Sin Ayuda (Gris/Amarillo)</option>
                                    </select>
                                </div>
                                <!-- Circuito Filter -->
                                <div class="form-group" style="margin: 0; display: flex; align-items: center; gap: 8px;">
                                    <label for="filter-map-circuito" class="form-label" style="margin: 0; font-size: 11px; font-weight: 500; text-transform: uppercase;">Circuito:</label>
                                    <select id="filter-map-circuito" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 34px; padding: 0 10px; margin: 0; width: 140px; font-size: 13px;">
                                        <option value="all">Todos</option>
                                    </select>
                                </div>
                                <!-- Age Min Filter -->
                                <div class="form-group" style="margin: 0; display: flex; align-items: center; gap: 8px;">
                                    <label for="filter-map-age-min" class="form-label" style="margin: 0; font-size: 11px; font-weight: 500; text-transform: uppercase;">Edad Min:</label>
                                    <input type="number" id="filter-map-age-min" class="form-input" style="height: 34px; width: 60px; padding: 0 8px; margin: 0; font-size: 13px;" placeholder="0" min="0" max="120">
                                </div>
                                <!-- Age Max Filter -->
                                <div class="form-group" style="margin: 0; display: flex; align-items: center; gap: 8px;">
                                    <label for="filter-map-age-max" class="form-label" style="margin: 0; font-size: 11px; font-weight: 500; text-transform: uppercase;">Max:</label>
                                    <input type="number" id="filter-map-age-max" class="form-input" style="height: 34px; width: 60px; padding: 0 8px; margin: 0; font-size: 13px;" placeholder="99" min="0" max="120">
                                </div>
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

                        <div id="territory-map" style="flex-grow: 1; min-height: 430px; border-radius: var(--radius-md); border: 1px solid var(--border-color); z-index: 1;"></div>
                    </div>
                </div>
            </main>
    `;

    if (window.lucide) {
        window.lucide.createIcons({ node: container });
    }

    // Load initial data
    initMap();


    // Attach Map Search listener
    setupMapSearch();

    // Attach Map Filters listeners
    setupMapFilters();
}

let map = null;
let markersGroup = null;
let schoolsGroup = null;
let geolocatedPeople = [];
let allSchools = [];
let markersMap = {};

// 2. Initialize Leaflet Map
async function initMap() {
    const mapContainer = document.getElementById('territory-map');
    if (!mapContainer) return;

    // Center map in Tucumán
    map = L.map('territory-map').setView([-26.8241, -65.2222], 13);

    // OpenStreetMap tile layer (dark-styled via CSS in dark mode)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
    }).addTo(map);

    markersGroup = L.layerGroup().addTo(map);
    schoolsGroup = L.layerGroup().addTo(map);

    // Add Legend Control
    const legend = L.control({ position: 'bottomright' });
    legend.onAdd = function (map) {
        const div = L.DomUtil.create('div', 'info legend');
        div.style.background = 'rgba(30, 30, 36, 0.9)';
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
            <h4 style="margin: 0 0 8px 0; font-family: 'Outfit'; font-size: 13px; border-bottom: 1px solid var(--border-color); padding-bottom: 4px; color: var(--primary);">Referencias de Colores</h4>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #10b981; border: 2px solid #ffffff; box-shadow: 0 0 6px #10b981;"></span>
                <span><strong>Ayudados:</strong> Con gestiones registradas</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #f59e0b; border: 2px solid #ffffff; box-shadow: 0 0 6px #f59e0b;"></span>
                <span><strong>Gente de Punteros:</strong> Vinculados a referentes</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #94a3b8; border: 2px solid #ffffff; box-shadow: 0 0 6px #94a3b8;"></span>
                <span><strong>Otros:</strong> Sin asignar / Sin ayuda</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; border-top: 1px solid rgba(255,255,255,0.05); margin-top: 6px; padding-top: 6px;">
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

    await loadGeolocalizadosOnMap();
    await loadEscuelasOnMap();
}

function refreshMapIcons() {
    const mapEl = document.getElementById('territory-map');
    if (window.lucide && mapEl) {
        window.lucide.createIcons({ node: mapEl });
    }
}

function getInitialMapBounds(people) {
    const validPoints = [];
    const byLocality = new Map();

    people.forEach(p => {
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

async function loadGeolocalizadosOnMap() {
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();
    markersMap = {};

    try {
        const res = await fetch(`${apiBase}/territory/geolocalizados`);
        const json = await res.json();

        if (json.success && json.data) {
            geolocatedPeople = json.data;
            populateCircuitoDropdown(geolocatedPeople);
            applyMapFilters();

            // Auto fit bounds initially to the locality with the most points
            const bounds = getInitialMapBounds(geolocatedPeople);
            if (bounds.length > 0 && map) {
                map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
            }
        }
    } catch (error) {
        console.error('Error loading map geolocated markers:', error);
        toast.error('Error del Mapa', 'No se pudieron cargar los ciudadanos geolocalizados.');
    }
}

function populateCircuitoDropdown(people) {
    const select = document.getElementById('filter-map-circuito');
    if (!select) return;

    // Get unique non-empty circuito values
    const circuitos = [...new Set(people.map(p => p.circuito_votacion).filter(Boolean))];
    circuitos.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

    // Reset select but keep the "Todos" option
    select.innerHTML = '<option value="all">Todos</option>';
    circuitos.forEach(c => {
        const option = document.createElement('option');
        option.value = c;
        option.textContent = c;
        select.appendChild(option);
    });
}

async function loadEscuelasOnMap() {
    if (!map || !schoolsGroup) return;

    try {
        const res = await fetch(`${apiBase}/territory/escuelas`);
        const json = await res.json();

        if (json.success && json.data) {
            allSchools = json.data;
            applyMapFilters();
        }
    } catch (error) {
        console.error('Error loading schools on map:', error);
    }
}

function renderEscuelasOnMap(list) {
    if (!map || !schoolsGroup) return;

    schoolsGroup.clearLayers();

    list.forEach(s => {
        const lat = parseFloat(s.latitud);
        const lng = parseFloat(s.longitud);

        const schoolIcon = L.divIcon({
            html: `<div style="background-color: #ffd700; width: 22px; height: 22px; border: 3px solid #1e1e24; border-radius: 6px; box-shadow: 0 0 12px #ffd700; display: flex; align-items: center; justify-content: center;"><i data-lucide="school" style="width: 12px; height: 12px; color: #1e1e24;"></i></div>`,
            className: 'custom-school-marker',
            iconSize: [26, 26],
            iconAnchor: [13, 13]
        });

        const popupHtml = `
            <div style="color: #ffffff; font-family: 'Inter', sans-serif; min-width: 200px; padding: 4px;">
                <h4 style="margin: 0 0 6px 0; font-family: 'Outfit'; font-size: 14px; border-bottom: 1px solid var(--border-color); padding-bottom: 4px; display: flex; align-items: center; gap: 6px; color: #ffd700;">
                    <i data-lucide="school" style="width: 14px; height: 14px;"></i>
                    ${escapeHtml(s.nombre)}
                </h4>
                <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 500;">Establecimiento Electoral</p>
                <p style="margin: 0; font-size: 11px; color: var(--text-secondary);"><i data-lucide="map-pin" style="width: 10px; height: 10px; display:inline; vertical-align:middle; margin-right: 2px;"></i> ${escapeHtml(s.direccion || 'Dirección sin registrar')}</p>
                <p style="margin: 2px 0 0 0; font-size: 11px; color: var(--text-secondary);">${escapeHtml(s.localidad)}</p>
            </div>
        `;

        L.marker([lat, lng], { icon: schoolIcon })
            .bindPopup(popupHtml)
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


// 7. Setup Map Search Autocomplete and locate marker
function normalizeText(str) {
    if (!str) return '';
    return str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[,.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function setupMapSearch() {
    const input = document.getElementById('map-search-input');
    const suggestionsBox = document.getElementById('map-search-suggestions');
    if (!input || !suggestionsBox) return;

    input.addEventListener('input', () => {
        const rawQuery = input.value;
        const normalizedQuery = normalizeText(rawQuery);
        const queryWords = normalizedQuery ? normalizedQuery.split(' ') : [];

        if (queryWords.length === 0) {
            suggestionsBox.style.display = 'none';
            return;
        }

        const filtered = geolocatedPeople.filter(p => {
            const combinedInfo = normalizeText(`${p.nombre} ${p.apellido} ${p.dni}`);
            return queryWords.every(word => combinedInfo.includes(word));
        });

        renderMapSuggestions(filtered);
    });

    // Close on click outside
    document.addEventListener('click', e => {
        if (!e.target.closest('#map-search-input') && !e.target.closest('#map-search-suggestions')) {
            suggestionsBox.style.display = 'none';
        }
    });

    input.addEventListener('focus', () => {
        const rawQuery = input.value;
        const normalizedQuery = normalizeText(rawQuery);
        const queryWords = normalizedQuery ? normalizedQuery.split(' ') : [];

        if (queryWords.length >= 1) {
            const filtered = geolocatedPeople.filter(p => {
                const combinedInfo = normalizeText(`${p.nombre} ${p.apellido} ${p.dni}`);
                return queryWords.every(word => combinedInfo.includes(word));
            });
            renderMapSuggestions(filtered);
        }
    });

    function renderMapSuggestions(list) {
        suggestionsBox.innerHTML = '';
        if (list.length === 0) {
            suggestionsBox.innerHTML = `
                <div style="padding: 10px 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
                    No se encontraron ciudadanos.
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
                <span class="suggestion-sub">DNI: ${escapeHtml(p.dni)}</span>
            `;
            div.addEventListener('click', () => {
                input.value = `${p.nombre} ${p.apellido}`;
                suggestionsBox.style.display = 'none';
                
                const marker = markersMap[p.id];
                if (marker) {
                    map.setView(marker.getLatLng(), 16);
                    marker.openPopup();
                } else {
                    toast.error('Sin coordenadas', 'Esta persona no posee una ubicación georreferenciada.');
                }
            });
            suggestionsBox.appendChild(div);
        });

        suggestionsBox.style.display = 'block';
    }
}

let currentViewMode = 'markers';
let heatLayer = null;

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
    const helpedSelect = document.getElementById('filter-map-helped');
    const circuitoSelect = document.getElementById('filter-map-circuito');
    const ageMinInput = document.getElementById('filter-map-age-min');
    const ageMaxInput = document.getElementById('filter-map-age-max');
    const btnMarkers = document.getElementById('btn-toggle-markers');
    const btnHeatmap = document.getElementById('btn-toggle-heatmap');

    if (!helpedSelect || !ageMinInput || !ageMaxInput || !btnMarkers || !btnHeatmap) return;

    // Filter change listeners
    helpedSelect.addEventListener('change', applyMapFilters);
    if (circuitoSelect) circuitoSelect.addEventListener('change', applyMapFilters);
    ageMinInput.addEventListener('input', applyMapFilters);
    ageMaxInput.addEventListener('input', applyMapFilters);

    // Toggle view modes
    btnMarkers.addEventListener('click', () => {
        currentViewMode = 'markers';
        btnMarkers.className = 'btn btn-primary';
        btnHeatmap.className = 'btn';
        btnHeatmap.style.background = 'var(--bg-surface)';
        btnHeatmap.style.borderColor = 'var(--border-color)';
        btnHeatmap.style.color = 'var(--text-secondary)';
        applyMapFilters();
    });

    btnHeatmap.addEventListener('click', () => {
        currentViewMode = 'heatmap';
        btnHeatmap.className = 'btn btn-primary';
        btnMarkers.className = 'btn';
        btnMarkers.style.background = 'var(--bg-surface)';
        btnMarkers.style.borderColor = 'var(--border-color)';
        btnMarkers.style.color = 'var(--text-secondary)';
        applyMapFilters();
    });
}

function applyMapFilters() {
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();
    if (heatLayer && map.hasLayer(heatLayer)) {
        map.removeLayer(heatLayer);
    }

    const helpedFilter = document.getElementById('filter-map-helped').value;
    const circuitoFilter = document.getElementById('filter-map-circuito') ? document.getElementById('filter-map-circuito').value : 'all';
    const ageMin = parseInt(document.getElementById('filter-map-age-min').value) || 0;
    const ageMax = parseInt(document.getElementById('filter-map-age-max').value) || 999;

    const filtered = geolocatedPeople.filter(p => {
        // Circuit filter
        if (circuitoFilter !== 'all' && p.circuito_votacion !== circuitoFilter) return false;

        // Age filter
        const edad = p.fecha_nacimiento ? calcularEdad(p.fecha_nacimiento) : null;
        if (edad !== null && (edad < ageMin || edad > ageMax)) return false;

        // Help status filter
        const totalGestiones = parseInt(p.total_gestiones || 0);
        if (helpedFilter === 'helped' && totalGestiones === 0) return false;
        if (helpedFilter === 'not_helped' && totalGestiones > 0) return false;

        return true;
    });

    if (currentViewMode === 'heatmap') {
        const heatPoints = filtered.map(p => [parseFloat(p.latitud), parseFloat(p.longitud), 0.5]);
        
        loadHeatmapPlugin().then(loaded => {
            if (loaded && L.heatLayer) {
                heatLayer = L.heatLayer(heatPoints, {
                    radius: 25,
                    blur: 15,
                    maxZoom: 17
                }).addTo(map);
            } else {
                toast.error('Error del Mapa', 'No se pudo cargar la capa de calor.');
            }
        });
    } else {
        const locations = {};
        filtered.forEach(p => {
            const key = `${p.latitud},${p.longitud}`;
            if (!locations[key]) {
                locations[key] = {
                    lat: parseFloat(p.latitud),
                    lng: parseFloat(p.longitud),
                    calle: p.calle,
                    numero: p.numero,
                    barrio: p.barrio_nombre,
                    localidad: p.localidad,
                    personas: []
                };
            }
            locations[key].personas.push(p);
        });

        markersMap = {};

        Object.values(locations).forEach(loc => {
            let markerColor = '#94a3b8'; // default Grey
            let markerGlow = '#94a3b8';
            
            const hasHelped = loc.personas.some(p => parseInt(p.total_gestiones || 0) > 0);
            const hasPuntero = loc.personas.some(p => p.puntero_id !== null);

            if (hasHelped) {
                markerColor = '#10b981'; // Green
                markerGlow = '#10b981';
            } else if (hasPuntero) {
                markerColor = '#f59e0b'; // Yellow/Orange
                markerGlow = '#f59e0b';
            }

            let popupHtml = `
                <div style="color: #ffffff; font-family: 'Inter', sans-serif; min-width: 230px;">
                    <h4 style="margin: 0 0 6px 0; font-family: 'Outfit'; font-size: 14px; border-bottom: 1px solid var(--border-color); padding-bottom: 4px; display: flex; align-items: center; gap: 6px;">
                        <i data-lucide="map-pin" style="width: 14px; height: 14px; color: ${markerColor};"></i>
                        ${escapeHtml(loc.calle)} ${escapeHtml(loc.numero || '')}
                    </h4>
                    <p style="margin: 0 0 10px 0; font-size: 11px; color: var(--text-muted);">${escapeHtml(loc.barrio)} (${escapeHtml(loc.localidad)})</p>
                    <div style="display: flex; flex-direction: column; gap: 8px; max-height: 200px; overflow-y: auto; padding-right: 4px;">
            `;

            loc.personas.forEach(pers => {
                const edad = pers.fecha_nacimiento ? `${calcularEdad(pers.fecha_nacimiento)} años` : 'Edad N/A';
                const tel = pers.telefono || 'Sin teléfono';
                const familiar = pers.nombre_familia ? `<span style="font-size: 10px; background: var(--primary-soft); color: var(--primary); padding: 2px 6px; border-radius: 4px; font-weight:600; display:inline-block; margin-top:2px;">Fam: ${escapeHtml(pers.nombre_familia)}</span>` : '';
                const personaIdNum = Number(pers.id) || 0;
                const totalGestionesNum = Number(pers.total_gestiones) || 0;
                
                let electoralInfoHtml = '';
                if (pers.escuela_votacion || pers.mesa_votacion || pers.circuito_votacion) {
                    const esc = escapeHtml(pers.escuela_votacion || 'N/A');
                    const mesa = escapeHtml(pers.mesa_votacion || 'N/A');
                    const circ = escapeHtml(pers.circuito_votacion || 'N/A');
                    electoralInfoHtml = `
                        <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px; border-top: 1px dashed rgba(255,255,255,0.05); padding-top: 4px;">
                            <span style="font-weight: 500;">Escuela:</span> ${esc} | 
                            <span style="font-weight: 500;">Mesa:</span> ${mesa} | 
                            <span style="font-weight: 500;">Circ:</span> ${circ}
                        </div>
                    `;
                }

                popupHtml += `
                    <div style="border-top: 1px dashed rgba(255,255,255,0.1); padding-top: 8px;">
                        <div style="font-weight: 600; font-size: 13px; color: ${totalGestionesNum > 0 ? 'var(--primary-light)' : 'var(--accent-light)'};">${escapeHtml(pers.apellido)}, ${escapeHtml(pers.nombre)}</div>
                        <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">
                            <span>DNI: ${escapeHtml(pers.dni)}</span> | <span>${escapeHtml(edad)}</span>
                        </div>
                        <div style="font-size: 11px; color: var(--text-secondary);">${escapeHtml(tel)}</div>
                        ${familiar}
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

            popupHtml += `
                    </div>
                </div>
            `;

            const customIcon = L.divIcon({
                html: `<div style="background-color: ${markerColor}; width: 14px; height: 14px; border: 3px solid #ffffff; border-radius: 50%; box-shadow: 0 0 8px ${markerGlow};"></div>`,
                className: 'custom-map-marker',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            });

            const marker = L.marker([loc.lat, loc.lng], { icon: customIcon })
                .bindPopup(popupHtml)
                .addTo(markersGroup);

            loc.personas.forEach(pers => {
                markersMap[pers.id] = marker;
            });
        });

        refreshMapIcons();
    }

    // Render Schools corresponding to active filtered voters (or all if Todos)
    if (circuitoFilter === 'all') {
        renderEscuelasOnMap(allSchools);
    } else {
        const activeSchoolNames = new Set(filtered.map(p => p.escuela_votacion).filter(Boolean));
        const filteredSchools = allSchools.filter(s => activeSchoolNames.has(s.nombre));
        renderEscuelasOnMap(filteredSchools);
    }
}


