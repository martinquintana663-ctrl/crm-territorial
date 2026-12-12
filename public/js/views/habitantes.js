/* HABITANTES - CARGA MASIVA VIEW CONTROLLER */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

import { apiBase } from '../config.js';
import { escapeHtml } from '../utils/escape.js';
import { parsePadronPdf } from '../utils/padronPdfParser.js';

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
        return;
    }

    container.innerHTML = `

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
                                <label for="organizacion-select" class="form-label" style="font-weight: 500; font-size: 13px;">Organización Destino *</label>
                                <select id="organizacion-select" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;" required>
                                    <option value="">Cargando organizaciones...</option>
                                </select>
                            </div>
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

                            <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 12px;">
                                <div class="form-group" style="margin: 0;">
                                    <label for="nombre-eleccion-input" class="form-label" style="font-weight: 500; font-size: 13px;">Nombre de Elección (opcional)</label>
                                    <input type="text" id="nombre-eleccion-input" class="form-input" maxlength="150" placeholder="Ej: Generales 2027 - Municipio">
                                </div>
                                <div class="form-group" style="margin: 0;">
                                    <label for="fecha-eleccion-input" class="form-label" style="font-weight: 500; font-size: 13px;">Fecha de Elección (opcional)</label>
                                    <input type="date" id="fecha-eleccion-input" class="form-input">
                                </div>
                            </div>

                            <div style="border: 2px dashed var(--border-color); border-radius: var(--radius-md); padding: 40px 20px; text-align: center; background: var(--bg-surface); cursor: pointer; position: relative;" id="drop-zone">
                                <input type="file" id="file-input" accept=".csv,.pdf" multiple style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer;" required>
                                <i data-lucide="file-text" style="width: 48px; height: 48px; color: var(--text-muted); margin-bottom: 12px;"></i>
                                <p style="font-weight: 500; margin-bottom: 4px;">Hacé clic para seleccionar o arrastrá uno o varios archivos CSV / PDF</p>
                                <p style="font-size: 12px; color: var(--text-muted);">Podés seleccionar todas las mesas juntas en PDF para importarlas en un solo lote</p>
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
                                    <th style="padding: 10px 12px;">Organización</th>
                                    <th style="padding: 10px 12px;">Elección</th>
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
                                <tr><td colspan="11" style="padding: 16px; text-align: center; color: var(--text-muted);">Cargando historial...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>
    `;

    if (window.lucide) {
        window.lucide.createIcons({ node: container });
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
    document.getElementById('refresh-historial-btn').addEventListener('click', loadHistorialPadrones);
    const orgSelect = document.getElementById('organizacion-select');
    if (orgSelect) {
        orgSelect.addEventListener('change', loadHistorialPadrones);
    }
    await loadOrganizacionesSelect();
    loadHistorialPadrones();
}

async function loadOrganizacionesSelect() {
    const select = document.getElementById('organizacion-select');
    if (!select) return;

    const params = new URLSearchParams(window.location.search);
    const preselectedOrgId = params.get('org_id') || '';

    try {
        const res = await fetch(`${apiBase}/superadmin/organizaciones`);
        const json = await res.json();
        const orgs = Array.isArray(json.data) ? json.data : [];

        if (!json.success || orgs.length === 0) {
            select.innerHTML = `<option value="">No hay organizaciones disponibles</option>`;
            return;
        }

        select.innerHTML = `<option value="">-- Seleccionar organización --</option>` + orgs.map(org => {
            const selected = String(org.id) === String(preselectedOrgId) ? 'selected' : '';
            return `<option value="${escapeHtml(org.id)}" ${selected}>${escapeHtml(org.nombre)}</option>`;
        }).join('');
    } catch (err) {
        console.error('Error loading organizaciones:', err);
        select.innerHTML = `<option value="">Error al cargar organizaciones</option>`;
    }
}

function setupFileSelector() {
    const fileInput = document.getElementById('file-input');
    const dropZone = document.getElementById('drop-zone');
    const fileNameDisplay = document.getElementById('selected-file-name');

    fileInput.addEventListener('change', () => {
        const count = fileInput.files.length;
        if (count === 1) {
            fileNameDisplay.textContent = `Archivo seleccionado: ${fileInput.files[0].name}`;
            fileNameDisplay.style.display = 'block';
        } else if (count > 1) {
            fileNameDisplay.textContent = `${count} archivos seleccionados (${fileInput.files[0].name} + ${count - 1} más)`;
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
async function uploadChunk(chunkBlob, localidadVal, skipGeocoding, chunkIndex, importacionId, sobreescribirDomicilios, organizacionId) {
    const formData = new FormData();
    formData.append('archivo', chunkBlob, `chunk_${chunkIndex}.csv`);
    formData.append('localidad', localidadVal);
    if (organizacionId) {
        formData.append('organizacion_id', String(organizacionId));
    }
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

async function iniciarImportacionBatch(organizacionId, localidadVal, nombreArchivo, alcance, sobreescribirDomicilios, totalFilas, nombreEleccion, fechaEleccion) {
    const response = await fetch(`${apiBase}/social/importar-padron/iniciar`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
            organizacion_id: Number(organizacionId),
            localidad: localidadVal,
            nombre_archivo: nombreArchivo,
            nombre_eleccion: nombreEleccion || null,
            fecha_eleccion: fechaEleccion || null,
            alcance,
            sobreescribir_domicilios: sobreescribirDomicilios ? 1 : 0,
            total_filas: totalFilas
        })
    });

    const json = await response.json();
    if (!response.ok || !json.success) {
        throw new Error(json.error || 'No se pudo iniciar el lote de importación.');
    }
    return json.data.importacion_id;
}

async function finalizarImportacionBatch(importacionId, organizacionId, estado = 'completado') {
    const response = await fetch(`${apiBase}/social/importar-padron/finalizar`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
            importacion_id: importacionId,
            organizacion_id: Number(organizacionId),
            estado
        })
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

    const selectedOrgId = document.getElementById('organizacion-select')?.value || '';
    const query = selectedOrgId ? `?organizacion_id=${encodeURIComponent(selectedOrgId)}` : '';

    try {
        const res = await fetch(`${apiBase}/social/padrones-historial${query}`);
        const json = await res.json();
        if (!json.success || !Array.isArray(json.data) || json.data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="11" style="padding: 16px; text-align: center; color: var(--text-muted);">Aún no hay importaciones registradas con el historial inteligente.</td></tr>`;
            return;
        }

        tbody.innerHTML = json.data.map(item => {
            const fecha = item.created_at ? new Date(item.created_at.replace(' ', 'T')).toLocaleString('es-AR') : '-';
            const modo = item.alcance === 'localidad' ? 'Localidad completa' : 'Parcial';
            const estadoColor = item.estado === 'completado' ? 'var(--primary)' : (item.estado === 'error' ? 'var(--danger)' : 'var(--warning)');
            const vigenteBadge = Number(item.es_vigente) === 1
                ? `<span style="display: inline-block; margin-left: 6px; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; background: rgba(16, 185, 129, 0.15); color: var(--success);">VIGENTE</span>`
                : '';
            const eleccionNombre = item.nombre_eleccion ? escapeHtml(item.nombre_eleccion) : '<span style="color: var(--text-muted);">Sin especificar</span>';
            const eleccionFecha = item.fecha_eleccion ? `<div style="font-size: 11px; color: var(--text-muted);">${escapeHtml(item.fecha_eleccion)}</div>` : '';
            const orgNombre = item.organizacion_nombre ? escapeHtml(item.organizacion_nombre) : `#${escapeHtml(item.organizacion_id)}`;

            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px 12px; white-space: nowrap;">${escapeHtml(fecha)}</td>
                    <td style="padding: 10px 12px; font-weight: 500;">${orgNombre}</td>
                    <td style="padding: 10px 12px;">
                        <div>${eleccionNombre}${vigenteBadge}</div>
                        ${eleccionFecha}
                    </td>
                    <td style="padding: 10px 12px;">${escapeHtml(item.localidad)}</td>
                    <td style="padding: 10px 12px; color: var(--text-secondary);">${escapeHtml(item.nombre_archivo)}</td>
                    <td style="padding: 10px 12px;">${escapeHtml(modo)}</td>
                    <td style="padding: 10px 12px; text-align: center; font-weight: 600; color: var(--primary);">${escapeHtml(item.importados)}</td>
                    <td style="padding: 10px 12px; text-align: center; font-weight: 600; color: var(--warning);">${escapeHtml(item.actualizados)}</td>
                    <td style="padding: 10px 12px; text-align: center; font-weight: 600; color: var(--accent);">${escapeHtml(item.domicilios_protegidos)}</td>
                    <td style="padding: 10px 12px; text-align: center; font-weight: 600;">${escapeHtml(item.bajas)}</td>
                    <td style="padding: 10px 12px; text-align: center; color: ${estadoColor}; text-transform: uppercase; font-size: 11px; font-weight: 700;">${escapeHtml(item.estado)}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        console.error('Error loading padrón history:', err);
        tbody.innerHTML = `<tr><td colspan="11" style="padding: 16px; text-align: center; color: var(--danger);">No se pudo cargar el historial.</td></tr>`;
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

    const organizacionId = document.getElementById('organizacion-select')?.value || '';
    if (!organizacionId) {
        toast.error('Organización faltante', 'Debe seleccionar una organización destino.');
        return;
    }

    const selectLocalidad = document.getElementById('localidad-select');
    const customInput = document.getElementById('localidad-custom');
    const skipGeoCheck = document.getElementById('skip-geocoding-check');
    const nombreEleccion = document.getElementById('nombre-eleccion-input')?.value.trim() || '';
    const fechaEleccion = document.getElementById('fecha-eleccion-input')?.value.trim() || '';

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
        const selectedFiles = Array.from(fileInput.files);
        const hasPdf = selectedFiles.some(f => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf');
        const hasCsv = selectedFiles.some(f => !(f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf'));

        if (hasPdf && hasCsv) {
            toast.error('Formatos mezclados', 'Seleccioná solo archivos PDF o solo archivos CSV en una misma carga.');
            return;
        }

        let header = '';
        const rows = [];

        for (let fIdx = 0; fIdx < selectedFiles.length; fIdx++) {
            const file = selectedFiles[fIdx];
            if (hasPdf) {
                progressLabel.textContent = `Leyendo PDF ${fIdx + 1} de ${selectedFiles.length} (${file.name})...`;
                const parsed = await parsePadronPdf(file, (pageNum, totalPages) => {
                    const fileProgress = ((fIdx + (pageNum / totalPages)) / selectedFiles.length) * 100;
                    const pct = Math.round(fileProgress);
                    progressBar.style.width = `${pct}%`;
                    progressPct.textContent = `${pct}%`;
                    progressLabel.textContent = `Leyendo PDF ${fIdx + 1}/${selectedFiles.length} (${file.name}) — pág. ${pageNum}/${totalPages}...`;
                });
                if (!header) {
                    header = parsed.header;
                }
                rows.push(...parsed.rows);
            } else {
                const fileText = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = (ev) => resolve(ev.target.result);
                    reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}.`));
                    reader.readAsText(file, 'windows-1252');
                });
                const parsedCsv = parseCsvLines(fileText);
                if (!header) {
                    header = parsedCsv.header;
                }
                rows.push(...parsedCsv.rows);
            }
        }

        if (rows.length === 0) {
            toast.error('Archivo vacío', hasPdf ? 'No se detectaron electores legibles en los PDF seleccionados.' : 'El CSV no contiene filas de datos.');
            return;
        }

        const batchFileName = selectedFiles.length === 1
            ? selectedFiles[0].name
            : `${selectedFiles.length} archivos (${selectedFiles[0].name} + ${selectedFiles.length - 1} más)`;

        // 2. Register batch in server
        importacionId = await iniciarImportacionBatch(
            organizacionId,
            localidadVal,
            batchFileName,
            alcanceVal,
            sobreescribirDomicilios,
            rows.length,
            nombreEleccion,
            fechaEleccion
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
            const result = await uploadChunk(chunkBlob, localidadVal, skipGeocoding, i, importacionId, sobreescribirDomicilios, organizacionId);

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
        const finalSummary = await finalizarImportacionBatch(importacionId, organizacionId, 'completado');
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
            errorBox.innerHTML = '<strong>Detalle de errores detectados:</strong><br>' + allErrorDetails.slice(0, 50).map(escapeHtml).join('<br>');
            errorBox.style.display = 'block';
        }

        loadHistorialPadrones();

    } catch (error) {
        console.error('Import padrón batch failed:', error);
        if (importacionId) {
            try { await finalizarImportacionBatch(importacionId, organizacionId, 'error'); } catch (_) {}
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

