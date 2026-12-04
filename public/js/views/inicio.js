/* INICIO VIEW WITH INTEGRATED GEMINI AI CHAT AND DYNAMIC KPI SIDEBAR */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

const basePath = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public' 
    : '';

const apiBase = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public/api' 
    : '/api';

export async function render(container) {
    const state = store.getState();
    const user = state.user;

    if (!user) {
        window.location.href = basePath + '/login';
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
                    <a href="/inicio" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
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

                <!-- Logout Button -->
                <div style="margin-top: auto; padding-top: 20px; border-top: 1px solid var(--border);">
                    <button id="logout-btn" class="btn btn-outline" style="width: 100%; justify-content: flex-start; color: var(--danger);">
                        <i data-lucide="log-out"></i>
                        <span>Cerrar Sesión</span>
                    </button>
                </div>
            </aside>

            <!-- Main Panel Content -->
            <main class="content-panel" style="display: flex; flex-direction: column; overflow: hidden; height: 100vh;">
                <!-- Navbar / Header -->
                <header class="content-header" style="display: flex; justify-content: space-between; align-items: center; padding: 16px 32px; border-bottom: 1px solid var(--border); flex-shrink: 0;">
                    <div>
                        <h1 style="font-family: 'Outfit'; font-size: 24px; font-weight: 600;">Hola, ${user.nombre}. ¿En qué te puedo ayudar hoy?</h1>
                        <p style="color: var(--text-secondary); font-size: 14px;">Asistente de IA Integrado con los datos de tu territorio</p>
                    </div>
                    <!-- Daily AI Quota Indicator -->
                    <div id="ia-quota-widget" style="display: flex; align-items: center; gap: 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 10px 16px; min-width: 180px;">
                        <div style="display: flex; flex-direction: column; align-items: flex-end; flex: 1;">
                            <div style="display: flex; justify-content: space-between; width: 100%; margin-bottom: 6px; align-items: center;">
                                <span style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; display: flex; align-items: center; gap: 5px;">
                                    <i data-lucide="sparkles" style="width: 12px; height: 12px; color: var(--primary);"></i>
                                    Consultas IA hoy
                                </span>
                                <span id="ia-quota-text" style="font-size: 12px; font-weight: 700; font-family: 'Outfit'; color: var(--text-primary);">...</span>
                            </div>
                            <div style="width: 100%; height: 5px; background: rgba(255,255,255,0.07); border-radius: 3px; overflow: hidden;">
                                <div id="ia-quota-bar" style="height: 100%; width: 0%; background: linear-gradient(90deg, var(--primary), var(--accent)); border-radius: 3px; transition: width 0.5s ease, background 0.3s ease;"></div>
                            </div>
                        </div>
                    </div>
                </header>

                <div style="display: flex; flex: 1; overflow: hidden;">
                    <!-- Chat Area -->
                    <div style="flex: 1; display: flex; flex-direction: column; padding: 24px; overflow: hidden; border-right: 1px solid var(--border);">
                        <!-- Chat Message History -->
                        <div id="chat-messages" style="flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; padding-right: 8px; margin-bottom: 16px;">
                            <!-- Welcome Message -->
                            <div class="chat-message assistant" style="display: flex; gap: 12px; max-width: 80%; align-self: flex-start;">
                                <div class="avatar" style="width: 36px; height: 36px; border-radius: 50%; background: var(--primary-soft); display: flex; align-items: center; justify-content: center; color: var(--primary); flex-shrink: 0;">
                                    <i data-lucide="sparkles" style="width: 18px; height: 18px;"></i>
                                </div>
                                <div class="message-content glass-card" style="padding: 12px 16px; border-radius: 4px 16px 16px 16px; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255,255,255,0.05);">
                                    <p style="margin: 0; line-height: 1.5; color: var(--text-primary);">¡Hola <strong>${user.nombre}</strong>! Soy tu asistente territorial inteligente. ¿En qué te puedo ayudar hoy?</p>
                                    <p style="margin: 8px 0 0 0; line-height: 1.5; color: var(--text-secondary); font-size: 13px;">Puedo asesorarte sobre cómo mejorar tu llegada a votantes, darte ideas para operativos de campo o resumir el desempeño de las gestiones en curso.</p>
                                </div>
                            </div>
                        </div>

                        <!-- Quick Prompts suggestions -->
                        <div id="quick-prompts" style="display: flex; gap: 12px; margin-bottom: 16px; overflow-x: auto; padding-bottom: 8px; flex-shrink: 0;">
                            <button class="prompt-chip glass-card" data-prompt="¿Cómo mejorar cobertura electoral en mi territorio?" style="padding: 10px 16px; border-radius: 20px; font-size: 13px; text-align: left; background: rgba(255,255,255,0.02); border: 1px solid var(--border); color: var(--text-secondary); cursor: pointer; transition: all 0.2s ease; white-space: nowrap; display: flex; align-items: center; gap: 8px;">
                                <i data-lucide="trending-up" style="width: 14px; height: 14px; color: var(--primary);"></i>
                                <span>¿Cómo mejorar cobertura?</span>
                            </button>
                            <button class="prompt-chip glass-card" data-prompt="Generá un reporte de gestiones de la oficina y cuellos de botella" style="padding: 10px 16px; border-radius: 20px; font-size: 13px; text-align: left; background: rgba(255,255,255,0.02); border: 1px solid var(--border); color: var(--text-secondary); cursor: pointer; transition: all 0.2s ease; white-space: nowrap; display: flex; align-items: center; gap: 8px;">
                                <i data-lucide="file-text" style="width: 14px; height: 14px; color: var(--warning);"></i>
                                <span>Reporte de gestiones</span>
                            </button>
                            <button class="prompt-chip glass-card" data-prompt="Ideas de actividades territoriales o mateadas para el fin de semana" style="padding: 10px 16px; border-radius: 20px; font-size: 13px; text-align: left; background: rgba(255,255,255,0.02); border: 1px solid var(--border); color: var(--text-secondary); cursor: pointer; transition: all 0.2s ease; white-space: nowrap; display: flex; align-items: center; gap: 8px;">
                                <i data-lucide="lightbulb" style="width: 14px; height: 14px; color: var(--success);"></i>
                                <span>Ideas de actividades</span>
                            </button>
                        </div>

                        <!-- Chat Input Box -->
                        <form id="chat-input-form" style="display: flex; gap: 12px; align-items: flex-end; background: rgba(255,255,255,0.02); border: 1px solid var(--border); border-radius: 12px; padding: 8px 12px; flex-shrink: 0;">
                            <textarea 
                                id="chat-message-input" 
                                placeholder="Escribí tu consulta aquí..." 
                                style="flex: 1; background: transparent; border: none; outline: none; color: var(--text-primary); resize: none; max-height: 120px; height: 40px; font-family: inherit; font-size: 14px; line-height: 1.5; padding: 8px 0;"
                                required
                            ></textarea>
                            <button type="submit" id="chat-submit-btn" class="btn btn-primary" style="height: 40px; width: 40px; min-width: 40px; border-radius: 50%; padding: 0; justify-content: center; align-items: center; margin-bottom: 2px;">
                                <i data-lucide="send" style="width: 18px; height: 18px; margin: 0;"></i>
                            </button>
                        </form>
                    </div>

                    <!-- Metrics Side Panel -->
                    <aside style="width: 300px; padding: 24px; overflow-y: auto; display: flex; flex-direction: column; gap: 24px; flex-shrink: 0; background: rgba(0,0,0,0.15);">
                        <h2 style="font-family: 'Outfit'; font-size: 18px; font-weight: 600; margin-bottom: 4px; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="bar-chart-3" style="color: var(--primary); width: 20px; height: 20px;"></i>
                            <span>Resumen Territorial</span>
                        </h2>

                        <!-- Total Padrón Card -->
                        <div class="glass-card" style="padding: 16px; border: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.02); border-radius: 8px;">
                            <p style="color: var(--text-secondary); font-size: 12px; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.05em;">Total Padrón</p>
                            <h3 id="stat-total-padron" style="font-family: 'Outfit'; font-size: 28px; font-weight: 700; color: var(--text-primary); margin: 0;">--</h3>
                        </div>

                        <!-- Cobertura Card -->
                        <div class="glass-card" style="padding: 16px; border: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.02); border-radius: 8px;">
                            <p style="color: var(--text-secondary); font-size: 12px; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.05em;">Cobertura de Asistencia</p>
                            <h3 id="stat-cobertura" style="font-family: 'Outfit'; font-size: 28px; font-weight: 700; color: var(--success); margin: 0;">--</h3>
                            <div class="progress-bar" style="height: 6px; background: rgba(255,255,255,0.05); border-radius: 3px; margin-top: 10px; overflow: hidden;">
                                <div id="stat-cobertura-bar" style="height: 100%; width: 0%; background: var(--success); transition: width 0.5s ease;"></div>
                            </div>
                        </div>

                        <!-- Punteros Card -->
                        <div class="glass-card" style="padding: 16px; border: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.02); border-radius: 8px;">
                            <p style="color: var(--text-secondary); font-size: 12px; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.05em;">Punteros Políticos</p>
                            <h3 id="stat-punteros" style="font-family: 'Outfit'; font-size: 28px; font-weight: 700; color: var(--warning); margin: 0;">--</h3>
                        </div>

                        <!-- Gestiones Card -->
                        <div class="glass-card" style="padding: 16px; border: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.02); border-radius: 8px; display: flex; flex-direction: column; gap: 8px;">
                            <p style="color: var(--text-secondary); font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0;">Gestiones de Oficina</p>
                            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 8px;">
                                <span style="font-size: 13px; color: var(--text-secondary);">Total Iniciadas</span>
                                <strong id="stat-gestiones-total" style="color: var(--text-primary);">--</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <span style="font-size: 13px; color: var(--text-secondary);">🟢 Resueltas</span>
                                <strong id="stat-gestiones-resueltas" style="color: var(--success);">--</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <span style="font-size: 13px; color: var(--text-secondary);">🔴 Pendientes</span>
                                <strong id="stat-gestiones-pendientes" style="color: var(--danger);">--</strong>
                            </div>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    `;

    // Create lucide icons
    if (window.lucide) {
        window.lucide.createIcons();
    }

    // Load metrics from backend
    loadDashboardMetrics();

    // Load AI daily quota indicator
    loadIaQuota();

    // Setup Event Listeners
    setupChatListeners();

    // Auto-resize textarea
    const textarea = document.getElementById('chat-message-input');
    textarea.addEventListener('input', () => {
        textarea.style.height = 'auto';
        textarea.style.height = (textarea.scrollHeight - 16) + 'px';
    });

    textarea.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            document.getElementById('chat-input-form').requestSubmit();
        }
    });

    // Logout logic
    document.getElementById('logout-btn').addEventListener('click', async () => {
        try {
            const response = await fetch(`${apiBase}/auth/logout`, {
                method: 'POST',
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            });
            const data = await response.json();
            if (data.success) {
                store.clearUser();
            }
        } catch (err) {
            console.error(err);
            toast.error('Error', 'No se pudo cerrar la sesión.');
        }
    });
}

async function loadDashboardMetrics() {
    try {
        const response = await fetch(`${apiBase}/social/dashboard-kpis`, {
            headers: { 'X-Requested-With': 'XMLHttpRequest' }
        });
        const res = await response.json();
        
        if (res.success && res.data && res.data.kpis) {
            const kpis = res.data.kpis;

            document.getElementById('stat-total-padron').textContent = kpis.total_personas.toLocaleString();

            const cobertura = kpis.cobertura_porcentaje ?? 0;
            document.getElementById('stat-cobertura').textContent = `${cobertura}%`;
            document.getElementById('stat-cobertura-bar').style.width = `${cobertura}%`;

            // Punteros — fetch separately (not in kpis)
            let punterosCount = 0;
            try {
                const resPunteros = await fetch(`${apiBase}/social/punteros`, {
                    headers: { 'X-Requested-With': 'XMLHttpRequest' }
                });
                const dataPunteros = await resPunteros.json();
                if (dataPunteros.success && dataPunteros.data) {
                    punterosCount = dataPunteros.data.length;
                }
            } catch (_) {}
            document.getElementById('stat-punteros').textContent = punterosCount;

            document.getElementById('stat-gestiones-total').textContent = kpis.total_gestiones;

            let resueltas = 0;
            let pendientes = 0;
            if (kpis.estados) {
                kpis.estados.forEach(g => {
                    const label = g.estado.toLowerCase();
                    if (label.includes('resuel') || label.includes('final')) resueltas = g.cantidad;
                    else if (label.includes('pend')) pendientes = g.cantidad;
                });
            }
            document.getElementById('stat-gestiones-resueltas').textContent = resueltas;
            document.getElementById('stat-gestiones-pendientes').textContent = pendientes;
        }
    } catch (err) {
        console.error("Error loading metrics:", err);
    }
}

function setupChatListeners() {
    const form = document.getElementById('chat-input-form');
    const textarea = document.getElementById('chat-message-input');
    const chatMessages = document.getElementById('chat-messages');

    // Quick prompts click
    const promptChips = document.querySelectorAll('.prompt-chip');
    promptChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const promptText = chip.getAttribute('data-prompt');
            textarea.value = promptText;
            textarea.focus();
            textarea.style.height = 'auto';
            textarea.style.height = (textarea.scrollHeight - 16) + 'px';
        });
    });

    form.addEventListener('submit', async e => {
        e.preventDefault();
        const message = textarea.value.trim();
        if (!message) return;

        // Add user message to UI
        appendMessage('user', message);
        textarea.value = '';
        textarea.style.height = '40px';

        // Add loading placeholder
        const loadingId = appendLoadingIndicator();

        try {
            const params = new URLSearchParams();
            params.append('message', message);

            const response = await fetch(`${apiBase}/social/chat-ia`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: params
            });

            const res = await response.json();
            removeLoadingIndicator(loadingId);

            if (res.success && res.response) {
                appendMessage('assistant', res.response);
                // Refresh quota after a successful request
                loadIaQuota();
            } else {
                appendMessage('assistant', `⚠️ Ocurrió un error al procesar tu consulta: ${res.error || 'Intentalo de nuevo más tarde.'}`);
            }
        } catch (err) {
            console.error(err);
            removeLoadingIndicator(loadingId);
            appendMessage('assistant', '⚠️ Error de red. No pudimos conectarnos con el servidor del asistente.');
        }
    });
}

function appendMessage(sender, text) {
    const chatMessages = document.getElementById('chat-messages');
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-message ${sender}`;
    msgDiv.style.display = 'flex';
    msgDiv.style.gap = '12px';
    msgDiv.style.maxWidth = '80%';
    msgDiv.style.alignSelf = sender === 'user' ? 'flex-end' : 'flex-start';

    // Format markdown text slightly (bold, lists, etc.)
    const formattedText = formatMarkdown(text);

    if (sender === 'user') {
        msgDiv.innerHTML = `
            <div class="message-content glass-card" style="padding: 12px 16px; border-radius: 16px 4px 16px 16px; background: var(--primary-soft); border: 1px solid var(--primary-border);">
                <p style="margin: 0; line-height: 1.5; color: var(--text-primary); white-space: pre-wrap;">${formattedText}</p>
            </div>
            <div class="avatar" style="width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,0.05); display: flex; align-items: center; justify-content: center; color: var(--text-primary); flex-shrink: 0;">
                <i data-lucide="user" style="width: 18px; height: 18px;"></i>
            </div>
        `;
    } else {
        msgDiv.innerHTML = `
            <div class="avatar" style="width: 36px; height: 36px; border-radius: 50%; background: var(--primary-soft); display: flex; align-items: center; justify-content: center; color: var(--primary); flex-shrink: 0;">
                <i data-lucide="sparkles" style="width: 18px; height: 18px;"></i>
            </div>
            <div class="message-content glass-card" style="padding: 12px 16px; border-radius: 4px 16px 16px 16px; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255,255,255,0.05); overflow-x: auto;">
                <div style="line-height: 1.6; color: var(--text-primary); margin: 0; white-space: pre-wrap;">${formattedText}</div>
            </div>
        `;
    }

    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    if (window.lucide) {
        window.lucide.createIcons({
            attrs: { style: 'width: 18px; height: 18px;' },
            node: msgDiv
        });
    }
}

function appendLoadingIndicator() {
    const chatMessages = document.getElementById('chat-messages');
    const loadingId = 'loading-' + Date.now();
    const msgDiv = document.createElement('div');
    msgDiv.id = loadingId;
    msgDiv.className = 'chat-message assistant loading';
    msgDiv.style.display = 'flex';
    msgDiv.style.gap = '12px';
    msgDiv.style.maxWidth = '80%';
    msgDiv.style.alignSelf = 'flex-start';

    msgDiv.innerHTML = `
        <div class="avatar" style="width: 36px; height: 36px; border-radius: 50%; background: var(--primary-soft); display: flex; align-items: center; justify-content: center; color: var(--primary); flex-shrink: 0;">
            <i data-lucide="sparkles" style="width: 18px; height: 18px;"></i>
        </div>
        <div class="message-content glass-card" style="padding: 12px 16px; border-radius: 4px 16px 16px 16px; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255,255,255,0.05); display: flex; align-items: center; gap: 8px;">
            <div class="chat-loading-dots" style="display: flex; gap: 4px;">
                <span style="width: 6px; height: 6px; background: var(--primary); border-radius: 50%; display: inline-block; animation: bounce-dot 1.4s infinite ease-in-out both; animation-delay: -0.32s;"></span>
                <span style="width: 6px; height: 6px; background: var(--primary); border-radius: 50%; display: inline-block; animation: bounce-dot 1.4s infinite ease-in-out both; animation-delay: -0.16s;"></span>
                <span style="width: 6px; height: 6px; background: var(--primary); border-radius: 50%; display: inline-block; animation: bounce-dot 1.4s infinite ease-in-out both;"></span>
            </div>
            <span style="color: var(--text-secondary); font-size: 13px;">Procesando datos territoriales...</span>
        </div>
    `;

    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    if (window.lucide) {
        window.lucide.createIcons({
            attrs: { style: 'width: 18px; height: 18px;' },
            node: msgDiv
        });
    }

    return loadingId;
}

function removeLoadingIndicator(id) {
    const indicator = document.getElementById(id);
    if (indicator) {
        indicator.remove();
    }
}

/**
 * Fetch and render the daily AI quota indicator widget.
 * Also enables/disables the chat form based on ia_enabled.
 */
async function loadIaQuota() {
    try {
        const res = await fetch(`${apiBase}/social/ia-quota`, {
            headers: { 'X-Requested-With': 'XMLHttpRequest' }
        });
        const data = await res.json();
        if (!data.success) return;

        const { ia_enabled, used, limit, remaining } = data;
        const chatTextarea = document.getElementById('chat-message-input');
        const chatSubmit   = document.getElementById('chat-submit-btn');
        const textEl = document.getElementById('ia-quota-text');
        const barEl  = document.getElementById('ia-quota-bar');
        const widget = document.getElementById('ia-quota-widget');

        if (!textEl || !barEl) return;

        if (!ia_enabled) {
            // IA disabled for this org
            textEl.textContent = 'No habilitado';
            textEl.style.color = 'var(--text-muted)';
            barEl.style.width = '0%';
            barEl.style.background = 'rgba(255,255,255,0.05)';
            if (widget) {
                widget.title = 'El asistente de IA no está habilitado en tu plan actual.';
                widget.style.borderColor = 'rgba(255,255,255,0.05)';
            }
            // Disable chat form
            if (chatTextarea) {
                chatTextarea.disabled = true;
                chatTextarea.placeholder = 'El asistente de IA no está disponible en tu plan. Contactá a tu administrador.';
                chatTextarea.style.opacity = '0.45';
            }
            if (chatSubmit) {
                chatSubmit.disabled = true;
                chatSubmit.style.opacity = '0.3';
            }
            return;
        }

        // IA enabled — restore active state
        if (chatTextarea) {
            chatTextarea.disabled = false;
            chatTextarea.placeholder = 'Escribí tu consulta aquí...';
            chatTextarea.style.opacity = '';
        }
        if (chatSubmit) {
            chatSubmit.disabled = false;
            chatSubmit.style.opacity = '';
        }

        const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
        textEl.textContent = `${used} / ${limit}`;

        let barColor = 'linear-gradient(90deg, var(--primary), var(--accent))';
        if (pct >= 90) {
            barColor = 'linear-gradient(90deg, #ef4444, #dc2626)';
            textEl.style.color = 'var(--danger)';
        } else if (pct >= 65) {
            barColor = 'linear-gradient(90deg, #f59e0b, #d97706)';
            textEl.style.color = 'var(--warning)';
        } else {
            textEl.style.color = 'var(--text-primary)';
        }

        barEl.style.width  = `${pct}%`;
        barEl.style.background = barColor;

        if (widget) widget.title = `Te quedan ${remaining} consultas IA por hoy`;

    } catch (_) {
        // Silently ignore quota fetch errors — non-critical UI
    }
}

// Simple markdown formatter helper
function formatMarkdown(text) {
    // Escape HTML to prevent injection
    let safe = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    // Convert **bold**
    safe = safe.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Convert *italic*
    safe = safe.replace(/\*(.*?)\*/g, '<em>$1</em>');

    // Convert lists
    safe = safe.replace(/^- (.*?)$/gm, '• $1');

    return safe;
}

// Add CSS keyframe for bounce dot if not already in document
if (!document.getElementById('chat-style-keyframes')) {
    const style = document.createElement('style');
    style.id = 'chat-style-keyframes';
    style.textContent = `
        @keyframes bounce-dot {
            0%, 80%, 100% { transform: scale(0); }
            40% { transform: scale(1.0); }
        }
        .prompt-chip:hover {
            background: rgba(255,255,255,0.06) !important;
            border-color: var(--primary) !important;
            color: var(--text-primary) !important;
            transform: translateY(-1px);
        }
        .chat-message.user .message-content p {
            margin: 0;
        }
    `;
    document.head.appendChild(style);
}
