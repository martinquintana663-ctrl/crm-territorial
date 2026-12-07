/* API FETCH HELPERS WITH CSRF & JSON SUPPORT */

import { store } from '../store.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);

/**
 * Build standard headers for API requests, automatically including X-CSRF-Token
 * when available in memory.
 */
export function apiHeaders({ json = false, extra = {} } = {}) {
    const headers = {
        'X-Requested-With': 'XMLHttpRequest',
        ...extra
    };
    const token = store.getCsrfToken();
    if (token) {
        headers['X-CSRF-Token'] = token;
    }
    if (json) {
        headers['Content-Type'] = 'application/json';
    }
    return headers;
}

/**
 * Wrapper around fetch() that attaches X-Requested-With, X-CSRF-Token on mutating
 * requests, and Content-Type: application/json for non-FormData bodies.
 */
export function apiFetch(url, options = {}) {
    const method = String(options.method || 'GET').toUpperCase();
    const isMutating = MUTATING_METHODS.has(method);
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers = new Headers(options.headers || {});
    if (!headers.has('X-Requested-With')) {
        headers.set('X-Requested-With', 'XMLHttpRequest');
    }

    if (isMutating) {
        const token = store.getCsrfToken();
        if (token && !headers.has('X-CSRF-Token')) {
            headers.set('X-CSRF-Token', token);
        }
        if (!isFormData && !headers.has('Content-Type') && method !== 'DELETE') {
            headers.set('Content-Type', 'application/json');
        }
    }

    let body = options.body;
    if (
        isMutating &&
        !isFormData &&
        body !== undefined &&
        body !== null &&
        typeof body === 'object' &&
        !(body instanceof Blob) &&
        !(body instanceof ArrayBuffer) &&
        !(body instanceof URLSearchParams)
    ) {
        body = JSON.stringify(body);
    }

    return fetch(url, {
        ...options,
        method,
        headers,
        body
    });
}
