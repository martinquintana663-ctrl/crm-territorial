/* REACTIVE GLOBAL STORE - CRM TERRITORIAL */

class GlobalStore {
    constructor() {
        this.state = {
            user: null,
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
        this.setUser(null);
    }
}

export const store = new GlobalStore();
