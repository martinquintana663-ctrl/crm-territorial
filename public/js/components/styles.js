const basePath = window.location.pathname.startsWith('/crm_territorial/public')
    ? '/crm_territorial/public'
    : '';

/**
 * Ensure a versioned stylesheet is loaded in <head> even if index.html was cached by the browser.
 */
export function ensureStylesheet(hrefSuffix) {
    const existing = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
        .find(l => l.getAttribute('href')?.includes(hrefSuffix));
    if (existing) return Promise.resolve();

    return new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = `${basePath}/css/${hrefSuffix}`;
        link.onload = () => resolve();
        link.onerror = () => resolve();
        document.head.appendChild(link);
    });
}
