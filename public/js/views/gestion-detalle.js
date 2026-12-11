import { store } from '../store.js';
import { toast } from '../components/toast.js';
import { apiBase } from '../config.js';
import { escapeHtml } from '../utils/escape.js';

export async function render(root) {

    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');

    if (!id) {
        window.router.navigate('/gestiones');
        return;
    }

    // HTML Structure
    root.innerHTML = `
        <main class="main-content">
        <div class="view-header" style="display: flex; gap: 16px; align-items: center; margin-bottom: 24px;">
            <button class="btn btn-secondary" id="btn-volver" style="padding: 8px 12px; display: flex; align-items: center; gap: 8px;">
                <i data-lucide="arrow-left" style="width: 16px; height: 16px;"></i> Volver
            </button>
            <div>
                <h1 style="margin: 0; font-size: 24px; color: var(--text-primary);">Detalle de Gestión</h1>
                <p style="margin: 4px 0 0; color: var(--text-secondary); font-size: 14px;" id="detalle-subtitle">Cargando...</p>
            </div>
        </div>

        <div id="detalle-content" style="display: none; flex-direction: column; gap: 24px;">
            <!-- Ficha Cabecera -->
            <div class="glass-card" style="padding: 24px; display: flex; justify-content: space-between; align-items: flex-start;">
                <div>
                    <h2 id="persona-nombre" style="margin: 0 0 8px 0; color: var(--primary); font-size: 20px;"></h2>
                    <div style="color: var(--text-secondary); font-size: 14px; display: flex; gap: 16px;">
                        <span id="persona-dni"></span>
                        <span id="persona-tel"></span>
                    </div>
                </div>
                <div style="text-align: right;">
                    <span id="gestion-estado" class="badge-status" style="font-size: 14px; padding: 6px 12px;"></span>
                    <div id="gestion-fecha" style="font-size: 12px; color: var(--text-muted); margin-top: 8px;"></div>
                </div>
            </div>

            <div style="display: flex; gap: 24px;">
                <!-- Columna Izquierda: Descripción y Notas -->
                <div style="flex: 1; display: flex; flex-direction: column; gap: 24px;">
                    <div class="glass-card" style="padding: 24px;">
                        <h3 style="margin: 0 0 16px 0; font-size: 16px; color: var(--text-primary); border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                            Descripción de la Demanda
                        </h3>
                        <p id="gestion-descripcion" style="color: var(--text-secondary); font-size: 14px; line-height: 1.6; white-space: pre-wrap; margin: 0 0 16px 0;"></p>
                        <div id="btn-imprimir-container"></div>
                    </div>

                    <div class="glass-card" style="padding: 24px; display: flex; flex-direction: column; height: 100%;">
                        <h3 style="margin: 0 0 16px 0; font-size: 16px; color: var(--text-primary); border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                            Seguimiento Interno (Notas)
                        </h3>
                        <div id="notas-container" style="flex: 1; overflow-y: auto; max-height: 300px; display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px;">
                            <!-- Notas se renderizan acá -->
                        </div>
                        <div style="display: flex; gap: 8px;">
                            <input type="text" id="nueva-nota-input" class="form-input" style="flex: 1; padding: 10px 16px;" placeholder="Agregar nueva nota...">
                            <button id="btn-agregar-nota" class="btn btn-primary" style="padding: 10px 16px;">
                                <i data-lucide="send" style="width: 16px; height: 16px;"></i>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Columna Derecha: Archivos -->
                <div style="width: 400px; display: flex; flex-direction: column; gap: 24px;">
                    <div class="glass-card" style="padding: 24px;">
                        <h3 style="margin: 0 0 16px 0; font-size: 16px; color: var(--text-primary); border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                            Archivos Adjuntos
                        </h3>
                        
                        <!-- Drag & Drop -->
                        <div id="upload-dropzone" style="border: 2px dashed var(--border-color); border-radius: 8px; padding: 24px; text-align: center; cursor: pointer; transition: all 0.2s; margin-bottom: 24px;">
                            <i data-lucide="upload-cloud" style="color: var(--text-muted); width: 32px; height: 32px; margin-bottom: 12px;"></i>
                            <div style="color: var(--text-secondary); font-size: 14px; margin-bottom: 8px;">Arrastrá un archivo aquí o hacé clic</div>
                            <div style="color: var(--text-muted); font-size: 12px;">Imágenes, PDF o Documentos (Max 10MB)</div>
                            <input type="file" id="nueva-archivo-input" style="display: none;" accept=".pdf,.jpg,.jpeg,.png">
                        </div>

                        <div id="archivos-container" style="display: flex; flex-direction: column; gap: 16px;">
                            <!-- Archivos se renderizan acá -->
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <div id="loading-spinner" style="text-align: center; padding: 40px; color: var(--text-muted);">
            Cargando información...
        </div>
        </main>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Eventos básicos
    document.getElementById('btn-volver').addEventListener('click', () => {
        window.history.back();
    });

    const btnAgregarNota = document.getElementById('btn-agregar-nota');
    const inputNota = document.getElementById('nueva-nota-input');
    const dropzone = document.getElementById('upload-dropzone');
    const fileInput = document.getElementById('nueva-archivo-input');

    let currentGestion = null;
    let currentPlantilla = '';

    // Cargar datos
    async function loadData() {
        try {
            const res = await fetch(`${apiBase}/social/gestiones/${id}/detalle`);
            const json = await res.json();

            if (!json.success) {
                toast.error('Error', json.error || 'No se pudo cargar la gestión');
                window.router.navigate('/gestiones');
                return;
            }

            currentGestion = json.data.gestion;
            currentPlantilla = currentGestion.plantilla_nota_pedido || '';
            renderData(json.data);

        } catch (error) {
            console.error(error);
            toast.error('Error', 'Problema de conexión al cargar detalle');
        }
    }

    function renderData(data) {
        document.getElementById('loading-spinner').style.display = 'none';
        document.getElementById('detalle-content').style.display = 'flex';

        const { gestion, notas, archivos } = data;

        // Cabecera
        document.getElementById('detalle-subtitle').textContent = `ID: #${gestion.id} - ${gestion.tipo_nombre}`;
        document.getElementById('persona-nombre').textContent = `${gestion.persona_apellido}, ${gestion.persona_nombre}`;
        document.getElementById('persona-dni').textContent = `DNI: ${gestion.persona_dni}`;
        document.getElementById('persona-tel').textContent = `Tel: ${gestion.persona_telefono || 'No registrado'}`;
        
        const badge = document.getElementById('gestion-estado');
        badge.textContent = gestion.estado_nombre;
        badge.className = 'badge-status ' + (gestion.estado_id == 1 ? 'status-pendiente' : (gestion.estado_id == 2 ? 'status-proceso' : 'status-resuelto'));
        
        document.getElementById('gestion-fecha').textContent = `Ingresado: ${gestion.fecha_gestion}`;
        document.getElementById('gestion-descripcion').textContent = gestion.descripcion || 'Sin descripción';

        // Botón imprimir nota y agendar
        const printContainer = document.getElementById('btn-imprimir-container');
        printContainer.style.display = 'flex';
        printContainer.style.gap = '12px';
        printContainer.style.marginTop = '16px';
        
        printContainer.innerHTML = `
            <button id="btn-agendar-visita" class="btn btn-secondary" style="padding: 10px 20px; display: inline-flex; align-items: center; gap: 8px;">
                <i data-lucide="calendar" style="width: 18px; height: 18px;"></i> Agendar Reunión
            </button>
        `;

        if (currentPlantilla) {
            printContainer.innerHTML += `
                <button id="btn-imprimir-nota" class="btn btn-primary" style="padding: 10px 20px; display: inline-flex; align-items: center; gap: 8px;">
                    <i data-lucide="printer" style="width: 18px; height: 18px;"></i> Imprimir Nota de Pedido
                </button>
            `;
        }

        document.getElementById('btn-agendar-visita').addEventListener('click', abrirModalAgendarVisita);
        if (currentPlantilla) {
            document.getElementById('btn-imprimir-nota').addEventListener('click', abrirImpresionNota);
        }

        // Render Notas
        const notasContainer = document.getElementById('notas-container');
        if (notas.length === 0) {
            notasContainer.innerHTML = `<div style="text-align: center; color: var(--text-muted); font-size: 13px; margin-top: 20px;">No hay notas registradas.</div>`;
        } else {
            notasContainer.innerHTML = notas.map(n => `
                <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 8px; padding: 12px;">
                    <div style="display: flex; justify-content: space-between; font-size: 12px; color: var(--text-muted); margin-bottom: 6px;">
                        <strong style="color: var(--text-secondary);">${escapeHtml(n.usuario_nombre)}</strong>
                        <span>${escapeHtml(new Date(n.created_at).toLocaleString())}</span>
                    </div>
                    <div style="font-size: 14px; color: var(--text-primary); white-space: pre-wrap;">${escapeHtml(n.nota)}</div>
                </div>
            `).join('');
        }

        // Render Archivos
        const archivosContainer = document.getElementById('archivos-container');
        if (archivos.length === 0) {
            archivosContainer.innerHTML = `<div style="text-align: center; color: var(--text-muted); font-size: 13px;">No hay archivos adjuntos.</div>`;
        } else {
            archivosContainer.innerHTML = archivos.map(a => {
                const isImage = a.tipo_mime && a.tipo_mime.startsWith('image/');
                const url = `${apiBase}/social/archivos/${encodeURIComponent(a.id)}`;
                const safeUrl = escapeHtml(url);
                const safeNombre = escapeHtml(a.nombre_original);
                
                let previewHtml = '';
                if (isImage) {
                    previewHtml = `
                        <div style="width: 100%; height: 150px; border-radius: 6px; overflow: hidden; margin-bottom: 12px; border: 1px solid var(--border-color);">
                            <img src="${safeUrl}" style="width: 100%; height: 100%; object-fit: cover; display: block;" alt="${safeNombre}">
                        </div>
                    `;
                }

                return `
                    <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 8px; padding: 16px;">
                        ${previewHtml}
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <div style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--text-primary); flex: 1; margin-right: 12px;">
                                <i data-lucide="${isImage ? 'image' : 'file'}" style="width: 16px; height: 16px; vertical-align: -3px; color: var(--primary); margin-right: 4px;"></i>
                                ${safeNombre}
                            </div>
                            <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="btn" style="background: rgba(255,255,255,0.05); padding: 6px 12px; font-size: 12px; border-radius: 4px; color: var(--text-secondary);" title="Abrir">
                                <i data-lucide="external-link" style="width: 14px; height: 14px;"></i> Abrir
                            </a>
                        </div>
                        <div style="font-size: 11px; color: var(--text-muted); margin-top: 6px;">
                            ${(Number(a.tamanio || 0) / 1024).toFixed(1)} KB • ${escapeHtml(new Date(a.created_at).toLocaleString())}
                        </div>
                    </div>
                `;
            }).join('');
        }

        if (window.lucide) window.lucide.createIcons();
        
        // Scroll notas to bottom
        setTimeout(() => {
            notasContainer.scrollTop = notasContainer.scrollHeight;
        }, 100);
    }

    // Agregar Nota
    async function guardarNota() {
        const texto = inputNota.value.trim();
        if (!texto) return;
        
        btnAgregarNota.disabled = true;
        btnAgregarNota.innerHTML = '<i class="spinner" style="width:16px; height:16px; border:2px solid transparent; border-top-color:currentColor; border-radius:50%; animation:spin 1s linear infinite; display:inline-block;"></i>';
        
        try {
            const res = await fetch(`${apiBase}/social/gestiones/${id}/notas`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({ nota: texto })
            });
            const data = await res.json();
            if (data.success) {
                inputNota.value = '';
                loadData();
            } else {
                toast.error('Error', data.error);
            }
        } catch(e) {
            toast.error('Error', 'No se pudo guardar la nota.');
        } finally {
            btnAgregarNota.disabled = false;
            btnAgregarNota.innerHTML = '<i data-lucide="send" style="width: 16px; height: 16px;"></i>';
            if (window.lucide) window.lucide.createIcons();
        }
    }

    btnAgregarNota.addEventListener('click', guardarNota);
    inputNota.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') guardarNota();
    });

    // Subir Archivos
    async function handleFileUpload(file) {
        if (!file) return;
        
        dropzone.innerHTML = `<div style="padding: 20px;"><i class="spinner" style="width:24px; height:24px; border:3px solid var(--border-color); border-top-color:var(--primary); border-radius:50%; animation:spin 1s linear infinite; display:inline-block;"></i><div style="margin-top:8px; font-size:12px; color:var(--text-secondary);">Subiendo archivo...</div></div>`;
        
        try {
            const fd = new FormData();
            fd.append('archivo', file);
            const res = await fetch(`${apiBase}/social/gestiones/${id}/archivos`, {
                method: 'POST',
                body: fd
            });
            const data = await res.json();
            if (data.success) {
                loadData();
            } else {
                toast.error('Error', data.error);
            }
        } catch(e) {
            toast.error('Error', 'No se pudo subir el archivo.');
        } finally {
            // Restore dropzone
            dropzone.innerHTML = `
                <i data-lucide="upload-cloud" style="color: var(--text-muted); width: 32px; height: 32px; margin-bottom: 12px;"></i>
                <div style="color: var(--text-secondary); font-size: 14px; margin-bottom: 8px;">Arrastrá un archivo aquí o hacé clic</div>
                <div style="color: var(--text-muted); font-size: 12px;">Imágenes, PDF o Documentos (Max 10MB)</div>
                <input type="file" id="nueva-archivo-input" style="display: none;" accept=".pdf,.jpg,.jpeg,.png">
            `;
            if (window.lucide) window.lucide.createIcons();
            
            // Re-bind click on restored input
            document.getElementById('upload-dropzone').onclick = () => document.getElementById('nueva-archivo-input').click();
            document.getElementById('nueva-archivo-input').addEventListener('change', (e) => handleFileUpload(e.target.files[0]));
        }
    }

    dropzone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => handleFileUpload(e.target.files[0]));

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, e => {
            e.preventDefault();
            e.stopPropagation();
        });
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, () => dropzone.style.background = 'rgba(255,255,255,0.05)');
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, () => dropzone.style.background = 'transparent');
    });

    dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    // Impresión
    function abrirImpresionNota() {
        if (!currentGestion || !currentPlantilla) return;
        
        let textoProcesado = currentPlantilla;
        textoProcesado = textoProcesado.replace(/{{NOMBRE}}/g, currentGestion.persona_nombre);
        textoProcesado = textoProcesado.replace(/{{APELLIDO}}/g, currentGestion.persona_apellido);
        textoProcesado = textoProcesado.replace(/{{DNI}}/g, currentGestion.persona_dni);

        if (!window.Swal) return;
        
        window.Swal.fire({
            title: 'Imprimir Nota de Pedido',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            width: '600px',
            html: `
                <div style="text-align: left; margin-top: 10px;">
                    <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 12px;">Podés editar este texto antes de imprimir si necesitás hacer un ajuste puntual. Esto no modificará la plantilla original.</p>
                    <textarea id="texto-impresion" style="width: 100%; height: 200px; padding: 12px; font-family: sans-serif; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); border-radius: 8px;">${escapeHtml(textoProcesado)}</textarea>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: '<i data-lucide="printer" style="width:16px; height:16px; margin-right:4px;"></i> Imprimir',
            cancelButtonText: 'Cerrar',
            confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
            cancelButtonColor: 'var(--border-color)',
            preConfirm: () => {
                return document.getElementById('texto-impresion').value;
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const finalText = result.value ?? '';
                const printWindow = window.open('', '_blank');
                if (!printWindow) {
                    toast.error('Error', 'No se pudo abrir la ventana de impresión. Verificá los popups bloqueados.');
                    return;
                }
                const doc = printWindow.document;
                doc.title = `Nota de Pedido - ${currentGestion.tipo_nombre || ''}`;

                const style = doc.createElement('style');
                style.textContent = `
                    body { font-family: Arial, sans-serif; padding: 40px; color: #000; line-height: 1.6; }
                    .header { text-align: center; margin-bottom: 40px; border-bottom: 2px solid #000; padding-bottom: 20px; }
                    .content { white-space: pre-wrap; font-size: 16px; }
                    .footer { margin-top: 80px; text-align: center; }
                    .firma { border-top: 1px solid #000; width: 200px; margin: 0 auto; padding-top: 10px; }
                    @media print {
                        @page { margin: 2cm; }
                        button { display: none; }
                    }
                `;
                doc.head.appendChild(style);

                const header = doc.createElement('div');
                header.className = 'header';
                const heading = doc.createElement('h2');
                heading.textContent = `Nota de Pedido - ${currentGestion.tipo_nombre || ''}`;
                const dateDiv = doc.createElement('div');
                dateDiv.style.color = '#555';
                dateDiv.style.fontSize = '14px';
                dateDiv.textContent = `Fecha: ${new Date().toLocaleDateString()}`;
                header.appendChild(heading);
                header.appendChild(dateDiv);

                const contentDiv = doc.createElement('div');
                contentDiv.className = 'content';
                contentDiv.textContent = finalText;

                const footer = doc.createElement('div');
                footer.className = 'footer';
                const firma = doc.createElement('div');
                firma.className = 'firma';
                firma.textContent = 'Firma Autorizada';
                footer.appendChild(firma);

                doc.body.appendChild(header);
                doc.body.appendChild(contentDiv);
                doc.body.appendChild(footer);

                printWindow.focus();
                printWindow.print();
            }
        });
    }

    // Modal Agendar Visita
    async function abrirModalAgendarVisita() {
        if (!currentGestion) return;

        // Fetch usuarios if allowed
        let usuariosHtml = '';
        try {
            const res = await fetch(`${apiBase}/tenant/usuarios`);
            const data = await res.json();
            if (data.success && data.data) {
                const currentUser = store.getState().user;
                const options = data.data.map(u => 
                    `<option value="${escapeHtml(u.id)}" ${u.id === currentUser.id ? 'selected' : ''}>${escapeHtml(u.nombre)} ${escapeHtml(u.apellido)} (${escapeHtml(u.rol_nombre)})</option>`
                ).join('');
                usuariosHtml = `
                    <div style="margin-top: 16px; text-align: left;">
                        <label style="display:block; margin-bottom: 8px; font-size: 14px; color: var(--text-secondary);">Usuario Asignado</label>
                        <select id="agenda-usuario" class="form-input" style="width: 100%; padding: 10px;">
                            ${options}
                        </select>
                    </div>
                `;
            } else {
                const currentUser = store.getState().user;
                usuariosHtml = `
                    <div style="margin-top: 16px; text-align: left;">
                        <label style="display:block; margin-bottom: 8px; font-size: 14px; color: var(--text-secondary);">Usuario Asignado</label>
                        <select id="agenda-usuario" class="form-input" style="width: 100%; padding: 10px;" disabled>
                            <option value="${escapeHtml(currentUser.id)}" selected>${escapeHtml(currentUser.nombre)} ${escapeHtml(currentUser.apellido)}</option>
                        </select>
                    </div>
                `;
            }
        } catch(e) {
            const currentUser = store.getState().user;
            usuariosHtml = `
                <div style="margin-top: 16px; text-align: left;">
                    <label style="display:block; margin-bottom: 8px; font-size: 14px; color: var(--text-secondary);">Usuario Asignado</label>
                    <select id="agenda-usuario" class="form-input" style="width: 100%; padding: 10px;" disabled>
                        <option value="${escapeHtml(currentUser.id)}" selected>${escapeHtml(currentUser.nombre)} ${escapeHtml(currentUser.apellido)}</option>
                    </select>
                </div>
            `;
        }

        if (!window.Swal) return;

        window.Swal.fire({
            title: 'Agendar Reunión / Visita',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            html: `
                <div style="text-align: left; margin-top: 10px;">
                    <label style="display:block; margin-bottom: 8px; font-size: 14px; color: var(--text-secondary);">Fecha y Hora</label>
                    <input type="datetime-local" id="agenda-fecha" class="form-input" style="width: 100%; padding: 10px; margin-bottom: 16px;">
                    
                    <label style="display:block; margin-bottom: 8px; font-size: 14px; color: var(--text-secondary);">Título del Evento</label>
                    <input type="text" id="agenda-titulo" class="form-input" style="width: 100%; padding: 10px;" value="Reunión - ${escapeHtml(currentGestion.persona_nombre)} ${escapeHtml(currentGestion.persona_apellido)}">
                    
                    ${usuariosHtml}
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Guardar en Agenda',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
            cancelButtonColor: 'var(--border-color)',
            preConfirm: () => {
                const fecha = document.getElementById('agenda-fecha').value;
                const titulo = document.getElementById('agenda-titulo').value;
                const usuario = document.getElementById('agenda-usuario').value;
                if (!fecha || !titulo) {
                    window.Swal.showValidationMessage('La fecha y el título son obligatorios');
                    return false;
                }
                return { fecha, titulo, usuario };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const { fecha, titulo, usuario } = result.value;
                try {
                    const res = await fetch(`${apiBase}/agenda/eventos`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({
                            titulo,
                            fecha_hora: fecha.replace('T', ' ') + ':00', // MySQL format
                            tipo: 'reunion',
                            gestion_id: currentGestion.id,
                            persona_id: currentGestion.persona_id,
                            usuario_id: usuario
                        })
                    });
                    const data = await res.json();
                    if (data.success) {
                        toast.success('Agendado', 'El evento se ha guardado en el calendario.');
                    } else {
                        toast.error('Error', data.error);
                    }
                } catch(e) {
                    toast.error('Error', 'No se pudo guardar el evento.');
                }
            }
        });
    }

    // Inicializar css spinner animation
    if (!document.getElementById('spinner-style')) {
        const style = document.createElement('style');
        style.id = 'spinner-style';
        style.innerHTML = `@keyframes spin { 100% { transform: rotate(360deg); } }`;
        document.head.appendChild(style);
    }

    // Disparar la primera carga
    loadData();
}
