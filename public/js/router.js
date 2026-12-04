/* PREMIUM SPA ROUTER - HISTORY API */

import { store } from './store.js';
import { toast } from './components/toast.js';

const routes = {
    '/login': { view: 'login', title: 'Iniciar Sesión - CRM Territorial', requiresAuth: false },
    '/inicio': { view: 'inicio', title: 'Inicio - CRM Territorial', requiresAuth: true },
    '/dashboard': { view: 'dashboard', title: 'Dashboard - CRM Territorial', requiresAuth: true },
    '/territorio': { view: 'territorio', title: 'Gestión Territorial - CRM Territorial', requiresAuth: true, permission: 'personas.ver', plan: 2 },
    '/personas': { view: 'personas', title: 'Ficha del Ciudadano - CRM Territorial', requiresAuth: true, permission: 'personas.ver' },
    '/gestiones': { view: 'gestiones', title: 'Gestión de Asistencia - CRM Territorial', requiresAuth: true, permission: 'gestiones.ver' },
    '/gestion-detalle': { view: 'gestion-detalle', title: 'Detalle de Gestión - CRM Territorial', requiresAuth: true, permission: 'gestiones.ver' },
    '/usuarios': { view: 'configuracion', title: 'Administración de Usuarios - CRM Territorial', requiresAuth: true, permission: 'usuarios.ver' },
    '/habitantes': { view: 'habitantes', title: 'Importación de Padrón - CRM Territorial', requiresAuth: true, superadminOnly: true },
    '/configuracion': { view: 'configuracion', title: 'Configuración - CRM Territorial', requiresAuth: true, permission: 'personas.ver' },
    '/agenda': { view: 'agenda', title: 'Agenda y Actividades - CRM Territorial', requiresAuth: true },
    '/encuestas': { view: 'encuestas', title: 'Encuestas y Sondeos - CRM Territorial', requiresAuth: true, permission: 'personas.ver' },
    '/campanas': { view: 'campanas', title: 'Gestión de Campañas - CRM Territorial', requiresAuth: true, permission: 'personas.ver' },
    '/punteros': { view: 'punteros', title: 'Punteros Políticos - CRM Territorial', requiresAuth: true, permission: 'personas.ver' },
    '/puntero-detalle': { view: 'puntero-detalle', title: 'Detalle de Puntero - CRM Territorial', requiresAuth: true, permission: 'personas.ver' },
    '/responder-encuesta': { view: 'responder-encuesta', title: 'Responder Encuesta - CRM Territorial', requiresAuth: false },
    '/superadmin': { view: 'superadmin', title: 'Superadministración - CRM Territorial', requiresAuth: true, superadminOnly: true }
};

// Calculate basePath dynamically based on current deployment
const basePath = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public' 
    : '';

const apiBase = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public/api' 
    : '/api';

class Router {
    constructor() {
        this.appRoot = null;
        this.currentView = null;
    }

    init() {
        this.appRoot = document.getElementById('app');
        
        // Listen to navigation popstate (browser back/forward)
        window.addEventListener('popstate', () => this.handleRouting());

        // Global click interceptor for SPA navigation
        document.addEventListener('click', e => {
            const link = e.target.closest('[data-link]');
            if (link) {
                e.preventDefault();
                const targetPath = link.getAttribute('href');
                this.navigate(targetPath);
            }
        });

        // Initialize state changes trigger routing
        store.subscribe(() => {
            // Re-evaluate current path on auth state changes
            this.handleRouting(true);
        });

        // Trigger first routing
        this.handleRouting();
    }

    // Programmatic navigation
    navigate(url) {
        const fullUrl = basePath + url;
        window.history.pushState(null, null, fullUrl);
        this.handleRouting();
    }

    async handleRouting(isStateUpdate = false) {
        let rawPath = window.location.pathname;

        // Strip subfolder basePath if present
        if (basePath && rawPath.startsWith(basePath)) {
            rawPath = rawPath.substring(basePath.length);
        }

        // Normalize trailing slash and empty paths
        let path = rawPath.endsWith('/') && rawPath.length > 1 ? rawPath.slice(0, -1) : rawPath;
        if (!path || path === '') {
            path = '/';
        }

        const authState = store.getState();

        // Handle root redirect to inicio or superadmin
        if (path === '/') {
            if (authState.isAuthenticated) {
                const isSuperAdmin = parseInt(authState.user.rol_id) === 1;
                this.navigate(isSuperAdmin ? '/superadmin' : '/inicio');
            } else {
                this.navigate('/login');
            }
            return;
        }

        const route = routes[path];
        
        // Handle 404 Route
        if (!route) {
            this.renderNotFound();
            return;
        }

        // 1. Route Guard: Requires Auth but User is NOT Logged In
        if (route.requiresAuth && !authState.isAuthenticated) {
            // Prevent endless redirection loop if they are already on /login
            if (path !== '/login') {
                this.navigate('/login');
            }
            return;
        }

        // 2. Route Guard: User IS Logged In but trying to visit Login Page
        if (path === '/login' && authState.isAuthenticated) {
            const isSuperAdmin = parseInt(authState.user.rol_id) === 1;
            this.navigate(isSuperAdmin ? '/superadmin' : '/inicio');
            return;
        }

        // 3. Force Password Change Guard
        if (authState.isAuthenticated && parseInt(authState.user.debe_cambiar_password) === 1) {
            this.renderForcePasswordChange();
            return;
        }

        // 4. Role/Permission Guard
        if (route.requiresAuth) {
            const isSuperAdmin = parseInt(authState.user.rol_id) === 1;
            
            if (isSuperAdmin) {
                // SuperAdmin is strictly confined to /superadmin (no tenant operations)
                if (!route.superadminOnly) {
                    this.navigate('/superadmin');
                    return;
                }
            } else {
                // Regular users cannot access /superadmin
                if (route.superadminOnly) {
                    this.navigate('/inicio');
                    return;
                }
                // Check permissions
                if (route.permission && (!authState.user.permisos || !authState.user.permisos.includes(route.permission))) {
                    this.navigate('/inicio');
                    return;
                }
                // Check plan requirement
                if (route.plan && (authState.user.plan_id ?? 1) < route.plan) {
                    this.renderUpgradePrompt(route);
                    return;
                }
            }
        }

        // Don't re-render if it's just a general state update and we're already on the correct view
        if (isStateUpdate && this.currentView === route.view) {
            return;
        }

        document.title = route.title;
        this.currentView = route.view;

        await this.renderView(route.view);
    }

    async renderView(viewName) {
        this.appRoot.classList.remove('view-enter');
        
        this.appRoot.innerHTML = `
            <div class="initial-loader">
                <div class="loader-spinner"></div>
                <p>Cargando vista...</p>
            </div>
        `;

        try {
            if (window.themeManager && typeof window.themeManager.setLoginLock === 'function') {
                window.themeManager.setLoginLock(viewName === 'login');
            }

            // Lazy load the ES module for the specific view with cache-busting
            const module = await import(`./views/${viewName}.js?v=${new Date().getTime()}`);
            await module.render(this.appRoot);

            // Filter sidebar links based on permissions
            this.filterSidebarLinks();

            // Set up sidebar collapsing and state
            this.setupSidebar();

            // Force reflow and apply fade/slide transition class
            void this.appRoot.offsetWidth;
            this.appRoot.classList.add('view-enter');

            // Highlight active navigation menu link dynamically
            this.updateActiveSidebarLink(viewName);
        } catch (error) {
            console.error(`Error loading view ${viewName}:`, error);
            this.appRoot.innerHTML = `
                <div style="padding: 40px; text-align: center; color: var(--danger);">
                    <i data-lucide="alert-triangle" style="width: 48px; height: 48px; margin-bottom: 16px;"></i>
                    <h2 style="font-family: 'Outfit'; margin-bottom: 8px;">Error de Carga</h2>
                    <p style="color: var(--text-secondary);">No pudimos inicializar la pantalla. Verificá tu conexión.</p>
                </div>
            `;
            if (window.lucide) window.lucide.createIcons();
        }
    }

    updateActiveSidebarLink(viewName) {
        const links = this.appRoot.querySelectorAll('.sidebar nav a');
        links.forEach(link => {
            const href = link.getAttribute('href');
            // Support subfolder deployments under XAMPP and absolute links
            const pathMatch = href === `/${viewName}` || 
                              href === `/crm_territorial/public/${viewName}` ||
                              (viewName === 'inicio' && (href === '/' || href === '/inicio' || href === '/crm_territorial/public')) ||
                              (viewName === 'superadmin' && href === '/superadmin');
            
            if (pathMatch) {
                link.classList.add('active');
                link.style.background = '';
                link.style.color = '';
                link.style.borderColor = '';
            } else {
                link.classList.remove('active');
            }
        });
    }

    filterSidebarLinks() {
        const { user } = store.getState();
        if (!user) return;

        const links = this.appRoot.querySelectorAll('.sidebar nav a');
        links.forEach(link => {
            let href = link.getAttribute('href');
            // Strip basePath if present
            if (basePath && href.startsWith(basePath)) {
                href = href.substring(basePath.length);
            }
            if (href === '') href = '/';

            // Find route in routes mapping
            const route = routes[href];
            if (route) {
                const isSuperAdmin = parseInt(user.rol_id) === 1;

                if (isSuperAdmin) {
                    // SuperAdmin only sees /superadmin
                    if (href !== '/superadmin') {
                        link.style.display = 'none';
                    }
                } else {
                    // Regular users don't see /superadmin
                    if (route.superadminOnly) {
                        link.style.display = 'none';
                    } else if (route.permission && (!user.permisos || !user.permisos.includes(route.permission))) {
                        link.style.display = 'none';
                    } else if (route.plan && (user.plan_id ?? 1) < route.plan) {
                        // Show locked icon instead of hiding — user knows the feature exists
                        link.style.opacity = '0.45';
                        link.style.cursor = 'not-allowed';
                        link.style.pointerEvents = 'none';
                        const lockIcon = document.createElement('i');
                        lockIcon.setAttribute('data-lucide', 'lock');
                        lockIcon.style.cssText = 'width:12px;height:12px;margin-left:auto;flex-shrink:0;';
                        link.appendChild(lockIcon);
                        if (window.lucide) window.lucide.createIcons({ node: link });
                    }
                }
            }
        });
    }

    setupSidebar() {
        const sidebar = this.appRoot.querySelector('.sidebar');
        if (!sidebar) return;

        // Apply collapsed class if saved in localStorage
        const isCollapsed = localStorage.getItem('sidebar-collapsed') === 'true';
        if (isCollapsed) {
            sidebar.classList.add('collapsed');
        }

        // Add toggle button to sidebar if not exists
        let toggleBtn = sidebar.querySelector('#sidebar-toggle');
        if (!toggleBtn) {
            const brandLogo = sidebar.querySelector('.brand-logo');
            if (brandLogo) {
                // Let's create a wrapper container for brand logo and toggle button
                const headerWrapper = document.createElement('div');
                headerWrapper.style.cssText = 'display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; width: 100%; gap: 12px;';
                
                brandLogo.parentNode.insertBefore(headerWrapper, brandLogo);
                headerWrapper.appendChild(brandLogo);
                brandLogo.style.marginBottom = '0'; // reset margin
                
                toggleBtn = document.createElement('button');
                toggleBtn.id = 'sidebar-toggle';
                toggleBtn.className = 'btn btn-icon';
                toggleBtn.style.cssText = 'background: transparent; border: none; color: var(--text-muted); cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center;';
                toggleBtn.innerHTML = `<i data-lucide="${isCollapsed ? 'chevron-right' : 'chevron-left'}" style="width: 20px; height: 20px;"></i>`;
                
                headerWrapper.appendChild(toggleBtn);
            }
        }

        if (toggleBtn) {
            toggleBtn.onclick = (e) => {
                e.preventDefault();
                const nowCollapsed = !sidebar.classList.contains('collapsed');
                if (nowCollapsed) {
                    sidebar.classList.add('collapsed');
                    localStorage.setItem('sidebar-collapsed', 'true');
                    toggleBtn.innerHTML = `<i data-lucide="chevron-right" style="width: 20px; height: 20px;"></i>`;
                } else {
                    sidebar.classList.remove('collapsed');
                    localStorage.setItem('sidebar-collapsed', 'false');
                    toggleBtn.innerHTML = `<i data-lucide="chevron-left" style="width: 20px; height: 20px;"></i>`;
                }
                if (window.lucide) window.lucide.createIcons({ node: toggleBtn });
            };
        }
        
        if (window.lucide) window.lucide.createIcons({ node: sidebar });
    }

    renderForcePasswordChange() {
        document.title = "Cambiar Contraseña - CRM Territorial";
        this.currentView = "force-password-change";
        
        this.appRoot.innerHTML = `
            <div class="login-wrapper">
                <div class="glow-orb orb-1" style="background: radial-gradient(circle, rgba(245,158,11,0.15) 0%, rgba(0,0,0,0) 70%);"></div>
                <div class="glow-orb orb-2"></div>

                <div class="login-container" style="max-width: 450px;">
                    <div class="login-header">
                        <div class="brand-logo" style="background: rgba(245, 158, 11, 0.15); color: var(--warning);">
                            <i data-lucide="shield-alert"></i>
                        </div>
                        <h1 class="login-title" style="font-size: 28px; margin-top: 12px;">Actualizar Contraseña</h1>
                        <p class="login-subtitle">Por seguridad, debés cambiar la contraseña predeterminada antes de continuar.</p>
                    </div>

                    <div class="glass-card">
                        <form id="force-password-form">
                            <div class="form-group">
                                <label for="new-password" class="form-label">Nueva Contraseña</label>
                                <div class="input-container">
                                    <input 
                                        type="password" 
                                        id="new-password" 
                                        class="form-input" 
                                        placeholder="Mínimo 6 caracteres" 
                                        required 
                                        minlength="6"
                                        autocomplete="new-password"
                                    >
                                    <span class="input-icon">
                                        <i data-lucide="lock"></i>
                                    </span>
                                </div>
                            </div>

                            <div class="form-group" style="margin-bottom: 24px;">
                                <label for="confirm-password" class="form-label">Confirmar Contraseña</label>
                                <div class="input-container">
                                    <input 
                                        type="password" 
                                        id="confirm-password" 
                                        class="form-input" 
                                        placeholder="Repetir nueva contraseña" 
                                        required 
                                        minlength="6"
                                        autocomplete="new-password"
                                    >
                                    <span class="input-icon">
                                        <i data-lucide="shield-check"></i>
                                    </span>
                                </div>
                            </div>

                            <div style="display: flex; gap: 12px;">
                                <button type="button" id="force-logout-btn" class="btn btn-outline" style="flex: 1; justify-content: center;">
                                    <i data-lucide="log-out"></i>
                                    <span>Salir</span>
                                </button>
                                <button type="submit" id="force-password-submit" class="btn btn-primary ripple-btn" style="flex: 2; justify-content: center;">
                                    <span>Actualizar</span>
                                    <i data-lucide="check"></i>
                                </button>
                            </div>
                        </form>
                    </div>

                    <div class="login-footer">
                        <p>&copy; ${new Date().getFullYear()} CRM Territorial. Todos los derechos reservados.</p>
                    </div>
                </div>
            </div>
        `;

        if (window.lucide) {
            window.lucide.createIcons({
                attrs: {
                    style: 'width: 18px; height: 18px;'
                }
            });
        }

        // Event Listeners
        const form = document.getElementById('force-password-form');
        const logoutBtn = document.getElementById('force-logout-btn');
        const submitBtn = document.getElementById('force-password-submit');

        logoutBtn.addEventListener('click', async () => {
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

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const password = document.getElementById('new-password').value;
            const confirm = document.getElementById('confirm-password').value;

            if (password !== confirm) {
                toast.error('Error', 'Las contraseñas no coinciden.');
                return;
            }

            if (password.length < 6) {
                toast.error('Error', 'La contraseña debe tener al menos 6 caracteres.');
                return;
            }

            submitBtn.disabled = true;
            submitBtn.innerHTML = `<div class="btn-spinner"></div> Actualizando...`;

            try {
                const params = new URLSearchParams();
                params.append('password', password);

                const response = await fetch(`${apiBase}/auth/change-password`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });

                const data = await response.json();

                if (data.success) {
                    toast.success('¡�?xito!', 'Tu contraseña ha sido actualizada.');
                    
                    // Update user state in store: set debe_cambiar_password = 0
                    const { user } = store.getState();
                    store.setUser({
                        ...user,
                        debe_cambiar_password: 0
                    });
                } else {
                    toast.error('Error', data.error || 'No se pudo cambiar la contraseña.');
                    resetSubmitButton();
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red al intentar actualizar la contraseña.');
                resetSubmitButton();
            }
        });

        function resetSubmitButton() {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `<span>Actualizar</span> <i data-lucide="check"></i>`;
            if (window.lucide) {
                window.lucide.createIcons({
                    attrs: { style: 'width: 18px; height: 18px;' },
                    node: submitBtn
                });
            }
        }
    }

    renderUpgradePrompt(route) {
        document.title = 'Upgrade Requerido - CRM Territorial';
        this.currentView = 'upgrade-prompt';

        const planNames = { 1: 'Starter', 2: 'Profesional', 3: 'Elite' };
        const requiredPlan = planNames[route.plan] ?? `Plan ${route.plan}`;

        this.appRoot.innerHTML = `
            <div style="height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px;">
                <div style="background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.25);border-radius:50%;width:80px;height:80px;display:flex;align-items:center;justify-content:center;margin-bottom:24px;">
                    <i data-lucide="lock" style="width:36px;height:36px;color:var(--warning);"></i>
                </div>
                <h1 style="font-family:'Outfit';font-size:28px;font-weight:700;margin-bottom:10px;">Función no disponible en tu plan</h1>
                <p style="color:var(--text-secondary);max-width:420px;line-height:1.6;margin-bottom:8px;">
                    Esta sección requiere el plan <strong style="color:var(--warning);">${requiredPlan}</strong> o superior.
                    Contactá al administrador de tu organización para actualizar tu suscripción.
                </p>
                <p style="color:var(--text-muted);font-size:13px;margin-bottom:28px;">
                    Podés ver la comparativa de planes en <strong>Configuración → Avanzado</strong>.
                </p>
                <div style="display:flex;gap:12px;">
                    <a href="/inicio" data-link class="btn btn-outline">Volver al Inicio</a>
                    <a href="/configuracion" data-link class="btn btn-primary">
                        <i data-lucide="sparkles" style="width:16px;height:16px;"></i>
                        <span>Ver Planes</span>
                    </a>
                </div>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
    }

    renderNotFound() {
        document.title = "404 - No Encontrado";
        this.appRoot.innerHTML = `
            <div style="height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px;">
                <i data-lucide="help-circle" style="width: 64px; height: 64px; color: var(--primary); margin-bottom: 24px;"></i>
                <h1 style="font-size: 36px; margin-bottom: 12px;">Página no encontrada</h1>
                <p style="color: var(--text-secondary); margin-bottom: 24px;">La ruta que intentás visitar no existe.</p>
                <a href="/dashboard" data-link class="btn btn-primary">Volver al Dashboard</a>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
    }
}

export const router = new Router();
