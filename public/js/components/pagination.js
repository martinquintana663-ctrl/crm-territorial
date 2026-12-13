/* REUSABLE PAGINATION COMPONENT - CRM TERRITORIAL */

export class Pagination {
    constructor({ containerId, onChange, defaultSize = 10, pageSizeOptions = [10, 50, 100, 1000, 'all'] }) {
        this.containerId = containerId;
        this.onChange = onChange;
        this.currentPage = 1;
        this.pageSize = defaultSize;
        this.pageSizeOptions = pageSizeOptions;
        this.totalItems = 0;
    }

    setTotalItems(total) {
        this.totalItems = total;
    }

    getCurrentPageData(data) {
        if (this.pageSize === 'all') {
            return data;
        }
        const start = (this.currentPage - 1) * this.pageSize;
        const end = start + this.pageSize;
        return data.slice(start, end);
    }

    reset() {
        this.currentPage = 1;
    }

    render(totalItems) {
        this.totalItems = totalItems;
        const container = document.getElementById(this.containerId);
        if (!container) return;

        const totalPages = this.pageSize === 'all' ? 1 : Math.ceil(this.totalItems / this.pageSize) || 1;
        if (this.currentPage > totalPages) {
            this.currentPage = totalPages;
        }

        const options = this.pageSizeOptions;
        let optionsHtml = '';
        options.forEach(opt => {
            const label = opt === 'all' ? 'Todos' : opt;
            const selected = (this.pageSize === opt || (opt === 'all' && this.pageSize === 'all')) ? 'selected' : '';
            optionsHtml += `<option value="${opt}" ${selected}>${label}</option>`;
        });

        container.innerHTML = `
            <div class="pagination-wrapper" style="display: flex; justify-content: space-between; align-items: center; padding: 16px; border-top: 1px solid var(--border-color); font-size: 13px; color: var(--text-secondary); background: rgba(0,0,0,0.05); gap: 16px; flex-wrap: wrap;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span>Mostrar:</span>
                    <select class="pagination-select" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); border-radius: var(--radius-sm); padding: 4px 8px; cursor: pointer; outline: none; font-size: 13px; font-family: 'Outfit';">
                        ${optionsHtml}
                    </select>
                    <span>filas por página (Total: <strong>${this.totalItems}</strong>)</span>
                </div>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <button class="btn-prev btn" style="padding: 6px 12px; font-size: 12px; display: flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.03); border: 1px solid var(--border-color);" ${this.currentPage === 1 ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : ''}>
                        <i data-lucide="chevron-left" style="width:14px; height:14px;"></i> Anterior
                    </button>
                    <span>Página <strong>${this.currentPage}</strong> de <strong>${totalPages}</strong></span>
                    <button class="btn-next btn" style="padding: 6px 12px; font-size: 12px; display: flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.03); border: 1px solid var(--border-color);" ${this.currentPage === totalPages ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : ''}>
                        Siguiente <i data-lucide="chevron-right" style="width:14px; height:14px;"></i>
                    </button>
                </div>
            </div>
        `;

        if (window.lucide) window.lucide.createIcons();

        // Attach listeners
        const select = container.querySelector('.pagination-select');
        if (select) {
            select.addEventListener('change', (e) => {
                const val = e.target.value;
                this.pageSize = val === 'all' ? 'all' : parseInt(val, 10);
                this.currentPage = 1;
                this.onChange();
            });
        }

        const prevBtn = container.querySelector('.btn-prev');
        if (prevBtn && this.currentPage > 1) {
            prevBtn.addEventListener('click', () => {
                this.currentPage--;
                this.onChange();
            });
        }

        const nextBtn = container.querySelector('.btn-next');
        if (nextBtn && this.currentPage < totalPages) {
            nextBtn.addEventListener('click', () => {
                this.currentPage++;
                this.onChange();
            });
        }
    }
}
