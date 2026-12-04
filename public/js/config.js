/* DYNAMIC DEPLOYMENT BASE PATH CONFIGURATION */

const resolvedBase = new URL('..', import.meta.url).pathname.replace(/\/+$/, '');

export const basePath = resolvedBase === '/' ? '' : resolvedBase;
export const apiBase = `${basePath}/api`;
