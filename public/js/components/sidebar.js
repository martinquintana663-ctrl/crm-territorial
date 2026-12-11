/* REUSABLE NAVIGATION SIDEBAR COMPONENT - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from './toast.js';
import { apiBase } from '../config.js';

const TENANT_NAV_ITEMS = [
    { href: '/inicio', icon: 'home', label: 'Inicio' },
    { href: '/dashboard', icon: 'layout-dashboard', label: 'Dashboard / Métricas' },
    { href: '/territorio', icon: 'map', label: 'Territorio', permission: 'personas.ver', plan: 2 },
    { href: '/personas', icon: 'users', label: 'Personas', permission: 'personas.ver' },
    { href: '/habitantes', icon: 'file-spreadsheet', label: 'Habitantes (Padrón)', superadminOnly: true },
    { href: '/punteros', icon: 'shield', label: 'Punteros Políticos', permission: 'personas.ver' },
    { href: '/gestiones', icon: 'activity', label: 'Gestiones', permission: 'gestiones.ver' },
    { href: '/configuracion', icon: 'sliders', label: 'Configuración', permission: 'personas.ver' },
    { href: '/agenda', icon: 'calendar', label: 'Agenda y Actividades', permission: 'agenda.ver' },
    { href: '/encuestas', icon: 'bar-chart-3', label: 'Encuestas y Sondeos', permission: 'encuestas.ver' },
    { href: '/campanas', icon: 'flag', label: 'Campañas Políticas', permission: 'campanas.ver' }
];

const SUPERADMIN_NAV_ITEMS = [
    { href: '/superadmin', icon: 'building-2', label: 'Organizaciones' }
];

const VIEW_TO_NAV_HREF = {
    'puntero-detalle': '/punteros',
    'gestion-detalle': '/gestiones',
    'usuarios': '/configuracion'
};

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getVisibleNavItems(mode, user) {
    if (mode === 'superadmin') {
        return SUPERADMIN_NAV_ITEMS.map(item => ({ ...item, locked: false }));
    }

    const isSuperAdmin = parseInt(user?.rol_id, 10) === 1;
    const permisos = Array.isArray(user?.permisos) ? user.permisos : [];
    const userPlan = user?.plan_id ?? 1;

    return TENANT_NAV_ITEMS.reduce((acc, item) => {
        if (isSuperAdmin) {
            if (item.href !== '/superadmin') return acc;
        } else {
            if (item.superadminOnly) return acc;
            if (item.permission && !permisos.includes(item.permission)) return acc;
        }

        const locked = Boolean(item.plan && userPlan < item.plan);
        acc.push({ ...item, locked });
        return acc;
    }, []);
}

export function renderSidebarMarkup(mode, user) {
    const isCollapsed = localStorage.getItem('sidebar-collapsed') === 'true';
    const isSuperAdminMode = mode === 'superadmin';

    const homeHref = isSuperAdminMode ? '/superadmin' : '/inicio';
    const homeAriaLabel = isSuperAdminMode ? 'Ir al panel de Superadministración' : 'Ir al inicio';
    const brandIcon = isSuperAdminMode
        ? '<i data-lucide="shield-check" class="sidebar-brand-icon--warning"></i>'
        : '<i data-lucide="globe"></i>';

    const orgTitle = isSuperAdminMode ? 'SaaS Global Panel' : (user?.organizacion || 'CRM Territorial');
    const orgSubIcon = isSuperAdminMode ? 'globe' : 'map-pin';
    const orgSubText = isSuperAdminMode ? 'SuperAdministrador' : (user?.sede || 'Sede Central');

    const fullName = [user?.nombre, user?.apellido].filter(Boolean).join(' ') || 'Usuario';
    const roleLabel = user?.rol || '';

    const navItems = getVisibleNavItems(mode, user);
    const navHtml = navItems.map(item => {
        const lockedClass = item.locked ? ' is-locked' : '';
        const lockIcon = item.locked
            ? '<i data-lucide="lock" class="nav-lock-icon" aria-hidden="true"></i>'
            : '';
        const attrs = item.locked
            ? `aria-disabled="true" tabindex="-1"`
            : `data-link`;

        return `
            <a href="${item.href}" ${attrs} class="btn sidebar-nav-link${lockedClass}" title="${escapeHtml(item.label)}" aria-label="${escapeHtml(item.label)}">
                <i data-lucide="${item.icon}"></i>
                <span>${escapeHtml(item.label)}</span>
                ${lockIcon}
            </a>
        `;
    }).join('');

    const toggleLabel = isCollapsed ? 'Expandir menú' : 'Colapsar menú';
    const toggleIcon = isCollapsed ? 'chevron-right' : 'chevron-left';

    return `
        <aside class="sidebar${isCollapsed ? ' collapsed' : ''}" aria-label="Navegación principal">
            <div class="sidebar-header">
                <a href="${homeHref}" data-link class="brand-logo sidebar-brand" title="${escapeHtml(homeAriaLabel)}" aria-label="${escapeHtml(homeAriaLabel)}">
                    ${brandIcon}
                </a>
                <button
                    type="button"
                    id="sidebar-toggle"
                    class="sidebar-toggle-btn"
                    aria-expanded="${!isCollapsed}"
                    aria-controls="sidebar-nav"
                    aria-label="${toggleLabel}"
                    title="${toggleLabel}"
                >
                    <i data-lucide="${toggleIcon}"></i>
                </button>
            </div>

            <div class="sidebar-org">
                <h3 class="sidebar-org-title">${escapeHtml(orgTitle)}</h3>
                <p class="sidebar-org-sub">
                    <i data-lucide="${orgSubIcon}"></i>
                    <span>${escapeHtml(orgSubText)}</span>
                </p>
            </div>

            <nav id="sidebar-nav" class="sidebar-nav" aria-label="Menú principal">
                ${navHtml}
            </nav>

            <div class="sidebar-footer">
                <div class="sidebar-user">
                    <div class="sidebar-user-name">${escapeHtml(fullName)}</div>
                    <div class="sidebar-user-role">${escapeHtml(roleLabel)}</div>
                </div>
                <button
                    type="button"
                    id="logout-btn"
                    class="sidebar-logout-btn"
                    title="Cerrar Sesión"
                    aria-label="Cerrar sesión"
                >
                    <i data-lucide="log-out"></i>
                </button>
            </div>
        </aside>
    `;
}

async function handleLogout(button) {
    if (button) button.disabled = true;
    try {
        const response = await fetch(`${apiBase}/auth/logout`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            }
        });

        const data = await response.json();

        if (data.success) {
            toast.success('Sesión Cerrada', 'Hasta luego.');
            store.clearUser({ clearOffline: true });
        } else {
            toast.error('Error', 'Ocurrió un error al cerrar la sesión.');
            if (button) button.disabled = false;
        }
    } catch (error) {
        console.error('Logout error:', error);
        toast.error('Error de conexión', 'No pudimos cerrar la sesión.');
        if (button) button.disabled = false;
    }
}

export function bindSidebarEvents(sidebarEl) {
    if (!sidebarEl) return;

    const toggleBtn = sidebarEl.querySelector('#sidebar-toggle');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const nowCollapsed = sidebarEl.classList.toggle('collapsed');
            localStorage.setItem('sidebar-collapsed', nowCollapsed ? 'true' : 'false');

            const label = nowCollapsed ? 'Expandir menú' : 'Colapsar menú';
            toggleBtn.setAttribute('aria-expanded', String(!nowCollapsed));
            toggleBtn.setAttribute('aria-label', label);
            toggleBtn.setAttribute('title', label);
            toggleBtn.innerHTML = `<i data-lucide="${nowCollapsed ? 'chevron-right' : 'chevron-left'}"></i>`;

            if (window.lucide) {
                window.lucide.createIcons({ node: toggleBtn });
            }
        });
    }

    const logoutBtn = sidebarEl.querySelector('#logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout(logoutBtn);
        });
    }

    if (window.lucide) {
        window.lucide.createIcons({ node: sidebarEl });
    }
}

export function updateSidebarActive(sidebarEl, viewName) {
    if (!sidebarEl) return;

    const targetHref = VIEW_TO_NAV_HREF[viewName] || `/${viewName}`;
    const links = sidebarEl.querySelectorAll('.sidebar-nav a');

    links.forEach(link => {
        const href = link.getAttribute('href');
        const isActive = href === targetHref;
        link.classList.toggle('active', isActive);
        if (isActive) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    });
}
