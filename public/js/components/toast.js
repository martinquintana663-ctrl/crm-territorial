/* PREMIUM TOAST NOTIFICATIONS */

class ToastManager {
    constructor() {
        this.container = null;
    }

    init() {
        this.container = document.getElementById('toast-container');
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = 'toast-container';
            this.container.className = 'toast-container';
            document.body.appendChild(this.container);
        }
    }

    show({ type = 'success', title, message, duration = 4000 }) {
        this.init();

        const safeType = ['success', 'error', 'warning'].includes(type) ? type : 'success';
        const toast = document.createElement('div');
        toast.className = `toast toast-${safeType}`;

        // Select correct Lucide icon name
        const iconName = safeType === 'success' ? 'check-circle' 
                       : safeType === 'error' ? 'alert-triangle' 
                       : 'alert-circle';

        toast.innerHTML = `
            <div class="toast-icon">
                <i data-lucide="${iconName}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-title"></div>
                <div class="toast-message"></div>
            </div>
            <button class="toast-close">
                <i data-lucide="x" style="width: 14px; height: 14px;"></i>
            </button>
        `;

        toast.querySelector('.toast-title').textContent = title ?? '';
        toast.querySelector('.toast-message').textContent = message ?? '';

        this.container.appendChild(toast);

        // Process newly added icons with Lucide
        if (window.lucide) {
            window.lucide.createIcons({
                attrs: {
                    style: 'width: 18px; height: 18px;'
                },
                nameAttr: 'data-lucide',
                node: toast
            });
        }

        // Close button click handler
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => this.dismiss(toast));

        // Auto dismiss
        setTimeout(() => {
            this.dismiss(toast);
        }, duration);
    }

    success(title, message) {
        this.show({ type: 'success', title, message });
    }

    error(title, message) {
        this.show({ type: 'error', title, message });
    }

    warning(title, message) {
        this.show({ type: 'warning', title, message });
    }

    dismiss(toast) {
        if (!toast.parentNode) return;
        
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-20px) scale(0.9)';
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }
}

export const toast = new ToastManager();
