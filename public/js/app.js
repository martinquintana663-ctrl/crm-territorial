/* MAIN FRONTEND BOOTSTRAPPER */

import { store } from './store.js';
import { router } from './router.js';
import { apiBase } from './config.js';

window.router = router;

// Global fetch wrapper for API calls:
// 1. Automatically attaches X-CSRF-Token & X-Requested-With on mutating calls to apiBase
// 2. Intercepts HTTP 401 on active sessions (SEC-MED-02 revocation) to clear state & redirect to /login
const nativeFetch = window.fetch.bind(window);
const MUTATING_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);

window.fetch = async (input, init = undefined) => {
    const url = typeof input === 'string' ? input : (input instanceof Request ? input.url : String(input));
    const isApiCall = url.startsWith(`${apiBase}/`) || url === apiBase;

    let finalInit = init;
    if (isApiCall) {
        const method = String((init && init.method) || (input instanceof Request ? input.method : 'GET')).toUpperCase();
        if (MUTATING_METHODS.has(method)) {
            const headers = new Headers((init && init.headers) || (input instanceof Request ? input.headers : undefined));
            if (!headers.has('X-Requested-With')) {
                headers.set('X-Requested-With', 'XMLHttpRequest');
            }
            const csrfToken = store.getCsrfToken();
            if (csrfToken && !headers.has('X-CSRF-Token')) {
                headers.set('X-CSRF-Token', csrfToken);
            }
            finalInit = { ...(init || {}), headers };
        }
    }

    const response = await nativeFetch(input, finalInit);

    if (
        isApiCall &&
        response.status === 401 &&
        !url.startsWith(`${apiBase}/auth/login`) &&
        !url.startsWith(`${apiBase}/auth/me`) &&
        store.getState().isAuthenticated
    ) {
        store.clearUser({ clearOffline: true });
    }

    return response;
};

document.addEventListener('DOMContentLoaded', async () => {
    try {
        // 1. Check if the user already has an active secure session cookie
        const response = await fetch(`${apiBase}/auth/me`, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        });

        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                // Store CSRF token in memory before initializing user state
                store.setCsrfToken(data.csrf_token || null);
                store.setUser(data.user);
            } else {
                store.clearUser();
            }
        } else if (response.status === 401 || response.status === 403) {
            store.clearUser({ clearOffline: true });
        } else {
            store.clearUser();
        }
    } catch (error) {
        console.warn('Initial session check failed (could be unauthenticated or offline):', error);
        store.clearUser();
    } finally {
        // 2. Mark state as fully initialized so Router knows it is safe to act
        store.setState({ isInitialized: true });
        
        // 3. Initialize Router to evaluate route guards and mount the initial view
        router.init();
    }
});
