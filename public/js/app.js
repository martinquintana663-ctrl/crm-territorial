/* MAIN FRONTEND BOOTSTRAPPER */

import { store } from './store.js';
import { router } from './router.js';

window.router = router;

// Dynamically resolve API URL base
const apiBase = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public/api' 
    : '/api';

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
