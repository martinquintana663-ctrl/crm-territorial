# Componentes UI (`public/js/components`)

## Resumen
Colección de componentes y utilidades reutilizables del frontend SPA para paginación en cliente, carga dinámica de hojas de estilo versionadas y notificaciones flotantes (toasts).

## Interfaz (Interface)
- `[pagination.js:Pagination]` — Clase exportada para paginar arreglos en memoria y renderizar controles de paginación. Expone `constructor({ containerId, onChange, defaultSize = 10 })`, `setTotalItems(total)`, `getCurrentPageData(data)`, `reset()` y `render(totalItems)`.
- `[styles.js:ensureStylesheet]` — Función exportada `ensureStylesheet(hrefSuffix)` que retorna una `Promise` resuelta cuando la hoja de estilo solicitada ya está presente o finaliza su carga/error en `<head>`.
- `[toast.js:toast]` — Instancia singleton exportada de `[toast.js:ToastManager]` con métodos `init()`, `show({ type = 'success', title, message, duration = 4000 })`, `success(title, message)`, `error(title, message)`, `warning(title, message)` y `dismiss(toast)`.

## Invariantes (Invariants)
- `[pagination.js:Pagination.render]` — Las opciones de tamaño de página admitidas en el selector son `[10, 50, 100, 1000, 'all']`; si `this.currentPage` supera `totalPages`, se ajusta automáticamente a `totalPages`, y al cambiar `pageSize` se reinicia `this.currentPage = 1`.
- `[pagination.js:Pagination.getCurrentPageData]` — Cuando `this.pageSize === 'all'`, retorna el arreglo `data` completo sin recortar.
- `[styles.js:basePath]` — Resuelve el prefijo `/crm_territorial/public` cuando `window.location.pathname` comienza con `/crm_territorial/public`, o cadena vacía en caso contrario.
- `[styles.js:ensureStylesheet]` — Evita duplicar etiquetas `<link rel="stylesheet">` si algún enlace existente en el documento ya contiene `hrefSuffix` en su atributo `href`.
- `[toast.js:ToastManager.show]` — Garantiza la existencia de `#toast-container` invocando `this.init()` antes de insertar un toast; los tipos mapean a íconos Lucide `check-circle` (`success`), `alert-triangle` (`error`) y `alert-circle` (otros).

## Efectos Secundarios (Side Effects)
- `[pagination.js:Pagination.render]` — Sobrescribe `innerHTML` del elemento con ID `this.containerId`, registra listeners `change` y `click` sobre los controles generados e invoca `window.lucide.createIcons()` si está disponible.
- `[styles.js:ensureStylesheet]` — Inserta un elemento `<link rel="stylesheet">` apuntando a `${basePath}/css/${hrefSuffix}` en `document.head`.
- `[toast.js:ToastManager.init]` — Crea y agrega `<div id="toast-container" class="toast-container">` a `document.body` si no existe.
- `[toast.js:ToastManager.show]` — Inserta el nodo `.toast` en `#toast-container`, invoca `window.lucide.createIcons(...)` sobre el nodo, programa el cierre automático vía `setTimeout` tras `duration` ms y enlaza el botón `.toast-close`.
- `[toast.js:ToastManager.dismiss]` — Aplica transición de salida por estilo inline (`opacity`, `transform`) y remueve el nodo del DOM tras `300` ms vía `setTimeout`.

## Verificación
- Run: `vendor/bin/phpunit`
