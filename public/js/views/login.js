/* LOGIN VIEW CONTROLLER */

import { store } from '../store.js';
import { toast } from '../components/toast.js';
import { router } from '../router.js';
import { ensureStylesheet } from '../components/styles.js';

import { apiBase } from '../config.js';

export async function render(container) {
    // Force light mode exclusively on login without overwriting user's saved theme
    if (window.themeManager && typeof window.themeManager.setLoginLock === 'function') {
        window.themeManager.setLoginLock(true);
    } else {
        document.documentElement.setAttribute('data-theme', 'light');
        const toggleBtn = document.getElementById('theme-toggle-btn');
        if (toggleBtn) toggleBtn.style.display = 'none';
    }

    await Promise.all([
        ensureStylesheet('components.css?v=5'),
        ensureStylesheet('views.css?v=7')
    ]);

    container.innerHTML = `
        <div class="login-wrapper">
            <!-- Decorative Glowing Orbs -->
            <div class="glow-orb orb-1"></div>
            <div class="glow-orb orb-2"></div>

            <div class="login-container">
                <div class="login-header">
                    <div class="brand-logo">
                        <i data-lucide="globe"></i>
                    </div>
                    <h1 class="login-title">CRM Territorial</h1>
                    <p class="login-subtitle">Gestión Social Multi-Organización</p>
                </div>

                <div class="glass-card">
                    <form id="login-form">
                        <div class="form-group">
                            <label for="email" class="form-label">Correo Electrónico</label>
                            <div class="input-container">
                                <input 
                                    type="email" 
                                    id="email" 
                                    class="form-input" 
                                    placeholder="admin@esperanza.org" 
                                    required 
                                    autocomplete="username"
                                >
                                <span class="input-icon">
                                    <i data-lucide="mail"></i>
                                </span>
                            </div>
                        </div>

                        <div class="form-group" style="margin-bottom: 24px;">
                            <label for="password" class="form-label">Contraseña</label>
                            <div class="input-container">
                                <input 
                                    type="password" 
                                    id="password" 
                                    class="form-input has-toggle" 
                                    placeholder="••••••••" 
                                    required 
                                    autocomplete="current-password"
                                >
                                <span class="input-icon">
                                    <i data-lucide="lock"></i>
                                </span>
                                <button
                                    type="button"
                                    id="toggle-password"
                                    class="input-toggle-btn"
                                    aria-label="Mostrar contraseña"
                                    title="Mostrar contraseña"
                                >
                                    <i data-lucide="eye"></i>
                                </button>
                            </div>
                        </div>

                        <button type="submit" id="login-submit" class="btn btn-primary btn-block ripple-btn">
                            <span>Ingresar al Sistema</span>
                            <i data-lucide="log-in"></i>
                        </button>
                    </form>
                </div>

                <div class="login-footer">
                    <p>&copy; ${new Date().getFullYear()} CRM Territorial. Todos los derechos reservados.</p>
                </div>
            </div>
        </div>
    `;

    // Process Lucide Icons
    if (window.lucide) {
        window.lucide.createIcons({
            attrs: {
                style: 'width: 18px; height: 18px;'
            }
        });
    }

    // Attach submit listener
    const form = document.getElementById('login-form');
    const submitBtn = document.getElementById('login-submit');
    const passwordInput = document.getElementById('password');
    const togglePasswordBtn = document.getElementById('toggle-password');

    if (togglePasswordBtn && passwordInput) {
        togglePasswordBtn.addEventListener('click', () => {
            const isHidden = passwordInput.type === 'password';
            passwordInput.type = isHidden ? 'text' : 'password';
            const label = isHidden ? 'Ocultar contraseña' : 'Mostrar contraseña';
            togglePasswordBtn.setAttribute('aria-label', label);
            togglePasswordBtn.setAttribute('title', label);
            togglePasswordBtn.innerHTML = `<i data-lucide="${isHidden ? 'eye-off' : 'eye'}"></i>`;
            if (window.lucide) {
                window.lucide.createIcons({
                    attrs: { style: 'width: 18px; height: 18px;' },
                    node: togglePasswordBtn
                });
            }
        });
    }

    form.addEventListener('submit', async e => {
        e.preventDefault();

        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;

        // Visual Loading State
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
            <div class="btn-spinner"></div>
            <span>Validando...</span>
        `;

        try {
            const response = await fetch(`${apiBase}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (data.success) {
                toast.success('¡Bienvenido!', `Hola ${data.user.nombre}, has ingresado con éxito.`);

                // Restore user's preferred theme and re-enable theme toggle after login
                if (window.themeManager && typeof window.themeManager.setLoginLock === 'function') {
                    window.themeManager.setLoginLock(false);
                } else {
                    const saved = localStorage.getItem('crm_theme_preference');
                    const fallbackTheme = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
                    if (fallbackTheme === 'light') {
                        document.documentElement.setAttribute('data-theme', 'light');
                    } else {
                        document.documentElement.removeAttribute('data-theme');
                    }
                    const toggleBtn = document.getElementById('theme-toggle-btn');
                    if (toggleBtn) toggleBtn.style.display = 'flex';
                }

                // Update Global State
                store.setCsrfToken(data.csrf_token || null);
                store.setUser(data.user);
            } else {
                toast.error('Error de Acceso', data.error || 'Credenciales inválidas.');
                resetButton();
            }
        } catch (error) {
            console.error('Login request error:', error);
            toast.error('Error del Servidor', 'No pudimos conectarnos al servidor. Reintentá en unos momentos.');
            resetButton();
        }
    });

    function resetButton() {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `
            <span>Ingresar al Sistema</span>
            <i data-lucide="log-in"></i>
        `;
        if (window.lucide) {
            window.lucide.createIcons({
                attrs: { style: 'width: 18px; height: 18px;' },
                node: submitBtn
            });
        }
    }
}
