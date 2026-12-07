/* MAIN FRONTEND BOOTSTRAPPER */

import { store } from './store.js';
import { router } from './router.js';
import { apiBase } from './config.js';

window.router = router;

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
                // Initialize store with authenticated user data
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
