/* CONFIGURACION VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';
import { Pagination } from '../components/pagination.js';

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
                    
                    <a href="/configuracion" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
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
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Configuración del Sistema</h1>
                        <p style="color: var(--text-secondary);">Administración y parametrización de variables globales y de la organización</p>
                    </div>
                </header>

                <!-- Tabs Navigation -->
                <div style="display: flex; gap: 16px; margin-bottom: 24px; border-bottom: 1px solid var(--border-color); padding-bottom: 1px;">
                    <button class="tab-btn active" id="tab-btn-tipos" style="padding: 10px 16px; background: none; border: none; border-bottom: 2px solid var(--primary); color: var(--primary); font-weight: 600; font-family: 'Outfit'; cursor: pointer; font-size: 14px;">
                        <i data-lucide="activity" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i>Tipos de Asistencia
                    </button>
                                        <button class="tab-btn" id="tab-btn-org" style="padding: 10px 16px; background: none; border: none; border-bottom: 2px solid transparent; color: var(--text-secondary); font-weight: 500; font-family: 'Outfit'; cursor: pointer; font-size: 14px;">
                        <i data-lucide="building-2" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i>Organización
                    </button>
                    <button class="tab-btn" id="tab-btn-avanzado" style="padding: 10px 16px; background: none; border: none; border-bottom: 2px solid transparent; color: var(--text-secondary); font-weight: 500; font-family: 'Outfit'; cursor: pointer; font-size: 14px;">
                        <i data-lucide="sliders-horizontal" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i>Avanzado
                    </button>
                
                    <button class="tab-btn" id="tab-btn-usuarios" style="padding: 10px 16px; background: none; border: none; border-bottom: 2px solid transparent; color: var(--text-secondary); font-weight: 500; font-family: 'Outfit'; cursor: pointer; font-size: 14px;">
                        <i data-lucide="users" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i>Usuarios
                    </button>
                    <button class="tab-btn" id="tab-btn-roles" style="padding: 10px 16px; background: none; border: none; border-bottom: 2px solid transparent; color: var(--text-secondary); font-weight: 500; font-family: 'Outfit'; cursor: pointer; font-size: 14px;">
                        <i data-lucide="shield" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i>Roles y Permisos
                    </button>
                </div>

                <!-- Tab Contents -->
                <!-- Tab 1: Tipos de Asistencia -->
                <div class="tab-content" id="tab-content-tipos" style="display: block;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h3 style="font-family: 'Outfit'; font-size: 18px; margin: 0; display:flex; align-items:center; gap:8px;">
                            <i data-lucide="list-checks" style="color:var(--primary); width:20px; height:20px;"></i>
                            Catálogo de Asistencias
                        </h3>
                        <button id="btn-add-tipo" class="btn btn-primary" style="display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="plus" style="width: 16px; height: 16px;"></i>
                            Nuevo Tipo de Asistencia
                        </button>
                    </div>

                    <div class="glass-card" style="padding: 0; overflow: hidden;">
                        <table style="width: 100%; border-collapse: collapse; text-align: left;">
                            <thead>
                                <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                                    <th style="padding: 16px;">Nombre del Tipo de Asistencia</th>
                                    <th style="padding: 16px;">Descripción / Detalle</th>
                                    <th style="padding: 16px; text-align: center; width: 150px;">Ámbito</th>
                                    <th style="padding: 16px; text-align: center; width: 140px;">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="tipos-table-body" style="font-size: 14px;">
                                <tr>
                                    <td colspan="4" style="padding: 32px; text-align: center; color: var(--text-muted);">
                                        <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
                                        Cargando tipos de asistencia...
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <div id="tipos-pagination"></div>
                    </div>
                </div>

                <!-- Tab: Usuarios -->

                <div id="tab-content-usuarios" class="tab-content" style="display: none;">
                    <div style="display: flex; justify-content: flex-end; margin-bottom: 16px;">
                        <button id="btn-registrar-usuario" class="btn btn-primary">
                            <i data-lucide="user-plus"></i>
                            <span>Registrar Usuario</span>
                        </button>
                    </div>
                    <div class="glass-card" style="padding: 0; overflow: hidden;">
                        <table style="width: 100%; border-collapse: collapse; text-align: left;">
                            <thead>
                                <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                                    <th style="padding: 16px;">Usuario / Nombre</th>
                                    <th style="padding: 16px;">Correo Electrónico</th>
                                    <th style="padding: 16px;">Rol</th>
                                    <th style="padding: 16px;">Sede</th>
                                    <th style="padding: 16px; text-align: center;">Estado</th>
                                    <th style="padding: 16px; text-align: center; width: 270px;">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="usuarios-table-body" style="font-size: 14px;">
                                <tr>
                                    <td colspan="6" style="padding: 32px; text-align: center; color: var(--text-muted);">
                                        <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
                                        Cargando usuarios...
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <div id="usuarios-pagination"></div>
                    </div>
                </div>

                
<!-- Tab: Roles -->

                <div id="tab-content-roles" class="tab-content" style="display: none;" style="display: none;">
                    <div style="display: flex; justify-content: flex-end; margin-bottom: 16px;">
                        <button id="btn-crear-rol" class="btn btn-primary">
                            <i data-lucide="shield-plus"></i>
                            <span>Crear Nuevo Rol</span>
                        </button>
                    </div>
                    <div class="glass-card" style="padding: 0; overflow: hidden;">
                        <table style="width: 100%; border-collapse: collapse; text-align: left;">
                            <thead>
                                <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                                    <th style="padding: 16px;">Rol</th>
                                    <th style="padding: 16px;">Descripción</th>
                                    <th style="padding: 16px; text-align: center;">Tipo</th>
                                    <th style="padding: 16px; text-align: center; width: 180px;">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="roles-table-body" style="font-size: 14px;">
                                <tr>
                                    <td colspan="4" style="padding: 32px; text-align: center; color: var(--text-muted);">
                                        <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
                                        Cargando roles...
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <div id="roles-pagination"></div>
                    </div>
                </div>
            
<!-- Tab 2: Organización -->
                <div class="tab-content" id="tab-content-org" style="display: none;">
                    <div class="glass-card" style="max-width: 650px;">
                        <h3 style="margin-top: 0; margin-bottom: 24px; border-bottom: 1px solid var(--border-color); padding-bottom: 12px; display:flex; align-items:center; gap:8px;">
                            <i data-lucide="building" style="color: var(--accent); width:20px; height:20px;"></i>
                            Perfil de la Organización
                        </h3>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
                            <div>
                                <label style="display:block; font-size: 11px; text-transform:uppercase; color: var(--text-muted); font-weight:500; margin-bottom:4px;">Nombre de la Institución</label>
                                <div style="font-size:16px; font-weight:600;">${user.organizacion}</div>
                            </div>
                            <div>
                                <label style="display:block; font-size: 11px; text-transform:uppercase; color: var(--text-muted); font-weight:500; margin-bottom:4px;">Sede de Operaciones</label>
                                <div style="font-size:16px; font-weight:600;">${user.sede || 'Sede Central'}</div>
                            </div>
                            <div>
                                <label style="display:block; font-size: 11px; text-transform:uppercase; color: var(--text-muted); font-weight:500; margin-bottom:4px;">Email de Contacto</label>
                                <div style="font-size:15px; color: var(--text-secondary);">${user.email_organizacion || 'contacto@esperanza.org'}</div>
                            </div>
                            <div>
                                <label style="display:block; font-size: 11px; text-transform:uppercase; color: var(--text-muted); font-weight:500; margin-bottom:4px;">Teléfono de Contacto</label>
                                <div style="font-size:15px; color: var(--text-secondary);">${user.telefono_organizacion || '3814556677'}</div>
                            </div>
                        </div>

                        <div style="margin-top: 32px; padding: 16px; background: rgba(99, 102, 241, 0.06); border: 1px solid var(--primary-soft); border-radius: var(--radius-sm); font-size:13px; color: var(--text-secondary); display:flex; gap:12px; align-items:flex-start;">
                            <i data-lucide="info" style="color: var(--primary); width:18px; height:18px; flex-shrink:0; margin-top:2px;"></i>
                            <div>
                                <strong style="color: var(--text-primary);">Aislamiento de Seguridad Activo:</strong> Tu organización opera bajo una política estricta de aislamiento de datos en la base de datos (Tenant Context). Nadie de otras organizaciones puede ver tus datos, gestiones ni tipos de asistencia personalizados.
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Tab 3: Planes y Suscripción -->
                <div class="tab-content" id="tab-content-avanzado" style="display: none;">
                    <div style="margin-bottom: 28px;">
                        <h3 style="font-family:'Outfit';font-size:20px;font-weight:700;margin-bottom:6px;display:flex;align-items:center;gap:10px;">
                            <i data-lucide="sparkles" style="color:var(--primary);width:22px;height:22px;"></i>
                            Planes y Suscripción
                        </h3>
                        <p style="color:var(--text-secondary);font-size:14px;">Comparativa de funcionalidades según el plan contratado. Para cambiar de plan, contactá al administrador del sistema.</p>
                    </div>

                    <!-- Plan current banner -->
                    <div id="current-plan-banner" style="margin-bottom:28px;"></div>

                    <!-- Pricing cards grid -->
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px;">

                        <!-- Plan 1: Starter -->
                        <div class="plan-card glass-card" data-plan="1" style="padding:28px;border-radius:12px;border:1px solid rgba(255,255,255,0.07);position:relative;transition:transform 0.2s ease,box-shadow 0.2s ease;">
                            <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;color:#94a3b8;text-transform:uppercase;margin-bottom:10px;">Starter</div>
                            <div style="font-family:'Outfit';font-size:32px;font-weight:800;margin-bottom:4px;">$25 <span style="font-size:14px;color:var(--text-secondary);font-weight:500;">USD / mes</span></div>
                            <p style="color:var(--text-muted);font-size:13px;margin-bottom:24px;">Para organizaciones pequeñas que recién arrancan.</p>
                            <ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px;font-size:13px;">
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Hasta 500 ciudadanos en el padrón</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Gestiones / Asistencia ilimitadas</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Hasta 2 usuarios del panel</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Agenda de Actividades</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="x" style="width:14px;height:14px;color:var(--danger);flex-shrink:0;"></i> <span style="color:var(--text-muted);">Territorio / Mapa</span></li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="x" style="width:14px;height:14px;color:var(--danger);flex-shrink:0;"></i> <span style="color:var(--text-muted);">Asistente IA (Gemini)</span></li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="x" style="width:14px;height:14px;color:var(--danger);flex-shrink:0;"></i> <span style="color:var(--text-muted);">Google Maps integrado</span></li>
                            </ul>
                        </div>

                        <!-- Plan 2: Profesional -->
                        <div class="plan-card glass-card" data-plan="2" style="padding:28px;border-radius:12px;border:1px solid rgba(255,255,255,0.07);position:relative;transition:transform 0.2s ease,box-shadow 0.2s ease;">
                            <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;color:#60a5fa;text-transform:uppercase;margin-bottom:10px;">Profesional</div>
                            <div style="font-family:'Outfit';font-size:32px;font-weight:800;margin-bottom:4px;">$60 <span style="font-size:14px;color:var(--text-secondary);font-weight:500;">USD / mes</span></div>
                            <p style="color:var(--text-muted);font-size:13px;margin-bottom:24px;">Para operaciones activas que necesitan análisis y IA.</p>
                            <ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px;font-size:13px;">
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Hasta 3.000 ciudadanos en el padrón</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Gestiones / Asistencia ilimitadas</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Hasta 5 usuarios del panel</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Dashboard completo</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Territorio / Mapa (básico)</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Asistente IA — 30 consultas/día</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="x" style="width:14px;height:14px;color:var(--danger);flex-shrink:0;"></i> <span style="color:var(--text-muted);">Google Maps integrado</span></li>
                            </ul>
                        </div>

                        <!-- Plan 3: Elite -->
                        <div class="plan-card glass-card" data-plan="3" style="padding:28px;border-radius:12px;border:1px solid rgba(255,255,255,0.07);position:relative;transition:transform 0.2s ease,box-shadow 0.2s ease;">
                            <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;color:#fbbf24;text-transform:uppercase;margin-bottom:10px;">Elite / Campaña</div>
                            <div style="font-family:'Outfit';font-size:32px;font-weight:800;margin-bottom:4px;">$130 <span style="font-size:14px;color:var(--text-secondary);font-weight:500;">USD / mes</span></div>
                            <p style="color:var(--text-muted);font-size:13px;margin-bottom:24px;">Para operaciones electorales activas de uso intensivo.</p>
                            <ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px;font-size:13px;">
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Ciudadanos ilimitados</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Gestiones / Asistencia ilimitadas</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Usuarios ilimitados</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Dashboard + exportación</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Territorio interactivo completo</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Asistente IA — 100 consultas/día</li>
                                <li style="display:flex;align-items:center;gap:8px;"><i data-lucide="check" style="width:14px;height:14px;color:var(--success);flex-shrink:0;"></i> Google Maps geolocalización</li>
                            </ul>
                        </div>

                    </div><!-- /grid -->

                    <p style="color:var(--text-muted);font-size:12px;margin-top:20px;text-align:center;">
                        Los precios son orientativos. Para cambiar tu plan contactá al soporte del sistema.
                    </p>
                </div>

            </main>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Attach listeners
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    
    // Initialize paginators
    if (!tiposPagination) {
        tiposPagination = new Pagination({
            containerId: 'tipos-pagination',
            onChange: () => renderTiposTable(allTipos)
        });
    }
    
    // Initialize paginators
    if (!usuariosPagination) {
        usuariosPagination = new Pagination({
            containerId: 'usuarios-pagination',
            onChange: () => renderUsuariosTable(allUsuarios)
        });
    }
    if (!rolesPagination) {
        rolesPagination = new Pagination({
            containerId: 'roles-pagination',
            onChange: () => renderRolesTable(allRoles)
        });
    }

    // Cache roles and sedes lists globally to populate select dropdowns efficiently
    let loadedRoles = [];
    let loadedSedes = [];

    // Attach base events for users
    document.getElementById('btn-registrar-usuario').addEventListener('click', () => handleRegisterUserModal());
    document.getElementById('btn-crear-rol').addEventListener('click', () => handleCreateRoleModal());

    // --- USERS OPERATIONS ---

    async function loadUsers() {
        const tbody = document.getElementById('usuarios-table-body');
        try {
            // Simultaneously fetch users, roles and sedes to ensure dropdown options are always synced
            const [resUsers, resRoles, resSedes] = await Promise.all([
                fetch(`${apiBase}/tenant/usuarios`),
                fetch(`${apiBase}/tenant/roles`),
                fetch(`${apiBase}/tenant/sedes`)
            ]);
            
            const jsonUsers = await resUsers.json();
            const jsonRoles = await resRoles.json();
            const jsonSedes = await resSedes.json();

            if (jsonRoles.success && jsonRoles.data) {
                loadedRoles = jsonRoles.data;
            }

            if (jsonSedes.success && jsonSedes.data) {
                loadedSedes = jsonSedes.data;
            }

            if (jsonUsers.success && jsonUsers.data) {
                allUsuarios = jsonUsers.data;
                if (usuariosPagination) usuariosPagination.reset();
                renderUsuariosTable(allUsuarios);
            } else {
                toast.error('Error', jsonUsers.error || 'No se pudo obtener la lista de usuarios.');
            }
        } catch (err) {
            console.error(err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: var(--danger);">Error de conexión.</td></tr>`;
        }
    }

    function renderUsuariosTable(list) {
        const tbody = document.getElementById('usuarios-table-body');
        if (!tbody) return;

        tbody.innerHTML = '';
        if (list.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="padding: 32px; text-align: center; color: var(--text-muted);">
                        No se encontraron usuarios en la organización.
                    </td>
                </tr>
            `;
            const paginationContainer = document.getElementById('usuarios-pagination');
            if (paginationContainer) paginationContainer.innerHTML = '';
            return;
        }

        // Paginate data
        usuariosPagination.setTotalItems(list.length);
        const paginated = usuariosPagination.getCurrentPageData(list);

        paginated.forEach(u => {
            const isCurrentUser = parseInt(u.id) === parseInt(user.id);
            const statusText = u.estado === 'activo' ? 'Activo' : 'Inactivo';
            const statusColor = u.estado === 'activo' ? 'var(--success)' : 'var(--danger)';
            const statusBg = u.estado === 'activo' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)';

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--border-color)';
            tr.className = 'row-hover';
            tr.innerHTML = `
                <td style="padding: 14px 16px;">
                    <div style="font-weight: 600;">${u.apellido}, ${u.nombre} ${isCurrentUser ? '<span style="color: var(--primary); font-size: 11px;">(Vos)</span>' : ''}</div>
                    <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">@${u.usuario || 'sin-usuario'}</div>
                </td>
                <td style="padding: 14px 16px; color: var(--text-secondary);">${u.email}</td>
                <td style="padding: 14px 16px; font-weight: 500;">
                    <span style="display: flex; align-items: center; gap: 4px;">
                        <i data-lucide="shield-check" style="width: 14px; height: 14px; color: var(--primary);"></i>
                        ${u.rol_nombre}
                    </span>
                </td>
                <td style="padding: 14px 16px; color: var(--text-muted);">${u.sede_nombre || 'Sede Central'}</td>
                <td style="padding: 14px 16px; text-align: center;">
                    <span style="background: ${statusBg}; color: ${statusColor}; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 600; display: inline-block;">
                        ${statusText}
                    </span>
                </td>
                <td style="padding: 14px 16px; text-align: center; display: flex; justify-content: center; gap: 6px;">
                    <button class="btn btn-view btn-edit-user" data-id="${u.id}" style="padding: 6px 10px; font-size: 12px;" title="Editar Datos">
                        <i data-lucide="edit-3" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-user-perms" data-id="${u.id}" data-rol="${u.rol_id}" style="padding: 6px 10px; font-size: 12px; background: rgba(139,92,246,0.1); color: #8b5cf6; border-color: rgba(139,92,246,0.2);" title="Editar Permisos Individuales">
                        <i data-lucide="shield-half" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-reset-password" data-id="${u.id}" style="padding: 6px 10px; font-size: 12px; background: rgba(245,158,11,0.1); color: var(--warning); border-color: rgba(245,158,11,0.2);" title="Restablecer Contraseña">
                        <i data-lucide="key" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-toggle-status" data-id="${u.id}" data-estado="${u.estado}" style="padding: 6px 10px; font-size: 12px; ${isCurrentUser ? 'opacity: 0.4; pointer-events: none;' : ''}" title="${u.estado === 'activo' ? 'Desactivar' : 'Activar'}">
                        <i data-lucide="${u.estado === 'activo' ? 'user-minus' : 'user-check'}" style="width: 14px; height: 14px; margin: 0; color: ${u.estado === 'activo' ? 'var(--danger)' : 'var(--success)'};"></i>
                    </button>
                </td>
            `;

            // Attach user events
            tr.querySelector('.btn-edit-user').addEventListener('click', () => handleEditUserModal(u.id));
            tr.querySelector('.btn-user-perms').addEventListener('click', () => handleUserPermissionsModal(u.id, u.rol_id, `${u.nombre} ${u.apellido}`));
            tr.querySelector('.btn-reset-password').addEventListener('click', () => handleResetPasswordModal(u.id, `${u.nombre} ${u.apellido}`));
            if (!isCurrentUser) {
                tr.querySelector('.btn-toggle-status').addEventListener('click', () => handleToggleStatus(u.id, u.estado, `${u.nombre} ${u.apellido}`));
            }

            tbody.appendChild(tr);
        });

        if (window.lucide) window.lucide.createIcons();

        // Render pagination controls
        usuariosPagination.render(list.length);
    }

    async function handleToggleStatus(id, currentStatus, fullName) {
        if (!window.Swal) return;

        const newStatus = currentStatus === 'activo' ? 'inactivo' : 'activo';
        const actionVerb = currentStatus === 'activo' ? 'desactivar' : 'activar';

        window.Swal.fire({
            title: `¿Confirmás ${actionVerb} al usuario?`,
            text: `Vas a ${actionVerb} el acceso de "${fullName}" al sistema.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: currentStatus === 'activo' ? 'Desactivar' : 'Activar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: currentStatus === 'activo' ? 'var(--danger)' : 'var(--success)',
            cancelButtonColor: 'var(--border-color)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const params = new URLSearchParams();
                    params.append('estado', newStatus);

                    const res = await fetch(`${apiBase}/tenant/usuarios/${id}/estado`, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: params
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('Estado Actualizado', 'El estado de acceso del usuario ha sido modificado.');
                        loadUsers();
                    } else {
                        toast.error('Error', json.error || 'Ocurrió un error.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'No se pudo actualizar el estado.');
                }
            }
        });
    }

    async function handleRegisterUserModal() {
        if (!window.Swal) return;

        // Filter out SuperAdmin (rol_id = 1) from the dropdown
        const filteredRoles = loadedRoles.filter(r => parseInt(r.id) !== 1);
        let roleOptionsHtml = filteredRoles.map(r => `<option value="${r.id}" ${parseInt(r.id) === 4 ? 'selected' : ''}>${r.nombre}</option>`).join('');

        // Populate Sedes Options dynamically, default selecting the administrator's own sede
        let sedeOptionsHtml = loadedSedes.map(s => {
            const isSelected = parseInt(s.id) === parseInt(user.sede_id) ? 'selected' : '';
            return `<option value="${s.id}" ${isSelected}>${s.nombre}</option>`;
        }).join('');
        if (loadedSedes.length === 0) {
            sedeOptionsHtml = `<option value="">Sin sedes disponibles</option>`;
        }

        window.Swal.fire({
            title: 'Registrar Nuevo Usuario',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            html: `
                <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Nombre *</label>
                            <input type="text" id="modal-user-nombre" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Juan" autocomplete="off">
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Apellido *</label>
                            <input type="text" id="modal-user-apellido" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Perez" autocomplete="off">
                        </div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Correo Electrónico (Email) *</label>
                        <input type="email" id="modal-user-email" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. juan.perez@esperanza.org" autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Nombre de Usuario (Opcional)</label>
                        <input type="text" id="modal-user-username" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. jperez" autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Contraseña Temporal *</label>
                        <input type="password" id="modal-user-password" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Mínimo 6 caracteres" autocomplete="new-password">
                        <p style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">Se le obligará a cambiar esta clave en su primer inicio de sesión.</p>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Rol *</label>
                            <select id="modal-user-rol-id" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                                ${roleOptionsHtml}
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Sede *</label>
                            <select id="modal-user-sede-id" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                                ${sedeOptionsHtml}
                            </select>
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Registrar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--border-color)',
            preConfirm: () => {
                const nombre = document.getElementById('modal-user-nombre').value.trim();
                const apellido = document.getElementById('modal-user-apellido').value.trim();
                const email = document.getElementById('modal-user-email').value.trim();
                const usuario = document.getElementById('modal-user-username').value.trim();
                const password = document.getElementById('modal-user-password').value;
                const rolId = document.getElementById('modal-user-rol-id').value;
                const sedeId = document.getElementById('modal-user-sede-id').value;

                if (!nombre || !apellido || !email || !password || !rolId) {
                    window.Swal.showValidationMessage('Todos los campos con asterisco (*) son obligatorios.');
                    return false;
                }

                if (password.length < 6) {
                    window.Swal.showValidationMessage('La contraseña temporal debe tener al menos 6 caracteres.');
                    return false;
                }

                return { nombre, apellido, email, usuario, password, rolId, sedeId };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const data = result.value;
                try {
                    const params = new URLSearchParams();
                    params.append('nombre', data.nombre);
                    params.append('apellido', data.apellido);
                    params.append('email', data.email);
                    if (data.usuario) params.append('usuario', data.usuario);
                    params.append('password', data.password);
                    params.append('rol_id', data.rolId);
                    params.append('sede_id', data.sedeId);

                    const res = await fetch(`${apiBase}/tenant/usuarios`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: params
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('¡Registro Exitoso!', 'El usuario ha sido creado y se le exigirá cambiar clave al ingresar.');
                        loadUsers();
                    } else {
                        toast.error('Error al registrar', json.error || 'Ocurrió un error inesperado.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'No se pudo procesar la solicitud.');
                }
            }
        });
    }

    async function handleEditUserModal(id) {
        if (!window.Swal) return;

        try {
            const res = await fetch(`${apiBase}/tenant/usuarios/${id}`);
            const json = await res.json();

            if (!json.success || !json.data) {
                toast.error('Error', json.error || 'No se pudo obtener el detalle del usuario.');
                return;
            }

            const u = json.data;

            // Filter out SuperAdmin (rol_id = 1) from the dropdown
            const filteredRoles = loadedRoles.filter(r => parseInt(r.id) !== 1);
            let roleOptionsHtml = filteredRoles.map(r => `<option value="${r.id}" ${parseInt(r.id) === parseInt(u.rol_id) ? 'selected' : ''}>${r.nombre}</option>`).join('');

            // Populate Sedes Options dynamically, default selecting the user's current sede
            let sedeOptionsHtml = loadedSedes.map(s => {
                const isSelected = parseInt(s.id) === parseInt(u.sede_id) ? 'selected' : '';
                return `<option value="${s.id}" ${isSelected}>${s.nombre}</option>`;
            }).join('');
            if (loadedSedes.length === 0) {
                sedeOptionsHtml = `<option value="">Sin sedes disponibles</option>`;
            }

            window.Swal.fire({
                title: 'Editar Datos de Usuario',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                html: `
                    <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                            <div class="form-group">
                                <label class="form-label" style="color: var(--text-secondary);">Nombre *</label>
                                <input type="text" id="modal-user-nombre" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${u.nombre}">
                            </div>
                            <div class="form-group">
                                <label class="form-label" style="color: var(--text-secondary);">Apellido *</label>
                                <input type="text" id="modal-user-apellido" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${u.apellido}">
                            </div>
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Correo Electrónico *</label>
                            <input type="email" id="modal-user-email" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${u.email}">
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Nombre de Usuario *</label>
                            <input type="text" id="modal-user-username" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${u.usuario || ''}">
                        </div>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                            <div class="form-group">
                                <label class="form-label" style="color: var(--text-secondary);">Rol *</label>
                                <select id="modal-user-rol-id" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                                    ${roleOptionsHtml}
                                </select>
                            </div>
                            <div class="form-group">
                                <label class="form-label" style="color: var(--text-secondary);">Sede *</label>
                                <select id="modal-user-sede-id" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                                    ${sedeOptionsHtml}
                                </select>
                            </div>
                        </div>
                    </div>
                `,
                showCancelButton: true,
                confirmButtonText: 'Guardar Cambios',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: 'var(--primary)',
                cancelButtonColor: 'var(--border-color)',
                preConfirm: () => {
                    const nombre = document.getElementById('modal-user-nombre').value.trim();
                    const apellido = document.getElementById('modal-user-apellido').value.trim();
                    const email = document.getElementById('modal-user-email').value.trim();
                    const usuario = document.getElementById('modal-user-username').value.trim();
                    const rolId = document.getElementById('modal-user-rol-id').value;
                    const sedeId = document.getElementById('modal-user-sede-id').value;

                    if (!nombre || !apellido || !email || !usuario || !rolId) {
                        window.Swal.showValidationMessage('Todos los campos son obligatorios.');
                        return false;
                    }

                    return { nombre, apellido, email, usuario, rolId, sedeId };
                }
            }).then(async (result) => {
                if (result.isConfirmed) {
                    const data = result.value;
                    try {
                        const params = new URLSearchParams();
                        params.append('nombre', data.nombre);
                        params.append('apellido', data.apellido);
                        params.append('email', data.email);
                        params.append('usuario', data.usuario);
                        params.append('rol_id', data.rolId);
                        params.append('sede_id', data.sedeId);

                        const response = await fetch(`${apiBase}/tenant/usuarios/${id}`, {
                            method: 'PUT',
                            headers: {
                                'Content-Type': 'application/x-www-form-urlencoded',
                                'X-Requested-With': 'XMLHttpRequest'
                            },
                            body: params
                        });

                        const jsonRes = await response.json();

                        if (jsonRes.success) {
                            toast.success('¡Actualizado!', 'Los datos del usuario han sido actualizados con éxito.');
                            loadUsers();
                        } else {
                            toast.error('Error', jsonRes.error || 'Ocurrió un error inesperado.');
                        }
                    } catch (err) {
                        console.error(err);
                        toast.error('Error de red', 'No se pudo actualizar la información.');
                    }
                }
            });
        } catch (err) {
            console.error(err);
            toast.error('Error', 'Error de comunicación.');
        }
    }

    async function handleResetPasswordModal(id, fullName) {
        if (!window.Swal) return;

        window.Swal.fire({
            title: `Restablecer Contraseña`,
            text: `Definí una nueva contraseña temporal para "${fullName}".`,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            input: 'password',
            inputPlaceholder: 'Ingresar nueva contraseña temporal...',
            inputAttributes: {
                minlength: 6,
                autocapitalize: 'off',
                autocorrect: 'off'
            },
            showCancelButton: true,
            confirmButtonText: 'Guardar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'var(--warning)',
            cancelButtonColor: 'var(--border-color)',
            inputValidator: (value) => {
                if (!value || value.length < 6) {
                    return 'La contraseña debe tener al menos 6 caracteres.';
                }
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const tempPassword = result.value;
                try {
                    const params = new URLSearchParams();
                    params.append('password', tempPassword);

                    const res = await fetch(`${apiBase}/tenant/usuarios/${id}/reset-password`, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: params
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('Clave Renovada', 'Se ha cambiado la clave. El usuario deberá cambiarla obligatoriamente al ingresar.');
                    } else {
                        toast.error('Error', json.error || 'No se pudo cambiar la clave.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'Error al procesar el cambio.');
                }
            }
        });
    }

    // --- INDIVIDUAL USER PERMISSIONS (smart role cloning) ---

    async function handleUserPermissionsModal(userId, rolId, fullName) {
        if (!window.Swal) return;

        try {
            // Fetch all permissions and the user's current role permissions simultaneously
            const [resPerms, resRole, resMembers] = await Promise.all([
                fetch(`${apiBase}/tenant/permisos`),
                fetch(`${apiBase}/tenant/roles/${rolId}`),
                fetch(`${apiBase}/tenant/roles/${rolId}/miembros`)
            ]);

            const jsonPerms = await resPerms.json();
            const jsonRole = await resRole.json();
            const jsonMembers = await resMembers.json();

            // Debug: log exact failures
            if (!jsonPerms.success) {
                console.error('[Permisos] /tenant/permisos fail:', jsonPerms);
                toast.error('Error', 'No se pudo cargar la lista de permisos del sistema. (' + (jsonPerms.error || resPerms.status) + ')');
                return;
            }
            if (!jsonRole.success) {
                console.error('[Permisos] /tenant/roles/' + rolId + ' fail:', jsonRole);
                toast.error('Error', 'No se pudo obtener el rol del usuario. (' + (jsonRole.error || resRole.status) + ')');
                return;
            }

            const roleData = jsonRole.data;
            // For global roles (organizacion_id = null), always clone — never edit directly
            const isGlobalRole = roleData.organizacion_id === null;
            const memberCount = isGlobalRole ? 999 : (jsonMembers.success ? (jsonMembers.data?.count ?? 1) : 1);
            const activePerms = (roleData.permisos || []).map(p => parseInt(p));

            // Categorize permissions
            const categories = {};
            jsonPerms.data.forEach(p => {
                if (!categories[p.categoria]) categories[p.categoria] = [];
                categories[p.categoria].push(p);
            });

            let permHtml = '';
            for (const cat in categories) {
                permHtml += `
                    <div style="margin-top: 14px;">
                        <h4 style="margin: 0 0 10px 0; color: var(--primary); font-family: 'Outfit'; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; border-left: 3px solid var(--primary); padding-left: 8px;">${cat}</h4>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                `;
                categories[cat].forEach(p => {
                    const isChecked = activePerms.includes(parseInt(p.id)) ? 'checked' : '';
                    const isActiveClass = isChecked ? 'active' : '';
                    permHtml += `
                        <div class="perm-card ${isActiveClass}" id="perm-card-${p.id}">
                            <div style="text-align: left; padding-right: 8px;">
                                <strong style="color: var(--text-primary); font-size: 13px;">${p.nombre}</strong>
                                <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px; line-height: 1.4;">${p.descripcion}</div>
                            </div>
                            <label class="switch-control">
                                <input type="checkbox" class="role-permission-cb" value="${p.id}" ${isChecked}>
                                <span class="switch-slider"></span>
                            </label>
                        </div>
                    `;
                });
                permHtml += `</div></div>`;
            }

            const memberWarning = memberCount > 1
                ? `<div style="background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.2); border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; font-size: 13px; color: var(--warning);">
                    <strong>⚠ Atención:</strong> El rol "${roleData.nombre}" tiene ${memberCount} usuarios. Si modificás los permisos, se creará un nuevo rol personalizado solo para <strong>${fullName}</strong>.
                  </div>`
                : `<div style="background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.2); border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; font-size: 13px; color: var(--success);">
                    <strong>✓</strong> Este usuario es el único con el rol "${roleData.nombre}". Los cambios se aplicarán directamente sin crear un rol nuevo.
                  </div>`;

            window.Swal.fire({
                title: `Permisos de ${fullName}`,
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                width: '750px',
                html: `
                    <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px; max-height: 520px; overflow-y: auto; padding-right: 8px;">
                        ${memberWarning}
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-size: 13px; color: var(--text-secondary);">Rol actual: <strong>${roleData.nombre}</strong></span>
                            <div style="display: flex; gap: 8px;">
                                <button type="button" id="btn-perms-all" class="btn btn-view" style="font-size: 11px; padding: 4px 8px;">Todos</button>
                                <button type="button" id="btn-perms-none" class="btn btn-view" style="font-size: 11px; padding: 4px 8px;">Ninguno</button>
                            </div>
                        </div>
                        ${permHtml}
                    </div>
                `,
                showCancelButton: true,
                confirmButtonText: 'Aplicar Permisos',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: 'var(--primary)',
                cancelButtonColor: 'var(--border-color)',
                didOpen: () => {
                    document.getElementById('btn-perms-all').addEventListener('click', () => {
                        document.querySelectorAll('.role-permission-cb').forEach(cb => {
                            cb.checked = true;
                            cb.closest('.perm-card').classList.add('active');
                        });
                    });
                    document.getElementById('btn-perms-none').addEventListener('click', () => {
                        document.querySelectorAll('.role-permission-cb').forEach(cb => {
                            cb.checked = false;
                            cb.closest('.perm-card').classList.remove('active');
                        });
                    });
                    document.querySelectorAll('.role-permission-cb').forEach(cb => {
                        cb.addEventListener('change', (e) => {
                            e.target.closest('.perm-card').classList.toggle('active', e.target.checked);
                        });
                    });
                },
                preConfirm: () => {
                    const checkedCbs = document.querySelectorAll('.role-permission-cb:checked');
                    const newPerms = Array.from(checkedCbs).map(cb => parseInt(cb.value));
                    return { newPerms };
                }
            }).then(async (result) => {
                if (!result.isConfirmed) return;

                const { newPerms } = result.value;

                try {
                    if (memberCount > 1) {
                        // Need to clone the role — ask for a name
                        const { value: newRoleName } = await window.Swal.fire({
                            title: 'Nombre del nuevo rol',
                            input: 'text',
                            inputValue: `${roleData.nombre} (${fullName.split(' ')[0]})`,
                            inputLabel: 'Ingresá un nombre para el rol personalizado de este usuario:',
                            inputPlaceholder: 'Ej. Operador Especial',
                            background: 'var(--bg-card)',
                            color: 'var(--text-primary)',
                            showCancelButton: true,
                            confirmButtonText: 'Crear y Asignar',
                            cancelButtonText: 'Cancelar',
                            confirmButtonColor: 'var(--primary)',
                            inputValidator: (v) => !v.trim() && 'El nombre del rol es obligatorio.'
                        });

                        if (!newRoleName) return;

                        // Create new role
                        const createParams = new URLSearchParams();
                        createParams.append('nombre', newRoleName.trim());
                        createParams.append('descripcion', `Rol personalizado para ${fullName}`);
                        newPerms.forEach(pId => createParams.append('permisos[]', pId));

                        const createRes = await fetch(`${apiBase}/tenant/roles`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
                            body: createParams
                        });
                        const createJson = await createRes.json();

                        if (!createJson.success) {
                            toast.error('Error', createJson.error || 'No se pudo crear el rol.');
                            return;
                        }

                        const newRoleId = createJson.data.id;

                        // Assign new role to user
                        const updateParams = new URLSearchParams();
                        const userRes = await fetch(`${apiBase}/tenant/usuarios/${userId}`);
                        const userJson = await userRes.json();
                        const u = userJson.data;
                        updateParams.append('nombre', u.nombre);
                        updateParams.append('apellido', u.apellido);
                        updateParams.append('email', u.email);
                        updateParams.append('usuario', u.usuario || u.email.split('@')[0]);
                        updateParams.append('rol_id', newRoleId);
                        if (u.sede_id) updateParams.append('sede_id', u.sede_id);

                        const assignRes = await fetch(`${apiBase}/tenant/usuarios/${userId}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
                            body: updateParams
                        });
                        const assignJson = await assignRes.json();

                        if (assignJson.success) {
                            toast.success('¡Listo!', `Nuevo rol "${newRoleName}" creado y asignado a ${fullName}.`);
                            loadUsers();
                        } else {
                            toast.error('Error', assignJson.error || 'No se pudo asignar el nuevo rol.');
                        }
                    } else {
                        // Only member — update role directly
                        const params = new URLSearchParams();
                        params.append('nombre', roleData.nombre);
                        params.append('descripcion', roleData.descripcion || '');
                        newPerms.forEach(pId => params.append('permisos[]', pId));

                        const res = await fetch(`${apiBase}/tenant/roles/${rolId}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
                            body: params
                        });
                        const json = await res.json();

                        if (json.success) {
                            toast.success('¡Permisos actualizados!', `Los permisos de ${fullName} han sido guardados.`);
                        } else {
                            toast.error('Error', json.error || 'No se pudo actualizar.');
                        }
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'No se pudo procesar la solicitud.');
                }
            });
        } catch (err) {
            console.error(err);
            toast.error('Error', 'No se pudo cargar la información de permisos.');
        }
    }

    // --- ROLES & PERMISSIONS OPERATIONS ---

    async function loadRoles() {
        const tbody = document.getElementById('roles-table-body');
        try {
            const res = await fetch(`${apiBase}/tenant/roles`);
            const json = await res.json();

            if (json.success && json.data) {
                allRoles = json.data;
                if (rolesPagination) rolesPagination.reset();
                renderRolesTable(allRoles);
            } else {
                toast.error('Error', json.error || 'No se pudieron cargar los roles.');
            }
        } catch (err) {
            console.error(err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="4" style="padding: 24px; text-align: center; color: var(--danger);">Error de conexión.</td></tr>`;
        }
    }

    function renderRolesTable(list) {
        const tbody = document.getElementById('roles-table-body');
        if (!tbody) return;

        tbody.innerHTML = '';
        if (list.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" style="padding: 32px; text-align: center; color: var(--text-muted);">
                        No hay roles configurados en el sistema.
                    </td>
                </tr>
            `;
            const paginationContainer = document.getElementById('roles-pagination');
            if (paginationContainer) paginationContainer.innerHTML = '';
            return;
        }

        // Paginate data
        rolesPagination.setTotalItems(list.length);
        const paginated = rolesPagination.getCurrentPageData(list);

        paginated.forEach(r => {
            const isGlobal = r.organizacion_id === null;
            const typeBadgeHtml = isGlobal 
                ? `<span style="background: rgba(59,130,246,0.15); color: #3b82f6; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;">Global</span>`
                : `<span style="background: rgba(16,185,129,0.15); color: #10b981; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;">Personalizado</span>`;

            const actionsHtml = isGlobal 
                ? `<span style="color: var(--text-muted); font-size: 11px; font-style: italic;">No editable (SaaS Core)</span>`
                : `
                    <button class="btn btn-view btn-edit-role" data-id="${r.id}" style="padding: 6px 10px; font-size: 12px;" title="Editar Rol">
                        <i data-lucide="edit-3" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-delete-role" data-id="${r.id}" style="padding: 6px 10px; font-size: 12px; background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.2);" title="Eliminar Rol">
                        <i data-lucide="trash-2" style="width: 14px; height: 14px; margin: 0; color: var(--danger);"></i>
                    </button>
                `;

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--border-color)';
            tr.className = 'row-hover';
            tr.innerHTML = `
                <td style="padding: 14px 16px; font-weight: 600; font-size: 15px;">${r.nombre}</td>
                <td style="padding: 14px 16px; color: var(--text-secondary); max-width: 300px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">
                    ${r.descripcion || 'Sin descripción.'}
                </td>
                <td style="padding: 14px 16px; text-align: center;">${typeBadgeHtml}</td>
                <td style="padding: 14px 16px; text-align: center;">
                    <div style="display: flex; justify-content: center; gap: 6px; align-items: center;">
                        ${actionsHtml}
                    </div>
                </td>
            `;

            // Attach custom role events
            if (!isGlobal) {
                tr.querySelector('.btn-edit-role').addEventListener('click', () => handleEditRoleModal(r.id));
                tr.querySelector('.btn-delete-role').addEventListener('click', () => handleDeleteRole(r.id, r.nombre));
            }

            tbody.appendChild(tr);
        });

        if (window.lucide) window.lucide.createIcons();

        // Render pagination controls
        rolesPagination.render(list.length);
    }

    async function handleCreateRoleModal() {
        if (!window.Swal) return;

        try {
            // Fetch system permissions list
            const resPerms = await fetch(`${apiBase}/tenant/permisos`);
            const jsonPerms = await resPerms.json();

            if (!jsonPerms.success || !jsonPerms.data) {
                toast.error('Error', jsonPerms.error || 'No se pudieron recuperar los permisos.');
                return;
            }

            // Categorize permissions
            const categories = {};
            jsonPerms.data.forEach(p => {
                if (!categories[p.categoria]) categories[p.categoria] = [];
                categories[p.categoria].push(p);
            });

            // Build switches HTML grouped by category
            let permHtml = '';
            for (const cat in categories) {
                permHtml += `
                    <div style="margin-top: 14px;">
                        <h4 style="margin: 0 0 10px 0; color: var(--primary); font-family: 'Outfit'; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; border-left: 3px solid var(--primary); padding-left: 8px;">${cat}</h4>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                `;
                categories[cat].forEach(p => {
                    permHtml += `
                        <div class="perm-card" id="perm-card-${p.id}">
                            <div style="text-align: left; padding-right: 8px;">
                                <strong style="color: var(--text-primary); font-size: 13px;">${p.nombre}</strong>
                                <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px; line-height: 1.4;">${p.descripcion}</div>
                            </div>
                            <label class="switch-control">
                                <input type="checkbox" class="role-permission-cb" value="${p.id}">
                                <span class="switch-slider"></span>
                            </label>
                        </div>
                    `;
                });
                permHtml += `
                        </div>
                    </div>
                `;
            }

            window.Swal.fire({
                title: 'Crear Rol Personalizado',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                width: '750px',
                html: `
                    <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px; max-height: 550px; overflow-y: auto; padding-right: 8px;">
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Nombre del Rol *</label>
                            <input type="text" id="modal-role-nombre" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Recepcionista Central">
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Descripción</label>
                            <input type="text" id="modal-role-descripcion" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Atiende la oficina y registra ciudadanos">
                        </div>

                        <div style="margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                                <h3 style="font-family: 'Outfit'; font-size: 15px; margin: 0;">Asignar Permisos</h3>
                                <div style="display: flex; gap: 8px;">
                                    <button type="button" id="btn-perms-all" class="btn btn-view" style="font-size: 11px; padding: 4px 8px;">Todos</button>
                                    <button type="button" id="btn-perms-none" class="btn btn-view" style="font-size: 11px; padding: 4px 8px;">Ninguno</button>
                                </div>
                            </div>
                            ${permHtml}
                        </div>
                    </div>
                `,
                showCancelButton: true,
                confirmButtonText: 'Crear Rol',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: 'var(--primary)',
                cancelButtonColor: 'var(--border-color)',
                didOpen: () => {
                    document.getElementById('btn-perms-all').addEventListener('click', () => {
                        document.querySelectorAll('.role-permission-cb').forEach(cb => {
                            cb.checked = true;
                            cb.closest('.perm-card').classList.add('active');
                        });
                    });
                    document.getElementById('btn-perms-none').addEventListener('click', () => {
                        document.querySelectorAll('.role-permission-cb').forEach(cb => {
                            cb.checked = false;
                            cb.closest('.perm-card').classList.remove('active');
                        });
                    });
                    document.querySelectorAll('.role-permission-cb').forEach(cb => {
                        cb.addEventListener('change', (e) => {
                            e.target.closest('.perm-card').classList.toggle('active', e.target.checked);
                        });
                    });
                },
                preConfirm: () => {
                    const nombre = document.getElementById('modal-role-nombre').value.trim();
                    const descripcion = document.getElementById('modal-role-descripcion').value.trim();
                    
                    const checkedCheckboxes = document.querySelectorAll('.role-permission-cb:checked');
                    const permisos = Array.from(checkedCheckboxes).map(cb => parseInt(cb.value));

                    if (!nombre) {
                        window.Swal.showValidationMessage('El nombre del rol es obligatorio.');
                        return false;
                    }

                    return { nombre, descripcion, permisos };
                }
            }).then(async (result) => {
                if (result.isConfirmed) {
                    const data = result.value;
                    try {
                        const params = new URLSearchParams();
                        params.append('nombre', data.nombre);
                        params.append('descripcion', data.descripcion);
                        data.permisos.forEach(pId => params.append('permisos[]', pId));

                        const res = await fetch(`${apiBase}/tenant/roles`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/x-www-form-urlencoded',
                                'X-Requested-With': 'XMLHttpRequest'
                            },
                            body: params
                        });

                        const json = await res.json();

                        if (json.success) {
                            toast.success('¡Éxito!', 'El rol personalizado ha sido creado.');
                            loadRoles();
                        } else {
                            toast.error('Error', json.error || 'No se pudo crear el rol.');
                        }
                    } catch (err) {
                        console.error(err);
                        toast.error('Error de red', 'No se pudo enviar la solicitud.');
                    }
                }
            });

        } catch (err) {
            console.error(err);
            toast.error('Error', 'No se pudo procesar la ventana de configuración.');
        }
    }

    async function handleEditRoleModal(id) {
        if (!window.Swal) return;

        try {
            // Simultaneously fetch permissions, and current role with its permissions
            const [resPerms, resRole] = await Promise.all([
                fetch(`${apiBase}/tenant/permisos`),
                fetch(`${apiBase}/tenant/roles/${id}`)
            ]);

            const jsonPerms = await resPerms.json();
            const jsonRole = await resRole.json();

            if (!jsonPerms.success || !jsonPerms.data || !jsonRole.success || !jsonRole.data) {
                toast.error('Error', 'No se pudo recuperar la información del rol.');
                return;
            }

            const r = jsonRole.data;
            const activePerms = r.permisos.map(p => parseInt(p)); // Array of permission IDs associated

            // Categorize permissions
            const categories = {};
            jsonPerms.data.forEach(p => {
                if (!categories[p.categoria]) categories[p.categoria] = [];
                categories[p.categoria].push(p);
            });

            // Build switches HTML grouped by category
            let permHtml = '';
            for (const cat in categories) {
                permHtml += `
                    <div style="margin-top: 14px;">
                        <h4 style="margin: 0 0 10px 0; color: var(--primary); font-family: 'Outfit'; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; border-left: 3px solid var(--primary); padding-left: 8px;">${cat}</h4>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                `;
                categories[cat].forEach(p => {
                    const isChecked = activePerms.includes(parseInt(p.id)) ? 'checked' : '';
                    const isActiveClass = isChecked ? 'active' : '';
                    permHtml += `
                        <div class="perm-card ${isActiveClass}" id="perm-card-${p.id}">
                            <div style="text-align: left; padding-right: 8px;">
                                <strong style="color: var(--text-primary); font-size: 13px;">${p.nombre}</strong>
                                <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px; line-height: 1.4;">${p.descripcion}</div>
                            </div>
                            <label class="switch-control">
                                <input type="checkbox" class="role-permission-cb" value="${p.id}" ${isChecked}>
                                <span class="switch-slider"></span>
                            </label>
                        </div>
                    `;
                });
                permHtml += `
                        </div>
                    </div>
                `;
            }

            window.Swal.fire({
                title: 'Editar Rol Personalizado',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                width: '750px',
                html: `
                    <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px; max-height: 550px; overflow-y: auto; padding-right: 8px;">
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Nombre del Rol *</label>
                            <input type="text" id="modal-role-nombre" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${r.nombre}">
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Descripción</label>
                            <input type="text" id="modal-role-descripcion" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${r.descripcion || ''}">
                        </div>

                        <div style="margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                                <h3 style="font-family: 'Outfit'; font-size: 15px; margin: 0;">Asignar Permisos</h3>
                                <div style="display: flex; gap: 8px;">
                                    <button type="button" id="btn-perms-all" class="btn btn-view" style="font-size: 11px; padding: 4px 8px;">Todos</button>
                                    <button type="button" id="btn-perms-none" class="btn btn-view" style="font-size: 11px; padding: 4px 8px;">Ninguno</button>
                                </div>
                            </div>
                            ${permHtml}
                        </div>
                    </div>
                `,
                showCancelButton: true,
                confirmButtonText: 'Guardar Cambios',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: 'var(--primary)',
                cancelButtonColor: 'var(--border-color)',
                didOpen: () => {
                    document.getElementById('btn-perms-all').addEventListener('click', () => {
                        document.querySelectorAll('.role-permission-cb').forEach(cb => {
                            cb.checked = true;
                            cb.closest('.perm-card').classList.add('active');
                        });
                    });
                    document.getElementById('btn-perms-none').addEventListener('click', () => {
                        document.querySelectorAll('.role-permission-cb').forEach(cb => {
                            cb.checked = false;
                            cb.closest('.perm-card').classList.remove('active');
                        });
                    });
                    document.querySelectorAll('.role-permission-cb').forEach(cb => {
                        cb.addEventListener('change', (e) => {
                            e.target.closest('.perm-card').classList.toggle('active', e.target.checked);
                        });
                    });
                },
                preConfirm: () => {
                    const nombre = document.getElementById('modal-role-nombre').value.trim();
                    const descripcion = document.getElementById('modal-role-descripcion').value.trim();
                    
                    const checkedCheckboxes = document.querySelectorAll('.role-permission-cb:checked');
                    const permisos = Array.from(checkedCheckboxes).map(cb => parseInt(cb.value));

                    if (!nombre) {
                        window.Swal.showValidationMessage('El nombre del rol es obligatorio.');
                        return false;
                    }

                    return { nombre, descripcion, permisos };
                }
            }).then(async (result) => {
                if (result.isConfirmed) {
                    const data = result.value;
                    try {
                        const params = new URLSearchParams();
                        params.append('nombre', data.nombre);
                        params.append('descripcion', data.descripcion);
                        data.permisos.forEach(pId => params.append('permisos[]', pId));

                        const res = await fetch(`${apiBase}/tenant/roles/${id}`, {
                            method: 'PUT',
                            headers: {
                                'Content-Type': 'application/x-www-form-urlencoded',
                                'X-Requested-With': 'XMLHttpRequest'
                            },
                            body: params
                        });

                        const json = await res.json();

                        if (json.success) {
                            toast.success('¡Actualizado!', `El rol "${data.nombre}" ha sido actualizado.`);
                            loadRoles();
                        } else {
                            toast.error('Error', json.error || 'No se pudo actualizar el rol.');
                        }
                    } catch (err) {
                        console.error(err);
                        toast.error('Error de red', 'Ocurrió un error al enviar.');
                    }
                }
            });

        } catch (err) {
            console.error(err);
            toast.error('Error', 'Ocurrió un problema al editar el rol.');
        }
    }

    async function handleDeleteRole(id, roleName) {
        if (!window.Swal) return;

        window.Swal.fire({
            title: `¿Confirmás eliminar el rol?`,
            text: `Vas a eliminar permanentemente el rol "${roleName}". Esta acción no se puede deshacer.`,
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
                    const res = await fetch(`${apiBase}/tenant/roles/${id}`, {
                        method: 'DELETE',
                        headers: { 'X-Requested-With': 'XMLHttpRequest' }
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('Eliminado', `El rol "${roleName}" ha sido eliminado con éxito.`);
                        loadRoles();
                    } else {
                        toast.error('Error al eliminar', json.error || 'Ocurrió un error al eliminar.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'No se pudo procesar la solicitud.');
                }
            }
        });
    }

    // Load initial view users panel
    // await loadUsers(); // We call it below conditionally

    setupTabs();
    // Load initial data for new tabs
    if(store.getState().user.permisos?.includes("usuarios.ver")) {
        loadUsers();
        loadRoles();
    }

    renderCurrentPlanBanner(user.plan_id ?? 1);
    loadTiposAsistencia();
    
 
    // Add button click listeners
    document.getElementById('btn-add-tipo').addEventListener('click', handleCreateModal);
    
}

// Sidebar handle logout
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
            toast.error('Error', 'No se pudo cerrar la sesión.');
        }
    } catch (err) {
        console.error(err);
        toast.error('Error', 'Error de red.');
    }
}

// Highlight active plan and render the banner
function renderCurrentPlanBanner(planId) {
    const planNames  = { 1: 'Starter', 2: 'Profesional', 3: 'Elite' };
    const planColors = { 1: '#94a3b8', 2: '#60a5fa', 3: '#fbbf24' };
    const planName   = planNames[planId]  || 'Starter';
    const planColor  = planColors[planId] || '#94a3b8';

    // Highlight active card
    document.querySelectorAll('.plan-card').forEach(card => {
        const cardPlan = parseInt(card.dataset.plan);
        if (cardPlan === planId) {
            card.style.border = `1.5px solid ${planColor}`;
            card.style.boxShadow = `0 0 20px ${planColor}22`;
            card.style.transform = 'translateY(-4px)';

            // "Tu plan actual" badge
            const badge = document.createElement('div');
            badge.style.cssText = `position:absolute;top:-10px;left:50%;transform:translateX(-50%);background:${planColor};color:#000;font-size:10px;font-weight:800;padding:2px 10px;border-radius:10px;letter-spacing:0.05em;white-space:nowrap;`;
            badge.textContent = 'TU PLAN ACTUAL';
            card.prepend(badge);
        }
    });

    // Banner
    const banner = document.getElementById('current-plan-banner');
    if (!banner) return;
    banner.innerHTML = `
        <div style="background:rgba(255,255,255,0.03);border:1px solid ${planColor}44;border-radius:10px;padding:14px 20px;display:flex;align-items:center;gap:14px;">
            <div style="width:38px;height:38px;border-radius:50%;background:${planColor}22;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                <i data-lucide="badge-check" style="width:20px;height:20px;color:${planColor};"></i>
            </div>
            <div>
                <div style="font-weight:700;font-size:14px;">Tu organización está en el plan <span style="color:${planColor};">${planName}</span></div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Para cambiar de plan, contactá al administrador del sistema.</div>
            </div>
        </div>
    `;
    if (window.lucide) window.lucide.createIcons({ node: banner });
}

// Tab navigation setup
function setupTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active style from buttons
            tabBtns.forEach(b => {
                b.classList.remove('active');
                b.style.color = 'var(--text-secondary)';
                b.style.borderBottomColor = 'transparent';
                b.style.fontWeight = '500';
            });

            // Hide all tab contents
            tabContents.forEach(c => c.style.display = 'none');

            // Set clicked button as active
            btn.classList.add('active');
            btn.style.color = 'var(--primary)';
            btn.style.borderBottomColor = 'var(--primary)';
            btn.style.fontWeight = '600';

            // Show active content
            const contentId = btn.id.replace('tab-btn-', 'tab-content-');
            const targetContent = document.getElementById(contentId);
            if (targetContent) targetContent.style.display = 'block';
        });
    });
}

let tiposPagination = null;

let allTipos = [];
let usuariosPagination = null;
let rolesPagination = null;
let allUsuarios = [];
let allRoles = [];


// Fetch kinds of gestiones
async function loadTiposAsistencia() {
    const tbody = document.getElementById('tipos-table-body');
    if (!tbody) return;

    try {
        const res = await fetch(`${apiBase}/social/tipos-gestion`);
        const json = await res.json();

        if (json.success && json.data) {
            allTipos = json.data;
            if (tiposPagination) tiposPagination.reset();
            renderTiposTable(allTipos);
        } else {
            tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--danger);">Error al recuperar datos.</td></tr>`;
        }
    } catch (err) {
        console.error('Error fetching tipos gestion:', err);
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--danger);">Error de conexión.</td></tr>`;
    }
}

function renderTiposTable(list) {
    const tbody = document.getElementById('tipos-table-body');
    if (!tbody) return;

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--text-muted);">No hay tipos de asistencia registrados.</td></tr>`;
        const paginationContainer = document.getElementById('tipos-pagination');
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    // Paginate data
    tiposPagination.setTotalItems(list.length);
    const paginated = tiposPagination.getCurrentPageData(list);

    tbody.innerHTML = '';
    paginated.forEach(t => {
        const isGlobal = t.organizacion_id === null;
        const ambitoBadge = isGlobal 
            ? `<span style="background: rgba(255,255,255,0.05); color: var(--text-muted); font-size:11px; font-weight:600; padding:2px 8px; border-radius:4px; border:1px solid var(--border-color); text-transform:uppercase;">Sistema / Global</span>` 
            : `<span style="background: var(--primary-soft); color: var(--primary); font-size:11px; font-weight:600; padding:2px 8px; border-radius:4px; border:1px solid var(--primary-soft); text-transform:uppercase;">Personalizado</span>`;

        let actionButtons = '';
        if (isGlobal) {
            actionButtons = `
                <div style="display:flex; justify-content:center; align-items:center; gap:8px; color:var(--text-muted);" title="Los tipos de asistencia globales no se pueden modificar">
                    <i data-lucide="lock" style="width: 16px; height: 16px;"></i>
                    <span style="font-size:11px;">Lectura</span>
                </div>
            `;
        } else {
            actionButtons = `
                <div style="display:flex; justify-content:center; gap:8px;">
                    <button class="btn-edit" data-id="${t.id}" style="background:none; border:none; color:var(--warning); cursor:pointer; padding:4px;" title="Editar"><i data-lucide="edit-3" style="width:16px; height:16px;"></i></button>
                    <button class="btn-delete" data-id="${t.id}" style="background:none; border:none; color:var(--danger); cursor:pointer; padding:4px;" title="Eliminar"><i data-lucide="trash-2" style="width:16px; height:16px;"></i></button>
                </div>
            `;
        }

        tbody.innerHTML += `
            <tr style="border-bottom: 1px solid var(--border-color); hover: background: rgba(255,255,255,0.01);">
                <td style="padding: 14px 16px; font-weight: 500;">${t.nombre}</td>
                <td style="padding: 14px 16px; color: var(--text-secondary);">${t.descripcion || 'Sin descripción'}</td>
                <td style="padding: 14px 16px; text-align: center;">${ambitoBadge}</td>
                <td style="padding: 14px 16px; text-align: center;">${actionButtons}</td>
            </tr>
        `;
    });

    if (window.lucide) window.lucide.createIcons();

    // Render pagination controls
    tiposPagination.render(list.length);

    // Attach row action listeners
    const editBtns = tbody.querySelectorAll('.btn-edit');
    const deleteBtns = tbody.querySelectorAll('.btn-delete');

    editBtns.forEach(btn => {
        btn.addEventListener('click', () => handleEditModal(parseInt(btn.getAttribute('data-id'))));
    });

    deleteBtns.forEach(btn => {
        btn.addEventListener('click', () => handleDelete(parseInt(btn.getAttribute('data-id'))));
    });
}

function handleCreateModal() {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Crear Tipo de Asistencia',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        html: `
            <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                <div class="form-group">
                    <label class="form-label" style="color: var(--text-secondary);">Nombre del Tipo *</label>
                    <input type="text" id="modal-tipo-nombre" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej: Subsidio Gas, Entrega de Chapas...">
                </div>
                <div class="form-group">
                    <label class="form-label" style="color: var(--text-secondary);">Descripción / Detalle</label>
                    <input type="text" id="modal-tipo-descripcion" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej: Programas asistenciales de emergencia...">
                </div>
                <div class="form-group">
                    <label class="form-label" style="color: var(--text-secondary);">Plantilla Nota de Pedido</label>
                    <textarea id="modal-tipo-plantilla" class="form-input" style="padding: 12px 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); min-height: 80px; resize: vertical;" placeholder="Texto base para imprimir notas de pedido. Ej: Entrego a {{NOMBRE}} {{APELLIDO}} ({{DNI}})..."></textarea>
                    <small style="color: var(--text-muted); font-size: 11px; display: block; margin-top: 4px;">Variables soportadas: {{NOMBRE}}, {{APELLIDO}}, {{DNI}}</small>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Crear',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
        cancelButtonColor: 'var(--border-color)',
        preConfirm: () => {
            const nombre = document.getElementById('modal-tipo-nombre').value.trim();
            const descripcion = document.getElementById('modal-tipo-descripcion').value.trim();
            const plantilla = document.getElementById('modal-tipo-plantilla').value.trim();

            if (!nombre) {
                window.Swal.showValidationMessage('El nombre es obligatorio.');
                return false;
            }
            return { nombre, descripcion, plantilla };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const { nombre, descripcion, plantilla } = result.value;
            try {
                const params = new URLSearchParams();
                params.append('nombre', nombre);
                params.append('descripcion', descripcion);
                params.append('plantilla_nota_pedido', plantilla);

                const res = await fetch(`${apiBase}/social/tipos-gestion`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });

                const json = await res.json();
                if (json.success) {
                    toast.success('Creado Correctamente', 'El tipo de asistencia se ha agregado al catálogo.');
                    loadTiposAsistencia();
                } else {
                    toast.error('Error', json.error || 'No se pudo crear el tipo de asistencia.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

function handleEditModal(id) {
    if (!window.Swal) return;

    const currentItem = allTipos.find(t => t.id === id);
    if (!currentItem) return;

    window.Swal.fire({
        title: 'Editar Tipo de Asistencia',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        html: `
            <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                <div class="form-group">
                    <label class="form-label" style="color: var(--text-secondary);">Nombre del Tipo *</label>
                    <input type="text" id="modal-tipo-nombre" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${currentItem.nombre}">
                </div>
                <div class="form-group">
                    <label class="form-label" style="color: var(--text-secondary);">Descripción / Detalle</label>
                    <input type="text" id="modal-tipo-descripcion" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${currentItem.descripcion || ''}">
                </div>
                <div class="form-group">
                    <label class="form-label" style="color: var(--text-secondary);">Plantilla Nota de Pedido</label>
                    <textarea id="modal-tipo-plantilla" class="form-input" style="padding: 12px 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); min-height: 80px; resize: vertical;" placeholder="Texto base para imprimir notas de pedido...">${currentItem.plantilla_nota_pedido || ''}</textarea>
                    <small style="color: var(--text-muted); font-size: 11px; display: block; margin-top: 4px;">Variables soportadas: {{NOMBRE}}, {{APELLIDO}}, {{DNI}}</small>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
        cancelButtonColor: 'var(--border-color)',
        preConfirm: () => {
            const nombre = document.getElementById('modal-tipo-nombre').value.trim();
            const descripcion = document.getElementById('modal-tipo-descripcion').value.trim();
            const plantilla = document.getElementById('modal-tipo-plantilla').value.trim();

            if (!nombre) {
                window.Swal.showValidationMessage('El nombre es obligatorio.');
                return false;
            }
            return { nombre, descripcion, plantilla };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const { nombre, descripcion, plantilla } = result.value;
            try {
                const params = new URLSearchParams();
                params.append('nombre', nombre);
                params.append('descripcion', descripcion);
                params.append('plantilla_nota_pedido', plantilla);

                const res = await fetch(`${apiBase}/social/tipos-gestion/${id}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });

                const json = await res.json();
                if (json.success) {
                    toast.success('Guardado', 'El tipo de asistencia se ha actualizado correctamente.');
                    loadTiposAsistencia();
                } else {
                    toast.error('Error', json.error || 'No se pudo guardar la modificación.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

async function handleDelete(id) {
    if (!window.Swal) return;

    const currentItem = allTipos.find(t => t.id === id);
    if (!currentItem) return;

    window.Swal.fire({
        title: '¿Eliminar Tipo de Asistencia?',
        text: `Esta acción quitará "${currentItem.nombre}" del catálogo. Solo se permite si no existen gestiones utilizándolo.`,
        icon: 'warning',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        showCancelButton: true,
        confirmButtonText: 'Eliminar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--danger)',
        cancelButtonColor: 'var(--border-color)'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                const res = await fetch(`${apiBase}/social/tipos-gestion/${id}`, {
                    method: 'DELETE',
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest'
                    }
                });

                const json = await res.json();
                if (json.success) {
                    toast.success('Eliminado', 'El tipo de asistencia ha sido borrado del catálogo.');
                    loadTiposAsistencia();
                } else {
                    toast.error('Error', json.error || 'No se pudo eliminar el elemento.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

async function loadPunterosConfig() {
    const tbody = document.getElementById('punteros-table-body');
    if (!tbody) return;

    try {
        const res = await fetch(`${apiBase}/social/punteros`);
        const json = await res.json();

        if (json.success && json.data) {
            allPunteros = json.data;
            if (punterosPagination) punterosPagination.reset();
            renderPunterosTable(allPunteros);
        } else {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--danger);">Error al recuperar datos.</td></tr>`;
        }
    } catch (err) {
        console.error('Error fetching punteros:', err);
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--danger);">Error de conexión.</td></tr>`;
    }
}

function renderPunterosTable(list) {
    const tbody = document.getElementById('punteros-table-body');
    if (!tbody) return;

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--text-muted);">No hay punteros políticos registrados en tu organización.</td></tr>`;
        const paginationContainer = document.getElementById('punteros-pagination');
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    // Paginate data
    punterosPagination.setTotalItems(list.length);
    const paginated = punterosPagination.getCurrentPageData(list);

    tbody.innerHTML = '';
    paginated.forEach(p => {
        const tel = p.telefono || '<span style="color: var(--text-muted);">N/A</span>';
        tbody.innerHTML += `
            <tr style="border-bottom: 1px solid var(--border-color); hover: background: rgba(255,255,255,0.01);">
                <td style="padding: 14px 16px; font-weight: 600;">${p.apellido}, ${p.nombre}</td>
                <td style="padding: 14px 16px; color: var(--text-secondary);">${p.dni}</td>
                <td style="padding: 14px 16px;">${tel}</td>
                <td style="padding: 14px 16px; text-align: center; font-weight: bold;">
                    <span style="background: rgba(16, 185, 129, 0.12); color: var(--success); padding: 4px 10px; border-radius: var(--radius-sm); font-size:13px;">
                        ${p.total_votantes || 0}
                    </span>
                </td>
                <td style="padding: 14px 16px; text-align: center;">
                    <div style="display:flex; justify-content:center; gap:8px;">
                        <button class="btn btn-show-votantes" data-id="${p.id}" data-name="${p.nombre} ${p.apellido}" style="background:none; border:none; color:var(--primary); cursor:pointer; padding:4px;" title="Ver Ciudadanos a Cargo"><i data-lucide="users" style="width:16px; height:16px;"></i></button>
                        <button class="btn btn-link-votante" data-id="${p.id}" data-name="${p.nombre} ${p.apellido}" style="background:none; border:none; color:var(--success); cursor:pointer; padding:4px;" title="Asociar Ciudadano a Cargo"><i data-lucide="user-plus" style="width:16px; height:16px;"></i></button>
                        <button class="btn btn-view-puntero" data-id="${p.id}" style="background:none; border:none; color:var(--text-secondary); cursor:pointer; padding:4px;" title="Ver Ficha"><i data-lucide="eye" style="width:16px; height:16px;"></i></button>
                        <button class="btn btn-demote-puntero" data-id="${p.id}" style="background:none; border:none; color:var(--danger); cursor:pointer; padding:4px;" title="Quitar Rol de Puntero"><i data-lucide="user-x" style="width:16px; height:16px;"></i></button>
                    </div>
                </td>
            </tr>
        `;
    });

    if (window.lucide) window.lucide.createIcons();

    // Render pagination controls
    punterosPagination.render(list.length);

    // Attach listeners
    tbody.querySelectorAll('.btn-show-votantes').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            const name = btn.getAttribute('data-name');
            handleShowVotantesPunteroModal(id, name);
        });
    });

    tbody.querySelectorAll('.btn-link-votante').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            const name = btn.getAttribute('data-name');
            handleLinkVotantePunteroModal(id, name);
        });
    });

    tbody.querySelectorAll('.btn-view-puntero').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            window.pendingDetailPersonaId = id;
            window.router.navigate('/personas');
        });
    });

    tbody.querySelectorAll('.btn-demote-puntero').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            handleDemotePuntero(id);
        });
    });
}

async function handleDemotePuntero(id) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Quitar Rol de Puntero',
        text: '¿Estás seguro de quitar el rol de puntero político a este ciudadano? Sus votantes a cargo quedarán sin puntero asignado.',
        icon: 'warning',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        showCancelButton: true,
        confirmButtonText: 'Quitar Rol',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--danger)',
        cancelButtonColor: 'var(--border-color)'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                const params = new URLSearchParams();
                params.append('es_puntero', 0);

                const res = await fetch(`${apiBase}/social/personas/${id}/rol-puntero`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });

                const json = await res.json();
                if (json.success) {
                    toast.success('Rol Actualizado', 'El rol de puntero político ha sido revocado.');
                    
                } else {
                    toast.error('Error', json.error || 'No se pudo actualizar el rol.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

async function handlePromotePunteroModal() {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Promover Ciudadano a Puntero',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        width: '600px',
        customClass: {
            popup: 'swal2-overflow-visible',
            htmlContainer: 'swal2-overflow-visible'
        },
        html: `
            <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                <div class="form-group" style="position: relative;">
                    <label class="form-label" style="color: var(--text-secondary); margin-bottom: 6px;">Ciudadano *</label>
                    <div class="input-container">
                        <div class="input-icon">
                            <i data-lucide="search" style="width: 18px; height: 18px;"></i>
                        </div>
                        <input type="text" id="modal-promote-search" class="form-input" placeholder="Buscar por DNI, Nombre o Apellido..." autocomplete="off" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);">
                    </div>
                    <input type="hidden" id="modal-promote-id" value="">
                    <div id="modal-promote-suggestions" class="autocomplete-suggestions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: 9999; max-height: 250px; overflow-y: auto;"></div>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Promover',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'hsl(var(--primary-h), var(--primary-s), var(--primary-l))',
        cancelButtonColor: 'var(--border-color)',
        didOpen: () => {
            if (window.lucide) window.lucide.createIcons();
            const searchInput = document.getElementById('modal-promote-search');
            const suggestionsBox = document.getElementById('modal-promote-suggestions');
            const hiddenInput = document.getElementById('modal-promote-id');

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
                            // Filter out those who are already punteros
                            const eligible = json.data.filter(p => parseInt(p.es_puntero, 10) !== 1);
                            renderSuggestions(eligible);
                        }
                    } catch (err) {
                        console.error('Error fetching citizens for promotion:', err);
                    }
                }, 300);
            });

            function renderSuggestions(filtered) {
                suggestionsBox.innerHTML = '';
                if (filtered.length === 0) {
                    suggestionsBox.innerHTML = `
                        <div style="padding: 10px 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
                            Sin coincidencias (o ya son punteros).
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
                    div.innerHTML = `<strong>${p.apellido}, ${p.nombre}</strong> <span class="suggestion-sub" style="font-size: 11px; margin-left: 8px;">(DNI: ${p.dni})</span>`;
                    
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
            const id = document.getElementById('modal-promote-id').value;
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
                const params = new URLSearchParams();
                params.append('es_puntero', 1);

                const resPromote = await fetch(`${apiBase}/social/personas/${id}/rol-puntero`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });

                const jsonPromote = await resPromote.json();
                if (jsonPromote.success) {
                    toast.success('¡Promovido!', 'El ciudadano ahora es puntero político.');
                    
                } else {
                    toast.error('Error', jsonPromote.error || 'No se pudo promover al ciudadano.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

async function handleLinkVotantePunteroModal(punteroId, punteroName) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: `Asociar Persona a ${punteroName}`,
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        width: '600px',
        customClass: {
            popup: 'swal2-overflow-visible',
            htmlContainer: 'swal2-overflow-visible'
        },
        html: `
            <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
                <div class="form-group" style="position: relative;">
                    <label class="form-label" style="color: var(--text-secondary); margin-bottom: 6px;">Buscar Ciudadano del Padrón *</label>
                    <div class="input-container">
                        <div class="input-icon">
                            <i data-lucide="search" style="width: 18px; height: 18px;"></i>
                        </div>
                        <input type="text" id="modal-link-search" class="form-input" placeholder="Buscar por DNI, Nombre o Apellido..." autocomplete="off" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);">
                    </div>
                    <input type="hidden" id="modal-link-persona-id" value="">
                    <div id="modal-link-suggestions" class="autocomplete-suggestions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: 9999; max-height: 250px; overflow-y: auto;"></div>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Vincular',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--success)',
        cancelButtonColor: 'var(--border-color)',
        didOpen: () => {
            if (window.lucide) window.lucide.createIcons();
            const searchInput = document.getElementById('modal-link-search');
            const suggestionsBox = document.getElementById('modal-link-suggestions');
            const hiddenInput = document.getElementById('modal-link-persona-id');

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
                            const eligible = json.data.filter(p => parseInt(p.id) !== parseInt(punteroId));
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
                    
                    let suffix = '';
                    if (p.puntero_nombre) {
                        suffix = ` <span style="color: var(--warning); font-size: 11px;">(Puntero actual: ${p.puntero_nombre})</span>`;
                    } else if (p.es_puntero == 1) {
                        suffix = ` <span style="color: var(--primary); font-size: 11px;">(Es Puntero)</span>`;
                    }
                    
                    div.innerHTML = `<strong>${p.apellido}, ${p.nombre}</strong> <span class="suggestion-sub" style="font-size: 11px; margin-left: 8px;">(DNI: ${p.dni})</span>${suffix}`;
                    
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

            document.addEventListener('click', (e) => {
                if (e.target !== searchInput && e.target !== suggestionsBox) {
                    suggestionsBox.style.display = 'none';
                }
            });
        },
        preConfirm: () => {
            const personaId = document.getElementById('modal-link-persona-id').value;
            if (!personaId) {
                window.Swal.showValidationMessage('Debes buscar y seleccionar un ciudadano.');
                return false;
            }
            return { personaId };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const { personaId } = result.value;
            try {
                const params = new URLSearchParams();
                params.append('puntero_id', punteroId);

                const res = await fetch(`${apiBase}/social/personas/${personaId}/asignar-puntero`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });

                const json = await res.json();
                if (json.success) {
                    toast.success('Ciudadano Vinculado', `Se ha asignado a cargo del puntero ${punteroName}.`);
                    
                } else {
                    toast.error('Error', json.error || 'No se pudo vincular al ciudadano.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

async function handleShowVotantesPunteroModal(punteroId, punteroName) {
    if (!window.Swal) return;

    try {
        const res = await fetch(`${apiBase}/social/punteros/${punteroId}/votantes`);
        const json = await res.json();

        if (!json.success || !json.data) {
            toast.error('Error', json.error || 'No se pudo obtener la lista de personas a cargo.');
            return;
        }

        const voters = json.data;

        let listHtml = '';
        if (voters.length === 0) {
            listHtml = `<p style="text-align: center; color: var(--text-muted); padding: 20px;">Este puntero no tiene ciudadanos asignados a cargo en este momento.</p>`;
        } else {
            listHtml = `
                <div style="max-height: 350px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: var(--radius-md); background: rgba(0,0,0,0.1);">
                    <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 13px;">
                        <thead>
                            <tr style="border-bottom: 1px solid var(--border-color); background: rgba(255,255,255,0.02); color: var(--text-secondary);">
                                <th style="padding: 10px;">Nombre / DNI</th>
                                <th style="padding: 10px;">Teléfono</th>
                                <th style="padding: 10px; text-align: center; width: 100px;">Acción</th>
                            </tr>
                        </thead>
                        <tbody>
            `;
            voters.forEach(v => {
                const tel = v.telefono || '-';
                listHtml += `
                    <tr style="border-bottom: 1px solid var(--border-color);">
                        <td style="padding: 10px;">
                            <strong>${v.apellido}, ${v.nombre}</strong>
                            <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">DNI: ${v.dni}</div>
                        </td>
                        <td style="padding: 10px; color: var(--text-secondary);">${tel}</td>
                        <td style="padding: 10px; text-align: center;">
                            <button class="btn btn-view btn-unlink-voter" data-voter-id="${v.id}" data-voter-name="${v.nombre} ${v.apellido}" style="padding: 4px 8px; font-size: 11px; background: rgba(239,68,68,0.1); color: var(--danger); border-color: rgba(239,68,68,0.2);" title="Desvincular del Puntero">
                                <i data-lucide="user-minus" style="width: 13px; height: 13px; margin: 0; display: inline-block; vertical-align: middle;"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });
            listHtml += `
                        </tbody>
                    </table>
                </div>
            `;
        }

        window.Swal.fire({
            title: `Personas a cargo de ${punteroName}`,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            width: '650px',
            html: `
                <div style="margin-top: 12px; display: flex; flex-direction: column; gap: 12px;">
                    ${listHtml}
                </div>
            `,
            showConfirmButton: false,
            showCancelButton: true,
            cancelButtonText: 'Cerrar',
            cancelButtonColor: 'var(--border-color)',
            didOpen: () => {
                if (window.lucide) window.lucide.createIcons();

                document.querySelectorAll('.btn-unlink-voter').forEach(btn => {
                    btn.addEventListener('click', async () => {
                        const voterId = btn.getAttribute('data-voter-id');
                        const voterName = btn.getAttribute('data-voter-name');
                        
                        window.Swal.fire({
                            title: '¿Desvincular Ciudadano?',
                            text: `Vas a desvincular a "${voterName}" de la lista a cargo de "${punteroName}".`,
                            icon: 'warning',
                            background: 'var(--bg-card)',
                            color: 'var(--text-primary)',
                            showCancelButton: true,
                            confirmButtonText: 'Sí, desvincular',
                            cancelButtonText: 'Cancelar',
                            confirmButtonColor: 'var(--danger)',
                            cancelButtonColor: 'var(--border-color)'
                        }).then(async (innerResult) => {
                            if (innerResult.isConfirmed) {
                                try {
                                    const params = new URLSearchParams();
                                    params.append('puntero_id', '');

                                    const resUnlink = await fetch(`${apiBase}/social/personas/${voterId}/asignar-puntero`, {
                                        method: 'POST',
                                        headers: {
                                            'Content-Type': 'application/x-www-form-urlencoded',
                                            'X-Requested-With': 'XMLHttpRequest'
                                        },
                                        body: params
                                    });

                                    const jsonUnlink = await resUnlink.json();
                                    if (jsonUnlink.success) {
                                        toast.success('Desvinculado', 'Ciudadano desvinculado con éxito.');
                                        
                                        handleShowVotantesPunteroModal(punteroId, punteroName);
                                    } else {
                                        toast.error('Error', jsonUnlink.error || 'No se pudo desvincular al ciudadano.');
                                    }
                                } catch (err) {
                                    console.error(err);
                                    toast.error('Error de red', 'No se pudo procesar la solicitud.');
                                }
                            } else {
                                handleShowVotantesPunteroModal(punteroId, punteroName);
                            }
                        });
                    });
                });
            }
        });

    } catch (err) {
        console.error(err);
        toast.error('Error', 'No se pudo procesar la solicitud.');
    }
}
