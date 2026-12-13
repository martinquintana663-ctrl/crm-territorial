/* PUBLIC RESPONDER-ENCUESTA VIEW CONTROLLER - CRM TERRITORIAL */

import { toast } from '../components/toast.js';

import { apiBase } from '../config.js';
import { escapeHtml } from '../utils/escape.js';

export async function render(container) {
    // Determine the survey ID from URL parameter
    const params = new URLSearchParams(window.location.search);
    const surveyId = params.get('id');

    if (!surveyId) {
        container.innerHTML = `
            <div class="login-wrapper">
                <div class="glow-orb orb-1"></div>
                <div class="login-container" style="max-width: 500px;">
                    <div class="glass-card" style="text-align: center; padding: 40px 32px;">
                        <i data-lucide="help-circle" style="width: 58px; height: 58px; color: var(--danger); margin-bottom: 20px;"></i>
                        <h2 style="font-family: 'Outfit'; font-size: 24px; font-weight: 700; margin-bottom: 12px; color: var(--text-primary);">Enlace Inválido</h2>
                        <p style="color: var(--text-secondary); line-height: 1.6; margin-bottom: 0;">
                            No se especificó ninguna encuesta para responder. Por favor solicitá el link correcto a tu referente de campaña.
                        </p>
                    </div>
                </div>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons({ node: container });
        return;
    }

    // Render loading state
    container.innerHTML = `
        <div class="login-wrapper">
            <div class="glow-orb orb-1"></div>
            <div class="login-container" style="max-width: 550px; text-align: center;">
                <div class="glass-card" style="padding: 40px 32px;">
                    <div class="btn-spinner" style="width: 32px; height: 32px; border-top-color: var(--primary); margin: 0 auto 16px auto;"></div>
                    <p style="color: var(--text-secondary);">Cargando cuestionario público...</p>
                </div>
            </div>
        </div>
    `;

    try {
        const response = await fetch(`${apiBase}/encuestas-public/${surveyId}`);
        const json = await response.json();

        if (json.success && json.data) {
            renderSurveyForm(container, json.data);
        } else {
            renderErrorCard(container, json.error || 'La encuesta no está activa o ya no existe.');
        }
    } catch (err) {
        console.error(err);
        renderErrorCard(container, 'No se pudo conectar con el servidor. Verificá tu señal de internet.');
    }
}

function renderErrorCard(container, errorMsg) {
    container.innerHTML = `
        <div class="login-wrapper">
            <div class="glow-orb orb-1"></div>
            <div class="login-container" style="max-width: 500px;">
                <div class="glass-card" style="text-align: center; padding: 40px 32px; border-color: rgba(239, 68, 68, 0.2);">
                    <i data-lucide="alert-triangle" style="width: 58px; height: 58px; color: var(--danger); margin-bottom: 20px;"></i>
                    <h2 style="font-family: 'Outfit'; font-size: 24px; font-weight: 700; margin-bottom: 12px; color: var(--text-primary);">Encuesta no Disponible</h2>
                    <p style="color: var(--text-secondary); line-height: 1.6; margin-bottom: 0;">
                        ${escapeHtml(errorMsg)}
                    </p>
                </div>
            </div>
        </div>
    `;
    if (window.lucide) window.lucide.createIcons({ node: container });
}

function renderSurveyForm(container, meta) {
    const isAnon = parseInt(meta.anonima) === 1;

    let pFields = '';
    if (!isAnon) {
        pFields = `
            <div class="glass-card" style="padding: 24px; margin-bottom: 20px; text-align: left;">
                <h3 style="margin-top: 0; margin-bottom: 16px; font-family: 'Outfit'; font-size: 16px; color: var(--primary-light); border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                    Datos Personales
                </h3>
                <div style="display: flex; flex-direction: column; gap: 14px;">
                    <div class="form-group" style="margin-bottom:0;">
                        <label class="form-label">Nombre Completo *</label>
                        <div class="input-container">
                            <input type="text" id="resp-p-nombre" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Ej. Juan Pérez" required>
                        </div>
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label class="form-label">DNI / Documento de Identidad *</label>
                        <div class="input-container">
                            <input type="text" id="resp-p-dni" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Ej. 12345678" required>
                        </div>
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label class="form-label">Teléfono / WhatsApp *</label>
                        <div class="input-container">
                            <input type="text" id="resp-p-telefono" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Ej. 1123456789" required>
                        </div>
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label class="form-label">Correo Electrónico (Email)</label>
                        <div class="input-container">
                            <input type="email" id="resp-p-email" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Ej. juan@correo.com">
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    let questionsHtml = '';
    meta.preguntas.forEach((q, idx) => {
        let inputField = '';

        const safeQId = escapeHtml(q.id);
        if (q.tipo === 'unica' || q.tipo === 'si_no') {
            const opts = q.tipo === 'si_no' 
                ? [{ id: 'si', opcion: 'Sí' }, { id: 'no', opcion: 'No' }] 
                : (q.opciones || []);

            inputField = `
                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${opts.map(o => `
                        <label style="display:flex; align-items:center; gap:10px; font-size:14px; cursor:pointer; color:var(--text-primary);">
                            <input type="radio" name="resp-q-${safeQId}" value="${escapeHtml(o.id || o.opcion)}" style="cursor:pointer;" required>
                            <span>${escapeHtml(o.opcion)}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (q.tipo === 'multiple') {
            const opts = q.opciones || [];
            inputField = `
                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${opts.map(o => `
                        <label style="display:flex; align-items:center; gap:10px; font-size:14px; cursor:pointer; color:var(--text-primary);">
                            <input type="checkbox" class="resp-q-cb-${safeQId}" value="${escapeHtml(o.id)}" style="cursor:pointer;">
                            <span>${escapeHtml(o.opcion)}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (q.tipo === 'escala' || q.tipo === 'nps') {
            const max = q.tipo === 'escala' ? 10 : 10;
            const start = q.tipo === 'escala' ? 1 : 0;
            const vals = Array.from({ length: max - start + 1 }, (_, i) => start + i);
            inputField = `
                <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:6px; width: 100%;">
                    ${vals.map(v => `
                        <label style="display:flex; flex-direction:column; align-items:center; gap:6px; font-size:12px; cursor:pointer; min-width:32px;">
                            <input type="radio" name="resp-q-${safeQId}" value="${v}" required>
                            <span style="font-weight:600; padding:8px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); border-radius:4px; min-width:28px; text-align:center; color:var(--text-primary);">${v}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (q.tipo === 'estrellas') {
            inputField = `
                <div style="display:flex; gap:14px; font-size:28px; color:var(--warning);">
                    ${[1,2,3,4,5].map(v => `
                        <label style="cursor:pointer;">
                            <input type="radio" name="resp-q-${safeQId}" value="${v}" style="display:none;" required>
                            <span class="star-icon" data-val="${v}" style="opacity:0.3; transition:opacity 0.2s;">★</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (q.tipo === 'ranking') {
            const opts = q.opciones || [];
            inputField = `
                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${opts.map((o, oIdx) => `
                        <div style="display:flex; gap:10px; align-items:center;">
                            <span style="font-size:13px; color:var(--text-secondary); min-width:90px;">Preferencia ${oIdx + 1}:</span>
                            <select class="form-input resp-q-rank-${safeQId}" style="padding:8px 12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;" required>
                                <option value="">Seleccionar...</option>
                                ${opts.map(op => `<option value="${escapeHtml(op.id)}">${escapeHtml(op.opcion)}</option>`).join('')}
                            </select>
                        </div>
                    `).join('')}
                </div>
            `;
        } else {
            // texto
            inputField = `
                <textarea id="resp-q-${safeQId}" class="form-input resp-q-text" maxlength="1000" data-counter="resp-q-counter-${safeQId}" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); min-height:80px; resize:vertical;" placeholder="Escribí tu respuesta acá..." required></textarea>
                <div style="text-align:right; font-size:11px; color:var(--text-muted); margin-top:4px;">
                    <span id="resp-q-counter-${safeQId}">0</span> / 1000 caracteres
                </div>
            `;
        }

        questionsHtml += `
            <div class="glass-card" style="padding: 24px; margin-bottom: 20px; text-align: left;">
                <h4 style="margin-top:0; margin-bottom:14px; font-family:'Outfit'; font-size:15px; color:var(--text-primary); line-height:1.4;">
                    ${idx + 1}. ${escapeHtml(q.pregunta)}
                </h4>
                ${inputField}
            </div>
        `;
    });

    container.innerHTML = `
        <div class="login-wrapper" style="align-items: flex-start; padding: 40px 16px;">
            <div class="glow-orb orb-1"></div>
            <div class="glow-orb orb-2"></div>
            
            <div class="login-container" style="max-width: 600px; width: 100%;">
                <header style="text-align: center; margin-bottom: 28px;">
                    <h1 style="font-size: 28px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 8px; color: var(--text-primary);">${escapeHtml(meta.titulo)}</h1>
                    <p style="color: var(--text-secondary); font-size: 14px; line-height: 1.5;">${escapeHtml(meta.descripcion || 'Por favor completa el siguiente cuestionario de opinión pública.')}</p>
                </header>

                <form id="form-public-survey">
                    ${pFields}
                    ${questionsHtml}
                    <button type="submit" id="btn-submit-public-form" class="btn btn-primary btn-block" style="margin-top: 10px; height: 48px;">
                        <span>Enviar Cuestionario</span>
                        <i data-lucide="send"></i>
                    </button>
                </form>
            </div>
        </div>
    `;

    // Stars interactivity
    container.querySelectorAll('.star-icon').forEach(star => {
        star.addEventListener('click', (e) => {
            const val = parseInt(e.target.dataset.val);
            const parent = e.target.closest('div');
            parent.querySelectorAll('.star-icon').forEach(s => {
                s.style.opacity = parseInt(s.dataset.val) <= val ? '1' : '0.3';
            });
        });
    });

    // Character counters for free-text fields
    container.querySelectorAll('.resp-q-text').forEach(textarea => {
        const counterEl = document.getElementById(textarea.dataset.counter);
        if (!counterEl) return;
        textarea.addEventListener('input', () => {
            counterEl.textContent = String(textarea.value.length);
        });
    });

    // Handle submit
    document.getElementById('form-public-survey').addEventListener('submit', (e) => {
        handleSurveySubmit(e, meta);
    });

    if (window.lucide) window.lucide.createIcons({ node: container });
}

async function handleSurveySubmit(e, meta) {
    e.preventDefault();

    const isAnon = parseInt(meta.anonima) === 1;

    let pData = {};
    if (!isAnon) {
        pData = {
            nombre: document.getElementById('resp-p-nombre').value.trim(),
            dni: document.getElementById('resp-p-dni').value.trim(),
            telefono: document.getElementById('resp-p-telefono').value.trim(),
            email: document.getElementById('resp-p-email').value.trim()
        };
    }

    // Read answers
    const respuestas = [];
    let isValid = true;

    meta.preguntas.forEach(q => {
        if (q.tipo === 'unica' || q.tipo === 'si_no') {
            const checked = e.target.querySelector(`input[name="resp-q-${q.id}"]:checked`);
            if (checked) {
                let oId = null;
                if (q.tipo === 'unica') {
                    const optMatch = q.opciones.find(o => String(o.id) === String(checked.value) || String(o.opcion) === String(checked.value));
                    oId = optMatch ? optMatch.id : null;
                }
                respuestas.push({
                    pregunta_id: q.id,
                    opcion_id: oId,
                    respuesta_texto: checked.value
                });
            } else {
                isValid = false;
            }
        } else if (q.tipo === 'multiple') {
            const cbChecked = e.target.querySelectorAll(`.resp-q-cb-${q.id}:checked`);
            const checkedOids = Array.from(cbChecked).map(cb => {
                const optMatch = q.opciones.find(o => String(o.id) === String(cb.value) || String(o.opcion) === String(cb.value));
                return optMatch ? optMatch.id : null;
            }).filter(id => id !== null);
            respuestas.push({
                pregunta_id: q.id,
                opcion_id: checkedOids,
                respuesta_texto: null
            });
        } else if (q.tipo === 'escala' || q.tipo === 'nps') {
            const checked = e.target.querySelector(`input[name="resp-q-${q.id}"]:checked`);
            if (checked) {
                respuestas.push({
                    pregunta_id: q.id,
                    respuesta_texto: checked.value
                });
            } else {
                isValid = false;
            }
        } else if (q.tipo === 'estrellas') {
            const checked = e.target.querySelector(`input[name="resp-q-${q.id}"]:checked`);
            if (checked) {
                respuestas.push({
                    pregunta_id: q.id,
                    respuesta_texto: checked.value
                });
            } else {
                isValid = false;
            }
        } else if (q.tipo === 'ranking') {
            const selects = e.target.querySelectorAll(`.resp-q-rank-${q.id}`);
            const rankVals = Array.from(selects).map(sel => {
                const optMatch = q.opciones.find(o => String(o.id) === String(sel.value) || String(o.opcion) === String(sel.value));
                return optMatch ? optMatch.id : null;
            });
            if (rankVals.some(v => v === null || v === '')) {
                isValid = false;
            } else {
                respuestas.push({
                    pregunta_id: q.id,
                    opcion_id: rankVals,
                    respuesta_texto: rankVals.join(',')
                });
            }
        } else {
            // texto
            const txt = document.getElementById(`resp-q-${q.id}`).value.trim();
            respuestas.push({
                pregunta_id: q.id,
                respuesta_texto: txt
            });
        }
    });

    if (!isValid) {
        toast.error('Incompleto', 'Por favor responde todas las preguntas del cuestionario.');
        return;
    }

    const submitBtn = document.getElementById('btn-submit-public-form');
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<div class="btn-spinner" style="margin-right:8px;"></div> Enviando respuestas...`;

    const payload = {
        participante: pData,
        respuestas: respuestas
    };

    // Capture location if allowed
    const sendResponse = async (dataPayload) => {
        try {
            const response = await fetch(`${apiBase}/encuestas-public/${meta.id}/responder`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify(dataPayload)
            });
            const res = await response.json();

            if (res.success) {
                renderSuccessCard(e.target.parentNode);
            } else {
                toast.error('Error al enviar', res.error || 'Ocurrió un error inesperado.');
                submitBtn.disabled = false;
                submitBtn.innerHTML = `<span>Enviar Cuestionario</span> <i data-lucide="send"></i>`;
                if (window.lucide) window.lucide.createIcons({ node: submitBtn });
            }
        } catch (err) {
            console.error(err);
            toast.error('Error de red', 'No se pudo conectar con el servidor.');
            submitBtn.disabled = false;
            submitBtn.innerHTML = `<span>Enviar Cuestionario</span> <i data-lucide="send"></i>`;
            if (window.lucide) window.lucide.createIcons({ node: submitBtn });
        }
    };

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                payload.participante.latitud = pos.coords.latitude;
                payload.participante.longitud = pos.coords.longitude;
                sendResponse(payload);
            },
            () => {
                sendResponse(payload);
            },
            { timeout: 5000 }
        );
    } else {
        sendResponse(payload);
    }
}

function renderSuccessCard(wrapper) {
    wrapper.innerHTML = `
        <div class="glass-card" style="text-align: center; padding: 40px 32px; border-color: rgba(16, 185, 129, 0.2);">
            <i data-lucide="check-circle2" style="width: 58px; height: 58px; color: var(--success); margin-bottom: 20px;"></i>
            <h2 style="font-family: 'Outfit'; font-size: 24px; font-weight: 700; margin-bottom: 12px; color: var(--text-primary);">¡Muchas Gracias!</h2>
            <p style="color: var(--text-secondary); line-height: 1.6; margin-bottom: 0;">
                Tus respuestas fueron registradas correctamente. Tu opinión contribuye a mejorar los proyectos y propuestas en el territorio.
            </p>
        </div>
    `;
    if (window.lucide) window.lucide.createIcons({ node: wrapper });
}
