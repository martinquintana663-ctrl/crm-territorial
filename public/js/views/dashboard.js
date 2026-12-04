/* SMART DASHBOARD VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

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
                    <a href="/dashboard" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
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
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Dashboard Inteligente</h1>
                        <p style="color: var(--text-secondary);">Estadísticas territoriales, demográficas y de asistencia social</p>
                    </div>
                    <div style="display: flex; gap: 12px; align-items: center;">
                        <span style="background: var(--primary-soft); color: var(--primary); padding: 6px 12px; border-radius: var(--radius-sm); font-size: 12px; font-weight: 600; font-family: 'Outfit'; border: 1px solid var(--primary-soft); text-transform: uppercase;">
                            ${user.rol}
                        </span>
                    </div>
                </header>

                <!-- 1. KPI Cards Grid -->
                <div class="kpi-grid">
                    <!-- KPI 1: Padron Total -->
                    <div class="kpi-card kpi-blue">
                        <div class="kpi-icon">
                            <i data-lucide="users"></i>
                        </div>
                        <div class="kpi-info">
                            <h4>Ciudadanos</h4>
                            <div class="kpi-value" id="kpi-total-personas">
                                <span class="skeleton" style="width: 50px; height: 26px; display: inline-block;"></span>
                            </div>
                        </div>
                    </div>
                    <!-- KPI 2: Cobertura Social -->
                    <div class="kpi-card kpi-accent">
                        <div class="kpi-icon">
                            <i data-lucide="heart"></i>
                        </div>
                        <div class="kpi-info">
                            <h4>Cobertura</h4>
                            <div class="kpi-value" id="kpi-cobertura">
                                <span class="skeleton" style="width: 70px; height: 26px; display: inline-block;"></span>
                            </div>
                        </div>
                    </div>
                    <!-- KPI 3: Gestiones Activas -->
                    <div class="kpi-card kpi-warning">
                        <div class="kpi-icon">
                            <i data-lucide="clock"></i>
                        </div>
                        <div class="kpi-info">
                            <h4>Gestiones Activas</h4>
                            <div class="kpi-value" id="kpi-gestiones-activas">
                                <span class="skeleton" style="width: 50px; height: 26px; display: inline-block;"></span>
                            </div>
                        </div>
                    </div>
                    <!-- KPI 4: Casos Resueltos -->
                    <div class="kpi-card kpi-success">
                        <div class="kpi-icon">
                            <i data-lucide="check-circle-2"></i>
                        </div>
                        <div class="kpi-info">
                            <h4>Casos Resueltos</h4>
                            <div class="kpi-value" id="kpi-gestiones-resueltas">
                                <span class="skeleton" style="width: 50px; height: 26px; display: inline-block;"></span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 2. Central Section (Circuito & Tipos) -->
                <div class="dashboard-grid">
                    <!-- Cobertura por Circuito -->
                    <div class="glass-card" style="display: flex; flex-direction: column;">
                        <h3 style="margin-bottom: 20px; font-size: 18px; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="map" style="color: var(--primary); width: 20px; height: 20px;"></i>
                            Cobertura por Circuito Electoral
                        </h3>
                        <div style="flex-grow: 1; overflow-y: auto; max-height: 350px; padding-right: 4px;">
                            <table class="table-premium" style="width: 100%; border-collapse: collapse; text-align: left;">
                                <thead>
                                    <tr style="border-bottom: 1px solid var(--border-color);">
                                        <th style="padding: 10px 12px; color: var(--text-muted); font-size: 11px; text-transform: uppercase;">Circuito</th>
                                        <th style="padding: 10px 12px; color: var(--text-muted); font-size: 11px; text-transform: uppercase; text-align: center;">Total</th>
                                        <th style="padding: 10px 12px; color: var(--text-muted); font-size: 11px; text-transform: uppercase; text-align: center;">Asistidos</th>
                                        <th style="padding: 10px 12px; color: var(--text-muted); font-size: 11px; text-transform: uppercase; text-align: center;">Porcentaje</th>
                                    </tr>
                                </thead>
                                <tbody id="circuito-stats-body">
                                    <tr>
                                        <td style="padding: 10px 12px;"><span class="skeleton" style="width: 80px; height: 16px; display: block;"></span></td>
                                        <td style="padding: 10px 12px;"><span class="skeleton" style="width: 35px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                        <td style="padding: 10px 12px;"><span class="skeleton" style="width: 35px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                        <td style="padding: 10px 12px;"><span class="skeleton" style="width: 70px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 10px 12px;"><span class="skeleton" style="width: 60px; height: 16px; display: block;"></span></td>
                                        <td style="padding: 10px 12px;"><span class="skeleton" style="width: 40px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                        <td style="padding: 10px 12px;"><span class="skeleton" style="width: 40px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                        <td style="padding: 10px 12px;"><span class="skeleton" style="width: 70px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Tipos de Ayuda Solicitados -->
                    <div class="glass-card" style="display: flex; flex-direction: column;">
                        <h3 style="margin-bottom: 20px; font-size: 18px; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="activity" style="color: var(--accent); width: 20px; height: 20px;"></i>
                            Tipos de Asistencia Solicitados
                        </h3>
                        <div id="tipos-gestiones-container" class="dashboard-list" style="flex-grow: 1; overflow-y: auto; max-height: 350px; padding-right: 4px;">
                            <div style="padding: 8px 0;">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                                    <span class="skeleton" style="width: 120px; height: 14px; display: block;"></span>
                                    <span class="skeleton" style="width: 30px; height: 14px; display: block;"></span>
                                </div>
                                <div class="progress-bar-premium">
                                    <div class="progress-bar-fill skeleton" style="width: 100%;"></div>
                                </div>
                            </div>
                            <div style="padding: 8px 0;">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                                    <span class="skeleton" style="width: 90px; height: 14px; display: block;"></span>
                                    <span class="skeleton" style="width: 20px; height: 14px; display: block;"></span>
                                </div>
                                <div class="progress-bar-premium">
                                    <div class="progress-bar-fill skeleton" style="width: 100%;"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 3. Lower Section (Demographics & Recent Gestiones) -->
                <div class="dashboard-grid">
                    <!-- Demografía -->
                    <div class="glass-card">
                        <h3 style="margin-bottom: 20px; font-size: 18px; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="pie-chart" style="color: var(--warning); width: 20px; height: 20px;"></i>
                            Estructura Demográfica (Padrón)
                        </h3>
                        <div class="demographics-container">
                            <!-- Gender split -->
                            <div>
                                <div style="display: flex; justify-content: space-between; font-size: 13px; color: var(--text-secondary); margin-bottom: 8px;">
                                    <span>Distribución por Sexo</span>
                                    <span id="gender-legend" style="font-weight: 500; font-size: 11px;"><span class="skeleton" style="width: 110px; height: 12px; display: inline-block;"></span></span>
                                </div>
                                <div class="gender-split" id="gender-split-bar">
                                    <div class="skeleton" style="width: 100%; height: 24px;"></div>
                                </div>
                            </div>
                            <!-- Age split -->
                            <div>
                                <h4 style="font-size: 13px; color: var(--text-secondary); margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.05em;">Rangos de Edad</h4>
                                <div class="dashboard-list" id="age-split-list">
                                    <div class="dashboard-item" style="padding: 8px 12px;"><span class="skeleton" style="width: 130px; height: 14px; display: block;"></span><span class="skeleton" style="width: 30px; height: 14px; display: block;"></span></div>
                                    <div class="dashboard-item" style="padding: 8px 12px;"><span class="skeleton" style="width: 150px; height: 14px; display: block;"></span><span class="skeleton" style="width: 25px; height: 14px; display: block;"></span></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Últimas Gestiones -->
                    <div class="glass-card" style="display: flex; flex-direction: column;">
                        <h3 style="margin-bottom: 20px; font-size: 18px; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="history" style="color: var(--success); width: 20px; height: 20px;"></i>
                            Últimas Solicitudes Registradas
                        </h3>
                        <div id="recent-gestiones-list" class="dashboard-list" style="flex-grow: 1; overflow-y: auto; max-height: 350px; padding-right: 4px;">
                            <div class="dashboard-item" style="height: 52px; padding: 12px;"><span class="skeleton" style="width: 100%; height: 100%; display: block;"></span></div>
                            <div class="dashboard-item" style="height: 52px; padding: 12px;"><span class="skeleton" style="width: 100%; height: 100%; display: block;"></span></div>
                        </div>
                    </div>
                </div>

                <!-- 4. Schools statistics -->
                <div class="glass-card" style="margin-top: 16px;">
                    <h3 style="font-family: 'Outfit'; margin-bottom: 20px; display: flex; align-items: center; gap: 8px; margin-top: 0;">
                        <i data-lucide="building-2" style="color: var(--primary); width: 22px; height: 22px;"></i>
                        Estadísticas por Escuela de Votación
                    </h3>
                    <div style="overflow-x: auto;">
                        <table class="table-premium" style="width: 100%; border-collapse: collapse; text-align: left;">
                            <thead>
                                <tr style="border-bottom: 1px solid var(--border-color);">
                                    <th style="padding: 12px 16px; color: var(--text-muted); font-size: 12px; text-transform: uppercase;">Escuela / Establecimiento</th>
                                    <th style="padding: 12px 16px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; text-align: center;">Total Empadronados</th>
                                    <th style="padding: 12px 16px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; text-align: center;">Asistidos (Gestiones)</th>
                                    <th style="padding: 12px 16px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; text-align: center;">Cobertura</th>
                                </tr>
                            </thead>
                            <tbody id="school-stats-body">
                                <tr>
                                    <td style="padding: 14px 16px;"><span class="skeleton" style="width: 220px; height: 16px; display: block;"></span></td>
                                    <td style="padding: 14px 16px;"><span class="skeleton" style="width: 45px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                    <td style="padding: 14px 16px;"><span class="skeleton" style="width: 45px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                    <td style="padding: 14px 16px;"><span class="skeleton" style="width: 80px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                </tr>
                                <tr>
                                    <td style="padding: 14px 16px;"><span class="skeleton" style="width: 180px; height: 16px; display: block;"></span></td>
                                    <td style="padding: 14px 16px;"><span class="skeleton" style="width: 40px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                    <td style="padding: 14px 16px;"><span class="skeleton" style="width: 50px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                    <td style="padding: 14px 16px;"><span class="skeleton" style="width: 80px; height: 16px; display: block; margin: 0 auto;"></span></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                <div class="ambient-glow"></div>
            </main>
        </div>
    `;

    // Process Lucide Icons
    if (window.lucide) {
        window.lucide.createIcons();
    }

    // Attach Logout Click Listener
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    // Load dynamic data in parallel
    loadAllStats();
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
            toast.success('Sesión Cerrada', 'Hasta luego. Esperamos verte pronto.');
            store.clearUser();
        } else {
            toast.error('Error al salir', 'Ocurrió un error al cerrar la sesión.');
        }
    } catch (error) {
        console.error('Logout error:', error);
        toast.error('Error de Conexión', 'No pudimos conectarnos al servidor.');
    }
}

async function loadAllStats() {
    // 1. Fetch school stats (already existing api)
    loadSchoolStats();

    // 2. Fetch main dashboard kpis and stats
    try {
        const res = await fetch(`${apiBase}/social/dashboard-kpis`);
        const json = await res.json();

        if (json.success && json.data) {
            populateDashboard(json.data);
        } else {
            toast.error('Error del Panel', 'No se pudieron recuperar las estadísticas principales.');
        }
    } catch (error) {
        console.error('Error fetching dashboard statistics:', error);
        toast.error('Error de Conexión', 'No se pudo conectar con la API del panel.');
    }
}

function populateDashboard(data) {
    const kpis = data.kpis;
    const demographics = data.demographics;
    const circuitos = data.circuitos;
    const tiposGestiones = data.tipos_gestiones;
    const recentGestiones = data.recent_gestiones;

    // 1. KPIs
    document.getElementById('kpi-total-personas').textContent = kpis.total_personas;
    document.getElementById('kpi-cobertura').textContent = `${kpis.cobertura_porcentaje}%`;

    // Active gestiones: Pendiente (1) + En Proceso (2)
    // Resolved: Resuelto (3)
    let pendingCount = 0;
    let inProcessCount = 0;
    let resolvedCount = 0;

    if (kpis.estados) {
        kpis.estados.forEach(e => {
            const name = e.estado.toLowerCase();
            const qty = parseInt(e.cantidad || 0);
            if (name.includes('pendiente')) {
                pendingCount += qty;
            } else if (name.includes('proceso') || name.includes('trámite')) {
                inProcessCount += qty;
            } else if (name.includes('resuelto') || name.includes('finalizado')) {
                resolvedCount += qty;
            } else {
                // fallback if not mapped
                pendingCount += qty;
            }
        });
    }

    document.getElementById('kpi-gestiones-activas').textContent = pendingCount + inProcessCount;
    document.getElementById('kpi-gestiones-resueltas').textContent = resolvedCount;

    // 2. Circuitos
    const circuitoBody = document.getElementById('circuito-stats-body');
    if (circuitoBody) {
        if (!circuitos || circuitos.length === 0) {
            circuitoBody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 20px; color: var(--text-muted);">No hay circuitos registrados.</td></tr>`;
        } else {
            circuitoBody.innerHTML = '';
            circuitos.forEach(c => {
                const total = parseInt(c.total || 0);
                const asistidos = parseInt(c.asistidos || 0);
                const pct = total > 0 ? ((asistidos / total) * 100).toFixed(1) : '0.0';

                circuitoBody.innerHTML += `
                    <tr style="border-bottom: 1px solid var(--border-color);">
                        <td style="padding: 10px 12px; font-weight: 500; font-size: 13px;">${c.circuito}</td>
                        <td style="padding: 10px 12px; text-align: center; font-size: 13px;">${total}</td>
                        <td style="padding: 10px 12px; text-align: center; font-size: 13px; color: var(--primary-light); font-weight: 600;">${asistidos}</td>
                        <td style="padding: 10px 12px; text-align: center;">
                            <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
                                <span style="font-weight: 600; font-size: 12px; min-width: 38px; text-align: right;">${pct}%</span>
                                <div class="progress-bar-premium" style="width: 50px;">
                                    <div class="progress-bar-fill" style="width: ${pct}%; background: var(--primary);"></div>
                                </div>
                            </div>
                        </td>
                    </tr>
                `;
            });
        }
    }

    // 3. Tipos de Gestiones
    const tiposContainer = document.getElementById('tipos-gestiones-container');
    if (tiposContainer) {
        if (!tiposGestiones || tiposGestiones.length === 0) {
            tiposContainer.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-muted);">No hay solicitudes registradas aún.</div>`;
        } else {
            tiposContainer.innerHTML = '';
            const maxQty = Math.max(...tiposGestiones.map(t => parseInt(t.cantidad || 0)), 1);

            tiposGestiones.forEach(t => {
                const qty = parseInt(t.cantidad || 0);
                const ratio = ((qty / maxQty) * 100).toFixed(0);
                tiposContainer.innerHTML += `
                    <div style="padding: 8px 0;">
                        <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
                            <span style="font-weight: 500;">${t.tipo}</span>
                            <span style="color: var(--accent-light); font-weight: 600;">${qty}</span>
                        </div>
                        <div class="progress-bar-premium">
                            <div class="progress-bar-fill" style="width: ${ratio}%; background: var(--accent);"></div>
                        </div>
                    </div>
                `;
            });
        }
    }

    // 4. Demographics - Gender
    const genderSplitBar = document.getElementById('gender-split-bar');
    const genderLegend = document.getElementById('gender-legend');

    if (genderSplitBar && demographics.sexo) {
        let totalGender = 0;
        let countM = 0;
        let countF = 0;
        let countX = 0;

        demographics.sexo.forEach(s => {
            const qty = parseInt(s.cantidad || 0);
            totalGender += qty;
            if (s.sexo === 'M') countM = qty;
            else if (s.sexo === 'F') countF = qty;
            else if (s.sexo === 'X') countX = qty;
        });

        if (totalGender === 0) {
            genderSplitBar.innerHTML = `<div style="width: 100%; text-align: center; color: var(--text-muted); font-size: 11px; line-height: 24px;">Sin datos</div>`;
            genderLegend.textContent = 'M: 0 | F: 0 | X: 0';
        } else {
            const pctM = ((countM / totalGender) * 100).toFixed(0);
            const pctF = ((countF / totalGender) * 100).toFixed(0);
            const pctX = ((countX / totalGender) * 100).toFixed(0);

            genderLegend.textContent = `M: ${pctM}% | F: ${pctF}% | X: ${pctX}%`;

            genderSplitBar.innerHTML = '';
            if (countM > 0) {
                genderSplitBar.innerHTML += `<div class="gender-segment gender-m" style="width: ${pctM}%" title="Masculino: ${countM}">M</div>`;
            }
            if (countF > 0) {
                genderSplitBar.innerHTML += `<div class="gender-segment gender-f" style="width: ${pctF}%" title="Femenino: ${countF}">F</div>`;
            }
            if (countX > 0) {
                genderSplitBar.innerHTML += `<div class="gender-segment gender-x" style="width: ${pctX}%" title="No Binario / Otro: ${countX}">X</div>`;
            }
        }
    }

    // 5. Demographics - Age
    const ageList = document.getElementById('age-split-list');
    if (ageList && demographics.edad) {
        const ages = demographics.edad;
        const totalAge = Object.values(ages).reduce((acc, val) => acc + parseInt(val || 0), 0);

        const ageRanges = [
            { label: 'Jóvenes (16-17 años)', key: 'grupo_16_17', color: 'var(--primary-soft)', text: 'var(--primary-light)' },
            { label: 'Adultos Jóvenes (18-35 años)', key: 'grupo_18_35', color: 'var(--accent-soft)', text: 'var(--accent-light)' },
            { label: 'Adultos (36-60 años)', key: 'grupo_36_60', color: 'var(--warning-soft)', text: 'var(--warning)' },
            { label: 'Adultos Mayores (61+ años)', key: 'grupo_61_plus', color: 'var(--success-soft)', text: 'var(--success)' },
            { label: 'Sin Edad Registrada', key: 'sin_edad', color: 'rgba(255,255,255,0.05)', text: 'var(--text-muted)' }
        ];

        ageList.innerHTML = '';
        ageRanges.forEach(range => {
            const count = parseInt(ages[range.key] || 0);
            const pct = totalAge > 0 ? ((count / totalAge) * 100).toFixed(1) : '0.0';

            if (count > 0 || range.key === 'grupo_18_35' || range.key === 'grupo_36_60') {
                // Always render standard groups or groups with data
                ageList.innerHTML += `
                    <div class="dashboard-item" style="padding: 8px 12px; font-size: 13px;">
                        <span>${range.label}</span>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span style="font-weight: 600;">${count}</span>
                            <span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; background: ${range.color}; color: ${range.text}; font-weight: 600;">${pct}%</span>
                        </div>
                    </div>
                `;
            }
        });
    }

    // 6. Recent Gestiones
    const recentList = document.getElementById('recent-gestiones-list');
    if (recentList) {
        if (!recentGestiones || recentGestiones.length === 0) {
            recentList.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-muted);">No hay gestiones registradas.</div>`;
        } else {
            recentList.innerHTML = '';
            recentGestiones.forEach(g => {
                const statusName = g.estado_nombre.toLowerCase();
                let statusClass = 'status-pendiente';
                if (statusName.includes('proceso') || statusName.includes('trámite')) {
                    statusClass = 'status-proceso';
                } else if (statusName.includes('resuelto') || statusName.includes('finalizado')) {
                    statusClass = 'status-resuelto';
                }

                const dateFormated = new Date(g.fecha_gestion).toLocaleDateString('es-AR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                });

                recentList.innerHTML += `
                    <div class="dashboard-item" style="align-items: flex-start; flex-direction: column; gap: 6px;">
                        <div style="display: flex; justify-content: space-between; width: 100%; align-items: center;">
                            <span style="font-weight: 600; font-size: 13px; color: var(--text-primary);">
                                ${g.persona_apellido}, ${g.persona_nombre} 
                                <span style="font-size: 11px; color: var(--text-muted); font-weight: 400; margin-left: 4px;">DNI ${g.persona_dni}</span>
                            </span>
                            <span class="badge-status ${statusClass}">${g.estado_nombre}</span>
                        </div>
                        <div style="font-size: 12px; color: var(--text-secondary); width: 100%; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">
                            <strong style="color: var(--accent-light);">${g.tipo_nombre}:</strong> ${g.descripcion}
                        </div>
                        <div style="font-size: 10px; color: var(--text-muted); align-self: flex-end; display: flex; align-items: center; gap: 4px;">
                            <i data-lucide="calendar" style="width: 10px; height: 10px;"></i>
                            ${dateFormated}
                        </div>
                    </div>
                `;
            });
            if (window.lucide) window.lucide.createIcons();
        }
    }
}

async function loadSchoolStats() {
    const body = document.getElementById('school-stats-body');
    if (!body) return;

    try {
        const res = await fetch(`${apiBase}/social/estadisticas-escuelas`);
        const json = await res.json();

        if (json.success && json.data) {
            if (json.data.length === 0) {
                body.innerHTML = `
                    <tr>
                        <td colspan="4" style="text-align: center; padding: 24px; color: var(--text-muted);">
                            No hay información de padrón electoral cargada aún.
                        </td>
                    </tr>
                `;
                return;
            }

            body.innerHTML = '';
            json.data.forEach(item => {
                const total = parseInt(item.total_voto);
                const ayudados = parseInt(item.total_ayudados || 0);
                const ratio = total > 0 ? ((ayudados / total) * 100).toFixed(1) : '0.0';

                body.innerHTML += `
                    <tr style="border-bottom: 1px solid var(--border-color);">
                        <td style="padding: 14px 16px; font-weight: 500; font-size: 13.5px;">${item.escuela}</td>
                        <td style="padding: 14px 16px; text-align: center; font-weight: 600; font-size: 13.5px;">${total}</td>
                        <td style="padding: 14px 16px; text-align: center; color: var(--primary-light); font-weight: 600; font-size: 13.5px;">${ayudados}</td>
                        <td style="padding: 14px 16px; text-align: center;">
                            <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
                                <span style="font-weight: 600; font-size: 13px; min-width: 45px; text-align: right;">${ratio}%</span>
                                <div class="progress-bar-premium" style="width: 80px;">
                                    <div class="progress-bar-fill" style="width: ${ratio}%; background: var(--primary);"></div>
                                </div>
                            </div>
                        </td>
                    </tr>
                `;
            });
            if (window.lucide) window.lucide.createIcons();
        } else {
            body.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--danger);">Error al cargar estadísticas de escuelas.</td></tr>`;
        }
    } catch (error) {
        console.error('Error fetching school stats:', error);
        body.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--danger);">Error de conexión.</td></tr>`;
    }
}
