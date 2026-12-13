/* SMART DASHBOARD VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from "../store.js";
import { toast } from "../components/toast.js";

import { apiBase } from "../config.js";
import { escapeHtml } from "../utils/escape.js";

export async function render(container) {
  const { user } = store.getState();

  if (!user) {
    container.innerHTML = `<div class="initial-loader"><div class="loader-spinner"></div><p>Cargando sesión...</p></div>`;
    return;
  }

  container.innerHTML = `
            <!-- Main Content Panel -->
            <main class="main-content">
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 1px solid var(--border-color); padding-bottom: 18px; flex-wrap: wrap; gap: 12px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Dashboard Inteligente</h1>
                        <p style="color: var(--text-secondary); margin: 0;">Estadísticas territoriales, demográficas y de asistencia social</p>
                    </div>
                    <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                        <span id="dashboard-mode-badge" style="background: rgba(16, 185, 129, 0.12); color: #34d399; padding: 6px 12px; border-radius: var(--radius-sm); font-size: 12px; font-weight: 600; border: 1px solid rgba(16, 185, 129, 0.3); display: inline-flex; align-items: center; gap: 6px;">
                            <i data-lucide="radio" style="width: 14px; height: 14px;"></i>
                            <span>Tiempo Real (Padrón vigente)</span>
                        </span>
                        <span style="background: var(--primary-soft); color: var(--primary); padding: 6px 12px; border-radius: var(--radius-sm); font-size: 12px; font-weight: 600; font-family: 'Outfit'; border: 1px solid var(--primary-soft); text-transform: uppercase;">
                            ${escapeHtml(user.rol)}
                        </span>
                    </div>
                </header>

                <!-- Filtros Temporales y Padrón de Referencia (DASH-04) -->
                <section class="glass-card" style="padding: 14px 18px; margin-bottom: 22px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
                        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                            <span style="font-size: 12px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em; margin-right: 4px;">Período:</span>
                            <button type="button" class="dash-preset-btn active" data-preset="all">Todo el histórico</button>
                            <button type="button" class="dash-preset-btn" data-preset="30d">Últimos 30 días</button>
                            <button type="button" class="dash-preset-btn" data-preset="year">Este año</button>
                            <button type="button" class="dash-preset-btn" data-preset="prev_padron" id="dash-preset-prev-padron" style="display: none;">Desde padrón anterior</button>
                            <button type="button" class="dash-preset-btn" data-preset="custom">Personalizado</button>
                        </div>
                        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                            <label for="dash-padron-select" style="font-size: 12px; font-weight: 600; color: var(--text-muted); white-space: nowrap;">Padrón / Elección:</label>
                            <select id="dash-padron-select" class="form-control" style="min-width: 230px; max-width: 320px; padding: 6px 10px; font-size: 13px; height: 34px;">
                                <option value="">Automático (según fecha de corte)</option>
                            </select>
                        </div>
                    </div>
                    <div id="dash-custom-dates" style="display: none; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border-color); align-items: center; gap: 10px; flex-wrap: wrap;">
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <label for="dash-fecha-desde" style="font-size: 12px; color: var(--text-secondary);">Desde:</label>
                            <input type="date" id="dash-fecha-desde" class="form-control" style="padding: 5px 8px; font-size: 13px; height: 32px;">
                        </div>
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <label for="dash-fecha-hasta" style="font-size: 12px; color: var(--text-secondary);">Hasta:</label>
                            <input type="date" id="dash-fecha-hasta" class="form-control" style="padding: 5px 8px; font-size: 13px; height: 32px;">
                        </div>
                        <button type="button" id="dash-apply-dates" class="btn btn-primary" style="padding: 6px 14px; font-size: 12.5px; height: 32px;">Aplicar</button>
                        <span id="dash-filter-summary" style="font-size: 12px; color: var(--text-muted); margin-left: auto;"></span>
                    </div>
                </section>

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

                <!-- 1b. KPIs de Campaña y Cruce contra Padrón (DASH-03) -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 24px;">
                    <div class="glass-card" style="padding: 14px 16px; display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-size: 11.5px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em;">Alcanzados Vigentes</div>
                            <div id="kpi-alcanzados-vigentes" style="font-size: 22px; font-weight: 700; color: #34d399; margin-top: 2px;">-</div>
                        </div>
                        <i data-lucide="user-check" style="width: 20px; height: 20px; color: #34d399; opacity: 0.85;"></i>
                    </div>
                    <div class="glass-card" style="padding: 14px 16px; display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-size: 11.5px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em;">Asistidos en Baja</div>
                            <div id="kpi-asistidos-baja" style="font-size: 22px; font-weight: 700; color: #f87171; margin-top: 2px;">-</div>
                            <div id="kpi-total-bajas-sub" style="font-size: 11px; color: var(--text-muted);"></div>
                        </div>
                        <i data-lucide="user-minus" style="width: 20px; height: 20px; color: #f87171; opacity: 0.85;"></i>
                    </div>
                    <div class="glass-card" style="padding: 14px 16px; display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-size: 11.5px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em;">Sin Cobertura</div>
                            <div id="kpi-sin-cobertura" style="font-size: 22px; font-weight: 700; color: var(--text-primary); margin-top: 2px;">-</div>
                        </div>
                        <i data-lucide="user-x" style="width: 20px; height: 20px; color: var(--warning); opacity: 0.85;"></i>
                    </div>
                    <div class="glass-card" style="padding: 14px 16px; display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-size: 11.5px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em;">Movilidad Padrón</div>
                            <div id="kpi-movilidad-padron" style="font-size: 22px; font-weight: 700; color: var(--primary-light); margin-top: 2px;">-</div>
                        </div>
                        <i data-lucide="arrow-left-right" style="width: 20px; height: 20px; color: var(--primary-light); opacity: 0.85;"></i>
                    </div>
                </div>

                <!-- 2. Compact Cobertura por Circuito Electoral -->
                <div class="glass-card" style="padding: 18px 20px; margin-bottom: 24px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
                        <h3 style="margin: 0; font-size: 16px; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="map" style="color: var(--primary); width: 18px; height: 18px;"></i>
                            Cobertura por Circuito Electoral
                        </h3>
                        <span id="circuito-count-badge" style="font-size: 12px; color: var(--text-muted);"></span>
                    </div>
                    <div id="circuito-stats-container" class="circuit-cards-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;">
                        <div class="circuit-mini-card"><span class="skeleton" style="width: 100%; height: 76px; display: block;"></span></div>
                        <div class="circuit-mini-card"><span class="skeleton" style="width: 100%; height: 76px; display: block;"></span></div>
                    </div>
                </div>

                <!-- 3. Central Section (Tipos & Demografía) -->
                <div class="dashboard-grid" style="align-items: start;">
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
                </div>

                <!-- 4. Últimas Gestiones -->
                <div class="glass-card" style="display: flex; flex-direction: column; margin-bottom: 24px;">
                    <h3 style="margin-bottom: 16px; font-size: 18px; display: flex; align-items: center; gap: 8px; margin-top: 0;">
                        <i data-lucide="history" style="color: var(--success); width: 20px; height: 20px;"></i>
                        Últimas Solicitudes Registradas
                    </h3>
                    <div id="recent-gestiones-list" class="dashboard-list" style="flex-grow: 1; overflow-y: auto; max-height: 320px; padding-right: 4px;">
                        <div class="dashboard-item" style="height: 52px; padding: 12px;"><span class="skeleton" style="width: 100%; height: 100%; display: block;"></span></div>
                        <div class="dashboard-item" style="height: 52px; padding: 12px;"><span class="skeleton" style="width: 100%; height: 100%; display: block;"></span></div>
                    </div>
                </div>

                <!-- 5. Schools statistics (expandable by mesa) -->
                <div class="glass-card" style="margin-top: 16px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; flex-wrap: wrap;">
                        <h3 style="font-family: 'Outfit'; margin: 0; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="building-2" style="color: var(--primary); width: 22px; height: 22px;"></i>
                            Estadísticas por Escuela de Votación
                        </h3>
                        <span style="font-size: 12px; color: var(--text-muted);">Hacé clic en una escuela para ver el detalle por mesa</span>
                    </div>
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
            </main>
    `;

  // Process Lucide Icons
  if (window.lucide) {
    window.lucide.createIcons({ node: container });
  }

  initDashboardFilters(container);

  // Load dynamic data in parallel
  loadAllStats();
}

const dashboardState = {
  preset: "all",
  fecha_desde: "",
  fecha_hasta: "",
  padron_id: "",
  padrones: [],
  padronesPopulated: false,
  abortController: null,
};

function formatDateIsoLocal(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildDashboardQueryString() {
  const params = new URLSearchParams();
  if (dashboardState.fecha_desde)
    params.set("fecha_desde", dashboardState.fecha_desde);
  if (dashboardState.fecha_hasta)
    params.set("fecha_hasta", dashboardState.fecha_hasta);
  if (dashboardState.padron_id)
    params.set("padron_id", dashboardState.padron_id);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function initDashboardFilters(container) {
  dashboardState.preset = "all";
  dashboardState.fecha_desde = "";
  dashboardState.fecha_hasta = "";
  dashboardState.padron_id = "";
  dashboardState.padronesPopulated = false;

  const customDatesBar = container.querySelector("#dash-custom-dates");
  const desdeInput = container.querySelector("#dash-fecha-desde");
  const hastaInput = container.querySelector("#dash-fecha-hasta");
  const applyBtn = container.querySelector("#dash-apply-dates");
  const padronSelect = container.querySelector("#dash-padron-select");
  const presetButtons = container.querySelectorAll(".dash-preset-btn");

  const setActivePresetBtn = (preset) => {
    presetButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === preset);
    });
  };

  presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.preset || "all";
      dashboardState.preset = preset;
      setActivePresetBtn(preset);

      const today = new Date();
      const todayStr = formatDateIsoLocal(today);

      if (preset === "custom") {
        if (customDatesBar) customDatesBar.style.display = "flex";
        if (desdeInput && !desdeInput.value)
          desdeInput.value = dashboardState.fecha_desde || "";
        if (hastaInput && !hastaInput.value)
          hastaInput.value = dashboardState.fecha_hasta || todayStr;
        return;
      }

      if (customDatesBar) customDatesBar.style.display = "none";

      if (preset === "all") {
        dashboardState.fecha_desde = "";
        dashboardState.fecha_hasta = "";
      } else if (preset === "30d") {
        const start = new Date(today);
        start.setDate(start.getDate() - 30);
        dashboardState.fecha_desde = formatDateIsoLocal(start);
        dashboardState.fecha_hasta = todayStr;
      } else if (preset === "year") {
        dashboardState.fecha_desde = `${today.getFullYear()}-01-01`;
        dashboardState.fecha_hasta = todayStr;
      } else if (preset === "prev_padron") {
        const prevPadron = findPreviousPadron(dashboardState.padrones);
        const prevDate = prevPadron ? extractPadronDate(prevPadron) : "";
        dashboardState.fecha_desde = prevDate;
        dashboardState.fecha_hasta = todayStr;
      }

      loadAllStats();
    });
  });

  if (applyBtn) {
    applyBtn.addEventListener("click", () => {
      const desde = desdeInput ? desdeInput.value.trim() : "";
      const hasta = hastaInput ? hastaInput.value.trim() : "";
      if (desde && hasta && desde > hasta) {
        toast.warning(
          "Rango inválido",
          'La fecha "Desde" no puede ser posterior a "Hasta".',
        );
        return;
      }
      dashboardState.fecha_desde = desde;
      dashboardState.fecha_hasta = hasta;
      loadAllStats();
    });
  }

  if (padronSelect) {
    padronSelect.addEventListener("change", () => {
      dashboardState.padron_id = padronSelect.value;
      loadAllStats();
    });
  }
}

function extractPadronDate(padron) {
  if (!padron) return "";
  if (padron.fecha_eleccion) return String(padron.fecha_eleccion).slice(0, 10);
  if (padron.finished_at) return String(padron.finished_at).slice(0, 10);
  if (padron.created_at) return String(padron.created_at).slice(0, 10);
  return "";
}

function findPreviousPadron(padrones) {
  if (!Array.isArray(padrones) || padrones.length < 2) return null;
  const nonVigente = padrones.find((p) => Number(p.es_vigente) !== 1);
  return nonVigente || padrones[1] || null;
}

async function loadAllStats() {
  if (dashboardState.abortController) {
    dashboardState.abortController.abort();
  }
  const controller = new AbortController();
  dashboardState.abortController = controller;
  const { signal } = controller;

  const queryString = buildDashboardQueryString();

  // 1. Fetch school stats
  loadSchoolStats(queryString, signal);

  // 2. Fetch main dashboard kpis and stats
  try {
    const res = await fetch(`${apiBase}/social/dashboard-kpis${queryString}`, {
      signal,
    });
    const json = await res.json();

    if (json.success && json.data) {
      populateDashboard(json.data);
    } else {
      toast.error(
        "Error del Panel",
        json.error || "No se pudieron recuperar las estadísticas principales.",
      );
    }
  } catch (error) {
    if (error && error.name === "AbortError") return;
    console.error("Error fetching dashboard statistics:", error);
    toast.error(
      "Error de Conexión",
      "No se pudo conectar con la API del panel.",
    );
  }
}

function populateDashboard(data) {
  const kpis = data.kpis;
  const meta = data.meta || {};
  const demographics = data.demographics;
  const circuitos = data.circuitos;
  const tiposGestiones = data.tipos_gestiones;
  const recentGestiones = data.recent_gestiones;

  // 0. Actualizar selector de padrones y preset "Desde padrón anterior" la primera vez
  if (Array.isArray(data.padrones_disponibles)) {
    dashboardState.padrones = data.padrones_disponibles;
    const prevBtn = document.getElementById("dash-preset-prev-padron");
    if (prevBtn) {
      const prevPadron = findPreviousPadron(data.padrones_disponibles);
      prevBtn.style.display =
        prevPadron && extractPadronDate(prevPadron) ? "inline-flex" : "none";
    }
    const padronSelect = document.getElementById("dash-padron-select");
    if (padronSelect && !dashboardState.padronesPopulated) {
      dashboardState.padronesPopulated = true;
      const currentVal = dashboardState.padron_id;
      padronSelect.innerHTML = `<option value="">Automático (según fecha de corte)</option>`;
      data.padrones_disponibles.forEach((p) => {
        const labelBase =
          p.nombre_eleccion || p.nombre_archivo || `Padrón #${p.id}`;
        const fechaLbl = extractPadronDate(p);
        const locLbl = p.localidad ? ` · ${p.localidad}` : "";
        const vigLbl = Number(p.es_vigente) === 1 ? " [Vigente]" : "";
        const opt = document.createElement("option");
        opt.value = String(p.id);
        opt.textContent = `${labelBase}${fechaLbl ? ` (${fechaLbl})` : ""}${locLbl}${vigLbl}`;
        padronSelect.appendChild(opt);
      });
      padronSelect.value = currentVal;
    }
  }

  // 0b. Badge Tiempo Real vs Corte Histórico
  const modeBadge = document.getElementById("dashboard-mode-badge");
  if (modeBadge) {
    const isHistorico = meta.modo === "corte_historico";
    const padronLabel =
      meta.padron_referencia && meta.padron_referencia.nombre_eleccion
        ? meta.padron_referencia.nombre_eleccion
        : "";
    if (isHistorico) {
      const fechaCorte =
        meta.fecha_hasta ||
        (meta.corte_electoral ? String(meta.corte_electoral).slice(0, 10) : "");
      modeBadge.style.background = "rgba(245, 158, 11, 0.14)";
      modeBadge.style.color = "#fbbf24";
      modeBadge.style.borderColor = "rgba(245, 158, 11, 0.35)";
      modeBadge.innerHTML = `<i data-lucide="history" style="width: 14px; height: 14px;"></i><span>Corte Histórico${fechaCorte ? ` (${escapeHtml(fechaCorte)})` : ""}${padronLabel ? ` · ${escapeHtml(padronLabel)}` : ""}</span>`;
    } else {
      modeBadge.style.background = "rgba(16, 185, 129, 0.12)";
      modeBadge.style.color = "#34d399";
      modeBadge.style.borderColor = "rgba(16, 185, 129, 0.3)";
      modeBadge.innerHTML = `<i data-lucide="radio" style="width: 14px; height: 14px;"></i><span>Tiempo Real (Padrón vigente${padronLabel ? `: ${escapeHtml(padronLabel)}` : ""})</span>`;
    }
    if (window.lucide) window.lucide.createIcons({ node: modeBadge });
  }

  // 1. KPIs
  const elTotalPersonas = document.getElementById("kpi-total-personas");
  if (elTotalPersonas)
    elTotalPersonas.textContent = Number(
      kpis.total_personas || 0,
    ).toLocaleString("es-AR");
  const elCobertura = document.getElementById("kpi-cobertura");
  if (elCobertura) elCobertura.textContent = `${kpis.cobertura_porcentaje}%`;

  const elAlcanzados = document.getElementById("kpi-alcanzados-vigentes");
  if (elAlcanzados)
    elAlcanzados.textContent = Number(
      kpis.votantes_alcanzados_vigentes ?? kpis.total_asistidos ?? 0,
    ).toLocaleString("es-AR");
  const elBaja = document.getElementById("kpi-asistidos-baja");
  if (elBaja)
    elBaja.textContent = Number(kpis.asistidos_baja_padron ?? 0).toLocaleString(
      "es-AR",
    );
  const elBajaSub = document.getElementById("kpi-total-bajas-sub");
  if (elBajaSub)
    elBajaSub.textContent = `Total bajas padrón: ${Number(kpis.total_bajas_padron ?? 0).toLocaleString("es-AR")}`;
  const elSinCob = document.getElementById("kpi-sin-cobertura");
  if (elSinCob)
    elSinCob.textContent = Number(
      kpis.votantes_sin_cobertura ?? 0,
    ).toLocaleString("es-AR");
  const elMov = document.getElementById("kpi-movilidad-padron");
  if (elMov)
    elMov.textContent = Number(kpis.movilidad_padron ?? 0).toLocaleString(
      "es-AR",
    );

  // Active gestiones: Pendiente (1) + En Proceso (2)
  // Resolved: Resuelto (3)
  let pendingCount = 0;
  let inProcessCount = 0;
  let resolvedCount = 0;

  if (kpis.estados) {
    kpis.estados.forEach((e) => {
      const name = e.estado.toLowerCase();
      const qty = parseInt(e.cantidad || 0);
      if (name.includes("pendiente")) {
        pendingCount += qty;
      } else if (name.includes("proceso") || name.includes("trámite")) {
        inProcessCount += qty;
      } else if (name.includes("resuelto") || name.includes("finalizado")) {
        resolvedCount += qty;
      } else {
        // fallback if not mapped
        pendingCount += qty;
      }
    });
  }

  const elActivas = document.getElementById("kpi-gestiones-activas");
  if (elActivas) elActivas.textContent = pendingCount + inProcessCount;
  const elResueltas = document.getElementById("kpi-gestiones-resueltas");
  if (elResueltas) elResueltas.textContent = resolvedCount;

  // 2. Circuitos (compact horizontal cards)
  const circuitoContainer = document.getElementById("circuito-stats-container");
  const circuitoCountBadge = document.getElementById("circuito-count-badge");
  if (circuitoContainer) {
    if (!circuitos || circuitos.length === 0) {
      if (circuitoCountBadge) circuitoCountBadge.textContent = "";
      circuitoContainer.innerHTML = `<div style="text-align: center; padding: 12px; color: var(--text-muted); font-size: 13px; grid-column: 1 / -1;">No hay circuitos registrados.</div>`;
    } else {
      if (circuitoCountBadge) {
        circuitoCountBadge.textContent = `${circuitos.length} ${circuitos.length === 1 ? "circuito" : "circuitos"}`;
      }
      circuitoContainer.innerHTML = circuitos
        .map((c) => {
          const total = parseInt(c.total || 0, 10);
          const asistidos = parseInt(c.asistidos || 0, 10);
          const rawPct = total > 0 ? (asistidos / total) * 100 : 0;
          const pctLabel =
            asistidos > 0 && rawPct < 0.1 ? "<0.1%" : `${rawPct.toFixed(1)}%`;
          const barWidth = Math.min(
            100,
            Math.max(asistidos > 0 ? 2 : 0, rawPct),
          ).toFixed(1);

          return `
                    <div class="circuit-mini-card">
                        <div class="circuit-mini-header">
                            <span class="circuit-code-pill">Circuito ${escapeHtml(c.circuito)}</span>
                            <span class="circuit-pct-value">${pctLabel}</span>
                        </div>
                        <div class="circuit-mini-metrics">
                            <div class="circuit-metric-box">
                                <span class="circuit-metric-label">Empadronados</span>
                                <span class="circuit-metric-value">${total.toLocaleString("es-AR")}</span>
                            </div>
                            <div class="circuit-metric-box">
                                <span class="circuit-metric-label">Asistidos</span>
                                <span class="circuit-metric-value accent">${asistidos.toLocaleString("es-AR")}</span>
                            </div>
                        </div>
                        <div class="progress-bar-premium" style="height: 6px;">
                            <div class="progress-bar-fill" style="width: ${barWidth}%; background: var(--primary);"></div>
                        </div>
                    </div>
                `;
        })
        .join("");
    }
  }

  // 3. Tipos de Gestiones
  const tiposContainer = document.getElementById("tipos-gestiones-container");
  if (tiposContainer) {
    if (!tiposGestiones || tiposGestiones.length === 0) {
      tiposContainer.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-muted);">No hay solicitudes registradas aún.</div>`;
    } else {
      tiposContainer.innerHTML = "";
      const maxQty = Math.max(
        ...tiposGestiones.map((t) => parseInt(t.cantidad || 0)),
        1,
      );

      tiposGestiones.forEach((t) => {
        const qty = parseInt(t.cantidad || 0);
        const ratio = ((qty / maxQty) * 100).toFixed(0);
        tiposContainer.innerHTML += `
                    <div style="padding: 8px 0;">
                        <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
                            <span style="font-weight: 500;">${escapeHtml(t.tipo)}</span>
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
  const genderSplitBar = document.getElementById("gender-split-bar");
  const genderLegend = document.getElementById("gender-legend");

  if (genderSplitBar && demographics.sexo) {
    let totalGender = 0;
    let countM = 0;
    let countF = 0;
    let countX = 0;

    demographics.sexo.forEach((s) => {
      const qty = parseInt(s.cantidad || 0);
      totalGender += qty;
      if (s.sexo === "M") countM = qty;
      else if (s.sexo === "F") countF = qty;
      else if (s.sexo === "X") countX = qty;
    });

    if (totalGender === 0) {
      genderSplitBar.innerHTML = `<div style="width: 100%; text-align: center; color: var(--text-muted); font-size: 11px; line-height: 24px;">Sin datos</div>`;
      genderLegend.textContent = "M: 0 | F: 0 | X: 0";
    } else {
      const pctM = ((countM / totalGender) * 100).toFixed(0);
      const pctF = ((countF / totalGender) * 100).toFixed(0);
      const pctX = ((countX / totalGender) * 100).toFixed(0);

      genderLegend.textContent = `M: ${pctM}% | F: ${pctF}% | X: ${pctX}%`;

      genderSplitBar.innerHTML = "";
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
  const ageList = document.getElementById("age-split-list");
  if (ageList && demographics.edad) {
    const ages = demographics.edad;
    const totalAge = Object.values(ages).reduce(
      (acc, val) => acc + parseInt(val || 0),
      0,
    );

    const ageRanges = [
      {
        label: "Jóvenes (16-17 años)",
        key: "grupo_16_17",
        color: "var(--primary-soft)",
        text: "var(--primary-light)",
      },
      {
        label: "Adultos Jóvenes (18-35 años)",
        key: "grupo_18_35",
        color: "var(--accent-soft)",
        text: "var(--accent-light)",
      },
      {
        label: "Adultos (36-60 años)",
        key: "grupo_36_60",
        color: "var(--warning-soft)",
        text: "var(--warning)",
      },
      {
        label: "Adultos Mayores (61+ años)",
        key: "grupo_61_plus",
        color: "var(--success-soft)",
        text: "var(--success)",
      },
      {
        label: "Sin Edad Registrada",
        key: "sin_edad",
        color: "rgba(255,255,255,0.05)",
        text: "var(--text-muted)",
      },
    ];

    ageList.innerHTML = "";
    ageRanges.forEach((range) => {
      const count = parseInt(ages[range.key] || 0);
      const pct = totalAge > 0 ? ((count / totalAge) * 100).toFixed(1) : "0.0";

      if (
        count > 0 ||
        range.key === "grupo_18_35" ||
        range.key === "grupo_36_60"
      ) {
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
  const recentList = document.getElementById("recent-gestiones-list");
  if (recentList) {
    if (!recentGestiones || recentGestiones.length === 0) {
      recentList.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-muted);">No hay gestiones registradas.</div>`;
    } else {
      recentList.innerHTML = "";
      recentGestiones.forEach((g) => {
        const statusName = g.estado_nombre.toLowerCase();
        let statusClass = "status-pendiente";
        if (statusName.includes("proceso") || statusName.includes("trámite")) {
          statusClass = "status-proceso";
        } else if (
          statusName.includes("resuelto") ||
          statusName.includes("finalizado")
        ) {
          statusClass = "status-resuelto";
        }

        const dateFormated = new Date(g.fecha_gestion).toLocaleDateString(
          "es-AR",
          {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          },
        );

        recentList.innerHTML += `
                    <div class="dashboard-item" style="align-items: flex-start; flex-direction: column; gap: 6px;">
                        <div style="display: flex; justify-content: space-between; width: 100%; align-items: center;">
                            <span style="font-weight: 600; font-size: 13px; color: var(--text-primary);">
                                ${escapeHtml(g.persona_apellido)}, ${escapeHtml(g.persona_nombre)}
                                <span style="font-size: 11px; color: var(--text-muted); font-weight: 400; margin-left: 4px;">DNI ${escapeHtml(g.persona_dni)}</span>
                            </span>
                            <span class="badge-status ${statusClass}">${escapeHtml(g.estado_nombre)}</span>
                        </div>
                        <div style="font-size: 12px; color: var(--text-secondary); width: 100%; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">
                            <strong style="color: var(--accent-light);">${escapeHtml(g.tipo_nombre)}:</strong> ${escapeHtml(g.descripcion)}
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

async function loadSchoolStats(queryString = "", signal = undefined) {
  const body = document.getElementById("school-stats-body");
  if (!body) return;

  const mesasCache = new Map();

  try {
    const res = await fetch(
      `${apiBase}/social/estadisticas-escuelas${queryString}`,
      { signal },
    );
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

      body.innerHTML = "";
      json.data.forEach((item, idx) => {
        const total = parseInt(item.total_voto, 10) || 0;
        const ayudados = parseInt(item.total_ayudados, 10) || 0;
        const totalMesas = parseInt(item.total_mesas, 10) || 0;
        const ratio = total > 0 ? ((ayudados / total) * 100).toFixed(1) : "0.0";
        const schoolName = String(item.escuela || "");
        const mesasLabel =
          totalMesas > 0
            ? `<span class="school-mesas-badge">${totalMesas} ${totalMesas === 1 ? "mesa" : "mesas"}</span>`
            : "";

        const mainTr = document.createElement("tr");
        mainTr.className = "school-row-clickable";
        mainTr.tabIndex = 0;
        mainTr.setAttribute("role", "button");
        mainTr.setAttribute("aria-expanded", "false");
        mainTr.dataset.schoolIdx = String(idx);
        mainTr.innerHTML = `
                    <td style="padding: 14px 16px; font-weight: 500; font-size: 13.5px;">
                        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                            <i data-lucide="chevron-right" class="school-chevron" style="width: 16px; height: 16px; flex-shrink: 0; color: var(--text-muted);"></i>
                            <span>${escapeHtml(schoolName)}</span>
                            ${mesasLabel}
                        </div>
                    </td>
                    <td style="padding: 14px 16px; text-align: center; font-weight: 600; font-size: 13.5px;">${total.toLocaleString("es-AR")}</td>
                    <td style="padding: 14px 16px; text-align: center; color: var(--primary-light); font-weight: 600; font-size: 13.5px;">${ayudados.toLocaleString("es-AR")}</td>
                    <td style="padding: 14px 16px; text-align: center;">
                        <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
                            <span style="font-weight: 600; font-size: 13px; min-width: 45px; text-align: right;">${ratio}%</span>
                            <div class="progress-bar-premium" style="width: 80px;">
                                <div class="progress-bar-fill" style="width: ${ratio}%; background: var(--primary);"></div>
                            </div>
                        </div>
                    </td>
                `;

        const detailTr = document.createElement("tr");
        detailTr.className = "school-mesas-row";
        detailTr.style.display = "none";
        detailTr.innerHTML = `<td colspan="4" style="padding: 0 16px 14px 16px;"><div class="school-mesas-panel"></div></td>`;

        const toggleMesas = async () => {
          const isOpen = detailTr.style.display !== "none";
          const chevron = mainTr.querySelector(".school-chevron");
          if (isOpen) {
            detailTr.style.display = "none";
            mainTr.setAttribute("aria-expanded", "false");
            if (chevron) chevron.classList.remove("expanded");
            return;
          }

          detailTr.style.display = "table-row";
          mainTr.setAttribute("aria-expanded", "true");
          if (chevron) chevron.classList.add("expanded");

          const panel = detailTr.querySelector(".school-mesas-panel");
          if (!panel) return;

          if (mesasCache.has(schoolName)) {
            renderSchoolMesasPanel(panel, mesasCache.get(schoolName));
            return;
          }

          panel.innerHTML = `<div style="padding: 12px; font-size: 12.5px; color: var(--text-muted);">Cargando mesas...</div>`;
          try {
            const sep = queryString ? "&" : "?";
            const mRes = await fetch(
              `${apiBase}/social/estadisticas-escuelas/mesas${queryString}${sep}escuela=${encodeURIComponent(schoolName)}`,
              { signal },
            );
            const mJson = await mRes.json();
            if (mRes.ok && mJson.success && Array.isArray(mJson.data)) {
              mesasCache.set(schoolName, mJson.data);
              renderSchoolMesasPanel(panel, mJson.data);
            } else {
              panel.innerHTML = `<div style="padding: 12px; font-size: 12.5px; color: var(--danger);">${escapeHtml(mJson.error || "No se pudieron cargar las mesas.")}</div>`;
            }
          } catch (err) {
            if (err && err.name === "AbortError") return;
            console.error("Error fetching mesas for school:", err);
            panel.innerHTML = `<div style="padding: 12px; font-size: 12.5px; color: var(--danger);">Error de conexión al cargar mesas.</div>`;
          }
        };

        mainTr.addEventListener("click", toggleMesas);
        mainTr.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleMesas();
          }
        });

        body.appendChild(mainTr);
        body.appendChild(detailTr);
      });

      if (window.lucide) window.lucide.createIcons({ node: body });
    } else {
      body.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--danger);">Error al cargar estadísticas de escuelas.</td></tr>`;
    }
  } catch (error) {
    if (error && error.name === "AbortError") return;
    console.error("Error fetching school stats:", error);
    body.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--danger);">Error de conexión.</td></tr>`;
  }
}

function renderSchoolMesasPanel(panel, mesas) {
  if (!mesas || mesas.length === 0) {
    panel.innerHTML = `<div style="padding: 12px; font-size: 12.5px; color: var(--text-muted);">No hay mesas registradas para esta escuela.</div>`;
    return;
  }

  const rowsHtml = mesas
    .map((m) => {
      const total = parseInt(m.total_voto, 10) || 0;
      const ayudados = parseInt(m.total_ayudados, 10) || 0;
      const pct = total > 0 ? ((ayudados / total) * 100).toFixed(1) : "0.0";
      const mesaLabel = m.mesa === "Sin mesa" ? "Sin mesa" : `Mesa ${m.mesa}`;

      return `
            <tr>
                <td style="padding: 8px 12px; font-weight: 600;">${escapeHtml(mesaLabel)}</td>
                <td style="padding: 8px 12px; text-align: center; color: var(--text-secondary);">${escapeHtml(m.circuito)}</td>
                <td style="padding: 8px 12px; text-align: center; font-weight: 600;">${total.toLocaleString("es-AR")}</td>
                <td style="padding: 8px 12px; text-align: center; color: var(--primary-light); font-weight: 600;">${ayudados.toLocaleString("es-AR")}</td>
                <td style="padding: 8px 12px; text-align: center;">
                    <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <span style="font-weight: 600; font-size: 12px; min-width: 42px; text-align: right;">${pct}%</span>
                        <div class="progress-bar-premium" style="width: 70px;">
                            <div class="progress-bar-fill" style="width: ${pct}%; background: var(--primary);"></div>
                        </div>
                    </div>
                </td>
            </tr>
        `;
    })
    .join("");

  panel.innerHTML = `
        <table class="school-mesas-table">
            <thead>
                <tr>
                    <th style="text-align: left;">Mesa</th>
                    <th style="text-align: center;">Circuito</th>
                    <th style="text-align: center;">Empadronados</th>
                    <th style="text-align: center;">Asistidos</th>
                    <th style="text-align: center;">Cobertura</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
}
