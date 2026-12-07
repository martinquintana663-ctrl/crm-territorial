/* REACTIVE GLOBAL STORE - CRM TERRITORIAL */

class GlobalStore {
    constructor() {
        this.state = {
            user: null,
            csrfToken: null,
            isAuthenticated: false,
            isInitialized: false
        };
        this.listeners = [];
    }

    // Subscribe to state changes
    subscribe(listener) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    // Set state and notify listeners
    setState(newState) {
        this.state = { ...this.state, ...newState };
        this.listeners.forEach(listener => listener(this.state));
    }

    getState() {
        return this.state;
    }

    setCsrfToken(token) {
        this.state = {
            ...this.state,
            csrfToken: typeof token === 'string' && token.length > 0 ? token : null
        };
    }

    getCsrfToken() {
        return this.state.csrfToken;
    }

    setUser(user) {
        this.setState({
            user,
            isAuthenticated: user !== null
        });
    }

    clearUser({ clearOffline = false } = {}) {
        if (clearOffline) {
            localStorage.removeItem('offline_respuestas');
        }
        this.setState({
            user: null,
            csrfToken: null,
            isAuthenticated: false
        });
    }
}

export const store = new GlobalStore();
