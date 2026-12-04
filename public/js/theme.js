/**
 * CRM Territorial - Theme Manager
 * Maneja la lógica de cambio entre modo claro y oscuro, y persiste la preferencia.
 */

class ThemeManager {
    constructor() {
        this.themeKey = 'crm_theme_preference';
        this.toggleBtnId = 'theme-toggle-btn';
        this.loginLocked = false;
        this.init();
    }

    getPreferredTheme() {
        const savedTheme = localStorage.getItem(this.themeKey);
        if (savedTheme) return savedTheme;
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
            return 'light';
        }
        return 'dark';
    }

    init() {
        // 1. Determinar el tema inicial (forzar claro si estamos en /login)
        const isLoginPath = window.location.pathname.endsWith('/login');
        if (isLoginPath) {
            this.applyThemeDom('light');
            this.loginLocked = true;
        } else {
            this.setTheme(this.getPreferredTheme());
        }

        // 2. Esperar a que el DOM esté listo para inyectar el botón
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.injectToggleButton());
        } else {
            this.injectToggleButton();
        }
    }

    applyThemeDom(theme) {
        if (theme === 'light') {
            document.documentElement.setAttribute('data-theme', 'light');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
        this.currentTheme = theme;
    }

    setTheme(theme) {
        this.applyThemeDom(theme);
        localStorage.setItem(this.themeKey, theme);
        this.updateButtonIcon();
    }

    setLoginLock(locked) {
        this.loginLocked = Boolean(locked);
        const btn = document.getElementById(this.toggleBtnId);
        if (this.loginLocked) {
            this.applyThemeDom('light');
            if (btn) btn.style.display = 'none';
        } else {
            this.applyThemeDom(this.getPreferredTheme());
            this.updateButtonIcon();
            if (btn) btn.style.display = 'flex';
        }
    }

    toggleTheme() {
        const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.setTheme(newTheme);
    }

    injectToggleButton() {
        if (document.getElementById(this.toggleBtnId)) return;

        const btn = document.createElement('button');
        btn.id = this.toggleBtnId;
        btn.className = 'theme-toggle-btn';
        btn.setAttribute('aria-label', 'Alternar tema');
        btn.title = 'Alternar modo Claro / Oscuro';
        
        // Estilos del botón flotante
        Object.assign(btn.style, {
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            boxShadow: 'var(--glass-shadow)',
            display: this.loginLocked ? 'none' : 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            zIndex: '9999',
            transition: 'all var(--transition-fast)'
        });

        btn.addEventListener('mouseenter', () => {
            btn.style.transform = 'scale(1.1)';
            btn.style.backgroundColor = 'var(--primary-soft)';
            btn.style.color = 'var(--primary)';
        });
        btn.addEventListener('mouseleave', () => {
            btn.style.transform = 'scale(1)';
            btn.style.backgroundColor = 'var(--bg-card)';
            btn.style.color = 'var(--text-primary)';
        });

        btn.addEventListener('click', () => this.toggleTheme());

        document.body.appendChild(btn);
        
        // Inicializar el ícono
        this.updateButtonIcon();
    }

    updateButtonIcon() {
        const btn = document.getElementById(this.toggleBtnId);
        if (!btn) return;
        
        // Usar Lucide icon
        const iconName = this.currentTheme === 'light' ? 'moon' : 'sun';
        btn.innerHTML = `<i data-lucide="${iconName}"></i>`;
        
        // Refresh icons if lucide is available
        if (window.lucide && window.lucide.createIcons) {
            window.lucide.createIcons();
        }
    }
}

// Inicializar e instanciar
window.themeManager = new ThemeManager();
