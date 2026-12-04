/* HABITANTES - CARGA MASIVA VIEW CONTROLLER */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

const apiBase = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public/api' 
    : '/api';

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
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

                <!-- Navigation menu -->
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
                    <a href="/habitantes" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
                        <i data-lucide="file-spreadsheet"></i>
                        <span>Habitantes (Padrón)</span>
                    </a>
                    <a href="/punteros" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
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

                <!-- Sidebar Footer -->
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

            <!-- Main Content -->
            <main class="main-content">
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Importación de Padrón</h1>
                        <p style="color: var(--text-secondary);">Carga masiva de habitantes para el análisis territorial y electoral</p>
                    </div>
                </header>

                <div style="display: grid; grid-template-columns: 3fr 2fr; gap: 24px;">
                    <!-- Formulario de carga -->
                    <div class="glass-card" style="display: flex; flex-direction: column; gap: 20px;">
                        <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px; margin: 0;">
                            <i data-lucide="upload-cloud" style="color: var(--primary);"></i>
                            Subir Archivo del Padrón
                        </h3>

                        <form id="upload-form" style="display: flex; flex-direction: column; gap: 16px;">
                            <div class="form-group">
                                <label for="localidad-select" class="form-label" style="font-weight: 500; font-size: 13px;">Localidad de Referencia *</label>
                                <select id="localidad-select" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;" required>
                                    <option value="Juan Bautista Alberdi, Tucumán">Juan Bautista Alberdi, Tucumán</option>
                                    <option value="San Miguel de Tucumán, Tucumán">San Miguel de Tucumán, Tucumán</option>
                                    <option value="Concepción, Tucumán">Concepción, Tucumán</option>
                                    <option value="Famaillá, Tucumán">Famaillá, Tucumán</option>
                                    <option value="Yerba Buena, Tucumán">Yerba Buena, Tucumán</option>
                                    <option value="custom">-- Otra localidad (ingresar a mano) --</option>
                                </select>
                            </div>
                            <div class="form-group" id="custom-localidad-group" style="display: none;">
                                <label for="localidad-custom" class="form-label" style="font-weight: 500; font-size: 13px;">Nombre de la Localidad *</label>
                                <input type="text" id="localidad-custom" class="form-input" placeholder="Ej: Bella Vista, Tucumán">
                            </div>

                            <div style="border: 2px dashed var(--border-color); border-radius: var(--radius-md); padding: 40px 20px; text-align: center; background: var(--bg-surface); cursor: pointer; position: relative;" id="drop-zone">
                                <input type="file" id="file-input" accept=".csv" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer;" required>
                                <i data-lucide="file-text" style="width: 48px; height: 48px; color: var(--text-muted); margin-bottom: 12px;"></i>
                                <p style="font-weight: 500; margin-bottom: 4px;">Hacé clic para seleccionar o arrastrá el archivo CSV</p>
                                <p style="font-size: 12px; color: var(--text-muted);">Solo archivos .csv de hasta 10MB</p>
                                <div id="selected-file-name" style="margin-top: 12px; font-weight: 600; color: var(--primary); display: none;"></div>
                            </div>

                            <!-- Opciones de sincronización inteligente -->
                            <div style="display: flex; flex-direction: column; gap: 10px; padding: 14px; background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-sm);">
                                <div class="form-group" style="margin: 0;">
                                    <label for="alcance-select" class="form-label" style="font-weight: 500; font-size: 13px;">Modo de Sincronización *</label>
                                    <select id="alcance-select" class="form-input" style="background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                                        <option value="localidad">Padrón completo de la localidad (actualiza datos y detecta bajas)</option>
                                        <option value="parcial">Carga parcial / anexo (solo agrega y actualiza, sin marcar bajas)</option>
                                    </select>
                                </div>
                                <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer; font-size: 13px; margin-top: 4px;">
                                    <input type="checkbox" id="protect-domicilios-check" checked style="width: 16px; height: 16px; accent-color: var(--primary); cursor: pointer; flex-shrink: 0; margin-top: 2px;">
                                    <span>
                                        <strong>Respetar domicilios corregidos manualmente</strong>
                                        <span style="display: block; font-size: 11px; color: var(--text-muted); margin-top: 2px;">Actualiza escuela, mesa y circuito, pero conserva la dirección si fue editada en el CRM.</span>
                                    </span>
                                </label>
                            </div>

                            <!-- Geocoding option -->
                            <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; padding: 12px; background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-size: 13px;">
                                <input type="checkbox" id="skip-geocoding-check" style="width: 16px; height: 16px; accent-color: var(--primary); cursor: pointer; flex-shrink: 0;">
                                <span>
                                    <strong>Geolocalizar nuevas direcciones en internet</strong>
                                    <span style="display: block; font-size: 11px; color: var(--text-muted); margin-top: 2px;">Consulta Nominatim (OSM). Más lento pero preciso. Desactivar para importaciones grandes.</span>
                                </span>
                            </label>

                            <!-- Progress bar (hidden by default) -->
                            <div id="progress-container" style="display: none; flex-direction: column; gap: 8px;">
                                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px;">
                                    <span id="progress-label" style="color: var(--text-secondary);">Procesando lote 0 de 0...</span>
                                    <span id="progress-pct" style="font-weight: 700; color: var(--primary);">0%</span>
                                </div>
                                <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: 100px; height: 8px; overflow: hidden;">
                                    <div id="progress-bar" style="height: 100%; background: linear-gradient(90deg, var(--primary), var(--accent)); border-radius: 100px; width: 0%; transition: width 0.3s ease;"></div>
                                </div>
                            </div>

                            <button type="submit" id="submit-btn" class="btn btn-primary" style="justify-content: center; height: 46px;">
                                <i data-lucide="play-circle"></i>
                                <span>Iniciar Carga Masiva</span>
                            </button>
                        </form>

                        <!-- Log de procesamiento -->
                        <div id="log-container" style="display: none; border-top: 1px solid var(--border-color); padding-top: 20px; flex-direction: column; gap: 12px;">
                            <h4 style="font-family: 'Outfit'; margin: 0;">Resultado de la Sincronización:</h4>
                            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 10px; text-align: center;">
                                <div style="background: var(--bg-surface); border: 1px solid var(--border-color); padding: 12px; border-radius: var(--radius-sm);">
                                    <div style="font-size: 22px; font-weight: 700; color: var(--primary);" id="stat-imported">0</div>
                                    <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase;">Importados</div>
                                </div>
                                <div style="background: var(--bg-surface); border: 1px solid var(--border-color); padding: 12px; border-radius: var(--radius-sm);">
                                    <div style="font-size: 22px; font-weight: 700; color: var(--warning);" id="stat-updated">0</div>
                                    <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase;">Actualizados</div>
                                </div>
                                <div style="background: var(--bg-surface); border: 1px solid var(--border-color); padding: 12px; border-radius: var(--radius-sm);">
                                    <div style="font-size: 22px; font-weight: 700; color: var(--accent);" id="stat-protected">0</div>
                                    <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase;">Dom. Protegidos</div>
                                </div>
                                <div style="background: var(--bg-surface); border: 1px solid var(--border-color); padding: 12px; border-radius: var(--radius-sm);">
                                    <div style="font-size: 22px; font-weight: 700; color: var(--text-secondary);" id="stat-bajas">0</div>
                                    <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase;">Bajas Padrón</div>
                                </div>
                                <div style="background: var(--bg-surface); border: 1px solid var(--border-color); padding: 12px; border-radius: var(--radius-sm);">
                                    <div style="font-size: 22px; font-weight: 700; color: var(--danger);" id="stat-errors">0</div>
                                    <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase;">Errores</div>
                                </div>
                            </div>
                            <div id="error-log-box" style="background: #1a1a1e; border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 12px; font-family: monospace; font-size: 11px; max-height: 200px; overflow-y: auto; color: #ff5555; display: none;"></div>
                        </div>
                    </div>

                    <!-- Instrucciones del archivo -->
                    <div class="glass-card" style="display: flex; flex-direction: column; gap: 16px;">
                        <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px; margin: 0;">
                            <i data-lucide="help-circle" style="color: var(--primary);"></i>
                            Formato del Archivo CSV
                        </h3>
                        <p style="font-size: 14px; color: var(--text-secondary); line-height: 1.5; margin: 0;">
                            Para que la carga funcione de forma correcta, la primera fila de tu archivo CSV debe contener exactamente las siguientes cabeceras (el orden no importa, las mayúsculas son ignoradas):
                        </p>
                        
                        <ul style="padding-left: 20px; font-size: 13px; display: flex; flex-direction: column; gap: 8px; color: var(--text-secondary); margin: 0;">
                            <li><strong>dni:</strong> (Obligatorio) Documento (nro_dni o documento). Solo números.</li>
                            <li><strong>sexo:</strong> (Opcional) F, M o X.</li>
                            <li><strong>apellido_y_nombre_domicilio:</strong> (Recomendado) Columna combinada del padrón oficial: <code>Apellido Nombre, Calle Nro Barrio, TipoDNI</code>.</li>
                            <li>O bien, columnas estructuradas separadas: <strong>nombre</strong>, <strong>apellido</strong>, <strong>calle</strong>, <strong>numero</strong>, <strong>barrio</strong>, <strong>localidad</strong>.</li>
                            <li><strong>circuito:</strong> Número de circuito electoral (ej: 0080).</li>
                            <li><strong>escuela / mesa:</strong> Establecimiento escolar y mesa de votación.</li>
                            <li><strong>latitud / longitud:</strong> (Opcional) Coordenadas exactas en el mapa.</li>
                        </ul>

                        <div style="border-top: 1px solid var(--border-color); padding-top: 16px; margin-top: auto; display: flex; flex-direction: column; gap: 10px;">
                            <button id="download-template-btn" class="btn" style="justify-content: center; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);">
                                <i data-lucide="download"></i>
                                <span>Descargar Plantilla CSV</span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Historial de Padrones Importados -->
                <div class="glass-card" style="margin-top: 24px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                        <h3 style="font-family: 'Outfit'; display: flex; align-items: center; gap: 8px; margin: 0;">
                            <i data-lucide="history" style="color: var(--primary);"></i>
                            Historial de Padrones Sincronizados
                        </h3>
                        <button type="button" id="refresh-historial-btn" class="btn" style="background: var(--bg-surface); border: 1px solid var(--border-color); padding: 6px 12px; font-size: 12px;">
                            <i data-lucide="refresh-cw" style="width: 14px; height: 14px;"></i>
                            <span>Actualizar</span>
                        </button>
                    </div>
                    <div style="overflow-x: auto;">
                        <table class="table-premium" style="width: 100%; border-collapse: collapse; text-align: left; font-size: 13px;">
                            <thead>
                                <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-muted); font-size: 11px; text-transform: uppercase;">
                                    <th style="padding: 10px 12px;">Fecha</th>
                                    <th style="padding: 10px 12px;">Localidad</th>
                                    <th style="padding: 10px 12px;">Archivo</th>
                                    <th style="padding: 10px 12px;">Modo</th>
                                    <th style="padding: 10px 12px; text-align: center;">Nuevos</th>
                                    <th style="padding: 10px 12px; text-align: center;">Actualiz.</th>
                                    <th style="padding: 10px 12px; text-align: center;">Proteg.</th>
                                    <th style="padding: 10px 12px; text-align: center;">Bajas</th>
                                    <th style="padding: 10px 12px; text-align: center;">Estado</th>
                                </tr>
                            </thead>
                            <tbody id="padrones-historial-body">
                                <tr><td colspan="9" style="padding: 16px; text-align: center; color: var(--text-muted);">Cargando historial...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    `;

    if (window.lucide) {
        window.lucide.createIcons();
    }

    // Attach listeners
    setupFileSelector();
    const form = document.getElementById('upload-form');
    form.addEventListener('submit', handleFormSubmit);

    // Toggle custom localidad input
    const selectLocalidad = document.getElementById('localidad-select');
    const customGroup = document.getElementById('custom-localidad-group');
    const customInput = document.getElementById('localidad-custom');

    selectLocalidad.addEventListener('change', () => {
        if (selectLocalidad.value === 'custom') {
            customGroup.style.display = 'block';
            customInput.required = true;
        } else {
            customGroup.style.display = 'none';
            customInput.required = false;
        }
    });

    document.getElementById('download-template-btn').addEventListener('click', downloadTemplate);
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('refresh-historial-btn').addEventListener('click', loadHistorialPadrones);
    loadHistorialPadrones();
}

function setupFileSelector() {
    const fileInput = document.getElementById('file-input');
    const dropZone = document.getElementById('drop-zone');
    const fileNameDisplay = document.getElementById('selected-file-name');

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            fileNameDisplay.textContent = `Archivo seleccionado: ${fileInput.files[0].name}`;
            fileNameDisplay.style.display = 'block';
        } else {
            fileNameDisplay.style.display = 'none';
        }
    });
}

/**
 * Read a CSV file as text, then split it into row arrays.
 * Returns { header: string, rows: string[] } where header is the first line
 * and rows are the remaining data lines.
 */
function parseCsvLines(fileText) {
    const lines = fileText.split(/\r?\n/).filter(l => l.trim() !== '');
    if (lines.length < 2) return { header: lines[0] || '', rows: [] };
    return { header: lines[0], rows: lines.slice(1) };
}

/**
 * Build a Blob for a CSV chunk: header row + data rows.
 */
function buildChunkBlob(header, rows) {
    return new Blob([header + '\n' + rows.join('\n')], { type: 'text/csv' });
}

/**
 * Upload a single chunk to the API.
 */
async function uploadChunk(chunkBlob, localidadVal, skipGeocoding, chunkIndex, importacionId, sobreescribirDomicilios) {
    const formData = new FormData();
    formData.append('archivo', chunkBlob, `chunk_${chunkIndex}.csv`);
    formData.append('localidad', localidadVal);
    if (importacionId) {
        formData.append('importacion_id', String(importacionId));
    }
    if (sobreescribirDomicilios) {
        formData.append('sobreescribir_domicilios', '1');
    }
    if (skipGeocoding) {
        formData.append('skip_geocoding', '1');
    }

    const response = await fetch(`${apiBase}/social/importar-padron`, {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
        body: formData
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status} en lote ${chunkIndex + 1}`);
    }
    return await response.json();
}

async function iniciarImportacionBatch(localidadVal, nombreArchivo, alcance, sobreescribirDomicilios, totalFilas) {
    const params = new URLSearchParams();
    params.append('localidad', localidadVal);
    params.append('nombre_archivo', nombreArchivo);
    params.append('alcance', alcance);
    params.append('sobreescribir_domicilios', sobreescribirDomicilios ? '1' : '0');
    params.append('total_filas', String(totalFilas));

    const response = await fetch(`${apiBase}/social/importar-padron/iniciar`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Requested-With': 'XMLHttpRequest'
        },
        body: params
    });

    const json = await response.json();
    if (!response.ok || !json.success) {
        throw new Error(json.error || 'No se pudo iniciar el lote de importación.');
    }
    return json.data.importacion_id;
}

async function finalizarImportacionBatch(importacionId, estado = 'completado') {
    const params = new URLSearchParams();
    params.append('importacion_id', String(importacionId));
    params.append('estado', estado);

    const response = await fetch(`${apiBase}/social/importar-padron/finalizar`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Requested-With': 'XMLHttpRequest'
        },
        body: params
    });

    const json = await response.json();
    if (!response.ok || !json.success) {
        throw new Error(json.error || 'No se pudo finalizar el lote de importación.');
    }
    return json.data;
}

async function loadHistorialPadrones() {
    const tbody = document.getElementById('padrones-historial-body');
    if (!tbody) return;

    try {
        const res = await fetch(`${apiBase}/social/padrones-historial`);
        const json = await res.json();
        if (!json.success || !Array.isArray(json.data) || json.data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="9" style="padding: 16px; text-align: center; color: var(--text-muted);">Aún no hay importaciones registradas con el historial inteligente.</td></tr>`;
            return;
        }

        tbody.innerHTML = json.data.map(item => {
            const fecha = item.created_at ? new Date(item.created_at.replace(' ', 'T')).toLocaleString('es-AR') : '-';
            const modo = item.alcance === 'localidad' ? 'Localidad completa' : 'Parcial';
            const estadoColor = item.estado === 'completado' ? 'var(--primary)' : (item.estado === 'error' ? 'var(--danger)' : 'var(--warning)');
            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px 12px; white-space: nowrap;">${fecha}</td>
                    <td style="padding: 10px 12px;">${item.localidad}</td>
                    <td style="padding: 10px 12px; color: var(--text-secondary);">${item.nombre_archivo}</td>
                    <td style="padding: 10px 12px;">${modo}</td>
                    <td style="padding: 10px 12px; text-align: center; font-weight: 600; color: var(--primary);">${item.importados}</td>
                    <td style="padding: 10px 12px; text-align: center; font-weight: 600; color: var(--warning);">${item.actualizados}</td>
                    <td style="padding: 10px 12px; text-align: center; font-weight: 600; color: var(--accent);">${item.domicilios_protegidos}</td>
                    <td style="padding: 10px 12px; text-align: center; font-weight: 600;">${item.bajas}</td>
                    <td style="padding: 10px 12px; text-align: center; color: ${estadoColor}; text-transform: uppercase; font-size: 11px; font-weight: 700;">${item.estado}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        console.error('Error loading padrón history:', err);
        tbody.innerHTML = `<tr><td colspan="9" style="padding: 16px; text-align: center; color: var(--danger);">No se pudo cargar el historial.</td></tr>`;
    }
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const fileInput = document.getElementById('file-input');
    const submitBtn = document.getElementById('submit-btn');
    const logContainer = document.getElementById('log-container');
    const errorBox = document.getElementById('error-log-box');
    const progressContainer = document.getElementById('progress-container');
    const progressBar = document.getElementById('progress-bar');
    const progressLabel = document.getElementById('progress-label');
    const progressPct = document.getElementById('progress-pct');

    if (fileInput.files.length === 0) {
        toast.error('Archivo faltante', 'Debe seleccionar un archivo CSV para subir.');
        return;
    }

    const selectLocalidad = document.getElementById('localidad-select');
    const customInput = document.getElementById('localidad-custom');
    const skipGeoCheck = document.getElementById('skip-geocoding-check');

    let localidadVal = selectLocalidad.value;
    if (localidadVal === 'custom') {
        localidadVal = customInput.value.trim();
    }

    if (!localidadVal) {
        toast.error('Localidad faltante', 'Debe seleccionar o escribir una localidad de referencia.');
        return;
    }

    const skipGeocoding = !skipGeoCheck.checked;
    const alcanceVal = document.getElementById('alcance-select')?.value || 'localidad';
    const protectDomicilios = document.getElementById('protect-domicilios-check')?.checked ?? true;
    const sobreescribirDomicilios = !protectDomicilios;
    const CHUNK_SIZE = 100; // rows per batch

    // Set loading UI
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<div class="btn-spinner"></div><span>Leyendo archivo...</span>`;
    logContainer.style.display = 'none';
    errorBox.style.display = 'none';
    progressContainer.style.display = 'flex';
    progressBar.style.width = '0%';
    progressLabel.textContent = 'Leyendo archivo CSV...';
    progressPct.textContent = '0%';

    let importacionId = null;

    try {
        // 1. Read CSV text client-side
        const fileText = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (ev) => resolve(ev.target.result);
            reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
            reader.readAsText(fileInput.files[0], 'windows-1252');
        });

        const { header, rows } = parseCsvLines(fileText);

        if (rows.length === 0) {
            toast.error('Archivo vacío', 'El CSV no contiene filas de datos.');
            return;
        }

        // 2. Register batch in server
        importacionId = await iniciarImportacionBatch(
            localidadVal,
            fileInput.files[0].name,
            alcanceVal,
            sobreescribirDomicilios,
            rows.length
        );

        // 3. Split into chunks
        const chunks = [];
        for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
            chunks.push(rows.slice(i, i + CHUNK_SIZE));
        }

        submitBtn.innerHTML = `<div class="btn-spinner"></div><span>Procesando lotes...</span>`;

        // 4. Send chunks sequentially and accumulate results
        let totalImported = 0;
        let totalUpdated = 0;
        let totalProtected = 0;
        let totalErrors = 0;
        const allErrorDetails = [];

        for (let i = 0; i < chunks.length; i++) {
            const pct = Math.round(((i) / chunks.length) * 100);
            progressBar.style.width = `${pct}%`;
            progressPct.textContent = `${pct}%`;
            progressLabel.textContent = `Procesando lote ${i + 1} de ${chunks.length} (${rows.length} registros en total)...`;

            const chunkBlob = buildChunkBlob(header, chunks[i]);
            const result = await uploadChunk(chunkBlob, localidadVal, skipGeocoding, i, importacionId, sobreescribirDomicilios);

            if (result.success) {
                totalImported += result.data.imported || 0;
                totalUpdated += result.data.updated || 0;
                totalProtected += result.data.protected_domicilios || 0;
                totalErrors += result.data.errors_count || 0;
                if (result.data.errors && result.data.errors.length > 0) {
                    allErrorDetails.push(...result.data.errors);
                }
            } else {
                totalErrors += chunks[i].length;
                allErrorDetails.push(`Lote ${i + 1}: ${result.error || 'Error desconocido'}`);
            }
        }

        // 5. Finalize batch (detect bajas + refresh active schools)
        progressLabel.textContent = 'Finalizando sincronización y verificando bajas...';
        const finalSummary = await finalizarImportacionBatch(importacionId, 'completado');
        const totalBajas = finalSummary?.bajas || 0;

        // 6. Final state
        progressBar.style.width = '100%';
        progressPct.textContent = '100%';
        progressLabel.textContent = `¡Completado! ${chunks.length} lote(s) procesados.`;

        toast.success('¡Sincronización completada!', `${totalImported} nuevos, ${totalUpdated} actualizados, ${totalBajas} bajas.`);

        document.getElementById('stat-imported').textContent = totalImported;
        document.getElementById('stat-updated').textContent = totalUpdated;
        document.getElementById('stat-protected').textContent = totalProtected;
        document.getElementById('stat-bajas').textContent = totalBajas;
        document.getElementById('stat-errors').textContent = totalErrors;
        logContainer.style.display = 'flex';

        if (totalErrors > 0 && allErrorDetails.length > 0) {
            errorBox.innerHTML = '<strong>Detalle de errores detectados:</strong><br>' + allErrorDetails.slice(0, 50).join('<br>');
            errorBox.style.display = 'block';
        }

        loadHistorialPadrones();

    } catch (error) {
        console.error('Import padrón batch failed:', error);
        if (importacionId) {
            try { await finalizarImportacionBatch(importacionId, 'error'); } catch (_) {}
            loadHistorialPadrones();
        }
        progressLabel.textContent = 'Error durante el procesamiento.';
        toast.error('Error del Servidor', error.message || 'Ocurrió un error al procesar el archivo.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<i data-lucide="play-circle"></i><span>Iniciar Carga Masiva</span>`;
        if (window.lucide) window.lucide.createIcons();
    }
}

function downloadTemplate() {
    const csvContent = "data:text/csv;charset=utf-8,circuito;mesa;escuela;dni;sexo;apellido_y_nombre_domicilio\n"
        + "0080;2228;ESC. TECNICA N° 1;23817501;F;SILVA LAURA ELIZABET, Barrio 25 DE MAYO MZ F L 1 S/N, DNI-EA\n"
        + "0080;2228;ESC. TECNICA N° 1;40209615;F;SILVA LIZ CATERINA, Barrio 90 VIVIENDAS, DNI-EA\n";
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "plantilla_padron.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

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
            toast.error('Error', 'Ocurrió un error al cerrar la sesión.');
        }
    } catch (error) {
        console.error('Logout error:', error);
        toast.error('Error', 'No pudimos conectarnos al servidor.');
    }
}
