/**
 * Shared HTML escaping and safe numeric formatting helpers for SPA views.
 */

const HTML_ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
};

/**
 * Escape a value for safe interpolation into HTML text or attribute contexts.
 * Preserves numeric 0 and converts null/undefined to empty string.
 */
export function escapeHtml(value) {
    if (value == null) {
        return '';
    }
    return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Coerce a numeric value to a finite integer percentage clamped to [0, 100].
 * Safe for CSS width interpolation (never emits NaN or out-of-range values).
 */
export function clampPercent(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
        return 0;
    }
    return Math.min(100, Math.max(0, Math.round(num)));
}
