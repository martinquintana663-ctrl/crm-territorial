/* SUPERADMIN VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';
import { Pagination } from '../components/pagination.js';
import { MODULE_CATALOG } from '../utils/modules.js';

import { apiBase } from '../config.js';

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
        return;
    }

    container.innerHTML = `
            <!-- Main Content Panel -->
            <main class="main-content">
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Organizaciones Registradas</h1>
                        <p style="color: var(--text-secondary);">Panel de control global para habilitar, suspender y crear entornos organizacionales (Tenants)</p>
                    </div>
                    <button id="btn-crear-organizacion" class="btn btn-primary">
                        <i data-lucide="plus-circle"></i>
                        <span>Nueva Organización</span>
                    </button>
                </header>

                <!-- Status Counters -->
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 24px;">
                    <div class="glass-card" style="padding: 20px; display: flex; align-items: center; gap: 16px;">
                        <div style="background: rgba(59, 130, 246, 0.15); color: #3b82f6; width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 24px;">
                            <i data-lucide="building"></i>
                        </div>
                        <div>
                            <div id="stat-total" style="font-size: 24px; font-family: 'Outfit'; font-weight: 700; line-height: 1.2;">0</div>
                            <div style="color: var(--text-muted); font-size: 13px;">Total Entidades</div>
                        </div>
                    </div>
                    <div class="glass-card" style="padding: 20px; display: flex; align-items: center; gap: 16px;">
                        <div style="background: rgba(16, 185, 129, 0.15); color: #10b981; width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 24px;">
                            <i data-lucide="check-circle-2"></i>
                        </div>
                        <div>
                            <div id="stat-activas" style="font-size: 24px; font-family: 'Outfit'; font-weight: 700; line-height: 1.2;">0</div>
                            <div style="color: var(--text-muted); font-size: 13px;">Activas / Habilitadas</div>
                        </div>
                    </div>
                    <div class="glass-card" style="padding: 20px; display: flex; align-items: center; gap: 16px;">
                        <div style="background: rgba(239, 68, 68, 0.15); color: #ef4444; width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 24px;">
                            <i data-lucide="alert-octagon"></i>
                        </div>
                        <div>
                            <div id="stat-suspendidas" style="font-size: 24px; font-family: 'Outfit'; font-weight: 700; line-height: 1.2;">0</div>
                            <div style="color: var(--text-muted); font-size: 13px;">Suspendidas / Inactivas</div>
                        </div>
                    </div>
                </div>

                <!-- Table -->
                <div class="glass-card" style="padding: 0; overflow: hidden;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                                <th style="padding: 16px;">Organización</th>
                                <th style="padding: 16px;">Administrador Principal</th>
                                <th style="padding: 16px;">Contacto Org</th>
                                <th style="padding: 16px; text-align: center;">Plan / IA</th>
                                <th style="padding: 16px; text-align: center;">Estado Org</th>
                                <th style="padding: 16px; text-align: center; width: 220px;">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="orgs-table-body" style="font-size: 14px;">
                            <tr>
                                <td colspan="5" style="padding: 32px; text-align: center; color: var(--text-muted);">
                                    <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
                                    Cargando organizaciones...
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <div id="orgs-pagination"></div>
                </div>
            </main>
    `;

    if (window.lucide) window.lucide.createIcons({ node: container });

    // Attach listeners
    document.getElementById('btn-crear-organizacion').addEventListener('click', handleCreateOrganizationModal);

    let allOrganizations = [];
    let orgsPagination = new Pagination({
        containerId: 'orgs-pagination',
        onChange: () => {
            renderTable(allOrganizations);
        }
    });

    async function loadOrganizations() {
        const tbody = document.getElementById('orgs-table-body');
        try {
            const res = await fetch(`${apiBase}/superadmin/organizaciones`);
            const json = await res.json();

            if (json.success && json.data) {
                allOrganizations = json.data;
                
                let total = allOrganizations.length;
                let active = 0;
                let suspended = 0;

                allOrganizations.forEach(o => {
                    if (o.estado === 'activo') {
                        active++;
                    } else {
                        suspended++;
                    }
                });

                updateStats(total, active, suspended);
                
                orgsPagination.reset();
                renderTable(allOrganizations);
            } else {
                toast.error('Error', json.error || 'No se pudieron cargar las organizaciones.');
            }
        } catch (err) {
            console.error(err);
            tbody.innerHTML = `<tr><td colspan="5" style="padding: 24px; text-align: center; color: var(--danger);">Error de conexión con el backend.</td></tr>`;
        }
    }

    function renderTable(list) {
        const tbody = document.getElementById('orgs-table-body');
        tbody.innerHTML = '';

        if (list.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="padding: 32px; text-align: center; color: var(--text-muted);">
                        No se encontraron organizaciones registradas.
                    </td>
                </tr>
            `;
            const paginationContainer = document.getElementById('orgs-pagination');
            if (paginationContainer) paginationContainer.innerHTML = '';
            return;
        }

        // Paginate data
        orgsPagination.setTotalItems(list.length);
        const paginated = orgsPagination.getCurrentPageData(list);

        paginated.forEach(o => {
            let statusText = 'Activo';
            let statusColor = 'var(--success)';
            let statusBg = 'rgba(16, 185, 129, 0.15)';

            if (o.estado === 'activo') {
                // statusText remains 'Activo'
            } else {
                statusText = o.estado === 'suspendido' ? 'Suspendido' : 'Inactivo';
                statusColor = 'var(--danger)';
                statusBg = 'rgba(239, 68, 68, 0.15)';
            }

            // Admin Details
            let adminInfoHtml = '';
            if (o.admin_id) {
                const adminStatusText = o.admin_estado === 'activo' ? 'Activo' : 'Inactivo';
                const adminStatusColor = o.admin_estado === 'activo' ? 'var(--success)' : 'var(--danger)';
                const adminStatusBg = o.admin_estado === 'activo' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)';
                
                adminInfoHtml = `
                    <div style="font-weight: 600;">${o.admin_apellido}, ${o.admin_nombre}</div>
                    <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">${o.admin_email}</div>
                        <div style="margin-top: 6px; display: flex; align-items: center; gap: 8px;">
                            <span class="badge-admin-status" data-id="${o.admin_id}" data-estado="${o.admin_estado}" style="background: ${adminStatusBg}; color: ${adminStatusColor}; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="Clic para activar/desactivar">
                                ${adminStatusText}
                            </span>
                            <button class="btn btn-view btn-reset-admin-pwd" data-id="${o.admin_id}" data-name="${o.admin_nombre} ${o.admin_apellido}" style="padding: 3px 8px; font-size: 11px; background: rgba(245,158,11,0.12); color: var(--warning); border: 1px solid rgba(245,158,11,0.35); height: auto; min-height: unset; display: inline-flex; align-items: center; gap: 4px; border-radius: 4px;" title="Restablecer Contraseña del Administrador">
                                <i data-lucide="key-round" style="width: 14px; height: 14px; flex-shrink: 0;"></i>
                                <span style="white-space: nowrap;">Reset pwd</span>
                            </button>
                        </div>
                `;
            } else {
                adminInfoHtml = `<span style="font-style: italic; color: var(--text-muted); font-size: 12px;">Sin Admin Creado</span>`;
            }

            const formattedDate = o.created_at ? new Date(o.created_at).toLocaleDateString('es-AR') : 'N/A';

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--border-color)';
            tr.className = 'row-hover';
            const planNames = { 1: 'Starter', 2: 'Profesional', 3: 'Elite' };
            const planColors = {
                1: { bg: 'rgba(100,116,139,0.18)', color: '#94a3b8' },
                2: { bg: 'rgba(59,130,246,0.18)',  color: '#60a5fa' },
                3: { bg: 'rgba(245,158,11,0.18)',  color: '#fbbf24' }
            };
            const pc = planColors[o.plan_id] || planColors[1];
            const pn = planNames[o.plan_id] || 'Starter';
            const iaLimitText = o.ia_daily_limit > 0 ? `${o.ia_daily_limit}/día` : 'Deshabilitado';
            const iaLimitColor = o.ia_daily_limit > 0 ? 'var(--success)' : 'var(--danger)';
            const customKeyBadge = o.has_custom_key == 1
                ? `<span style="font-size:10px;background:rgba(16,185,129,0.12);color:var(--success);padding:1px 6px;border-radius:3px;margin-top:4px;display:inline-block;">Key propia</span>`
                : '';

            const orgModules = Array.isArray(o.modulos_habilitados)
                ? o.modulos_habilitados
                : MODULE_CATALOG.map(m => m.key);
            const modulesCountText = `${orgModules.length}/${MODULE_CATALOG.length} vistas`;

            tr.innerHTML = `
                <td style="padding: 14px 16px;">
                    <div style="font-weight: 600; font-size: 15px;">${o.nombre}</div>
                    <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Alta: ${formattedDate}</div>
                </td>
                <td style="padding: 14px 16px;">
                    ${adminInfoHtml}
                </td>
                <td style="padding: 14px 16px;">
                    <div style="font-weight: 500;">${o.email || 'N/A'}</div>
                    <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">CUIT: ${o.cuit || 'N/A'}</div>
                </td>
                <td style="padding: 14px 16px; text-align: center;">
                    <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
                        <span style="background:${pc.bg};color:${pc.color};padding:3px 10px;border-radius:4px;font-size:12px;font-weight:700;letter-spacing:0.03em;">${pn}</span>
                        <span style="font-size:11px;color:var(--text-secondary);font-weight:600;">${modulesCountText}</span>
                        <span style="font-size:11px;color:${iaLimitColor};">IA: ${iaLimitText}</span>
                        ${customKeyBadge}
                        <button class="btn-edit-plan" data-id="${o.id}" data-name="${o.nombre}" data-plan="${o.plan_id}" data-ia-limit="${o.ia_daily_limit}" data-has-key="${o.has_custom_key}" style="margin-top:4px;padding:3px 8px;font-size:11px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:4px;color:var(--text-secondary);cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
                            <i data-lucide="settings-2" style="width:11px;height:11px;"></i> Configurar
                        </button>
                    </div>
                </td>
                <td style="padding: 14px 16px; text-align: center;">
                    <span style="background: ${statusBg}; color: ${statusColor}; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 600; display: inline-block;">
                        ${statusText}
                    </span>
                </td>
                <td style="padding: 14px 16px; text-align: center;">
                    <div style="display: flex; justify-content: center; gap: 6px; align-items: center;">
                        <a href="/habitantes?org_id=${o.id}" data-link class="btn btn-view" style="padding: 6px 10px; font-size: 12px; background: rgba(59, 130, 246, 0.12); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.25); text-decoration: none; display: inline-flex; align-items: center;" title="Importar Padrón de ${o.nombre}">
                            <i data-lucide="file-spreadsheet" style="width: 14px; height: 14px; margin: 0;"></i>
                        </a>
                        <button class="btn btn-view btn-toggle-status" data-id="${o.id}" data-estado="${o.estado}" data-action="activo" style="padding: 6px 10px; font-size: 12px; background: rgba(16, 185, 129, 0.1); color: var(--success); border: 1px solid rgba(16, 185, 129, 0.2);" title="Habilitar Organización">
                            <i data-lucide="check" style="width: 14px; height: 14px; margin: 0;"></i>
                        </button>
                        <button class="btn btn-view btn-toggle-status" data-id="${o.id}" data-estado="${o.estado}" data-action="suspendido" style="padding: 6px 10px; font-size: 12px; background: rgba(239, 68, 68, 0.1); color: var(--danger); border: 1px solid rgba(239, 68, 68, 0.2);" title="Suspender Organización">
                            <i data-lucide="shield-x" style="width: 14px; height: 14px; margin: 0;"></i>
                        </button>
                    </div>
                </td>
            `;

            // Attach status change events for organization
            tr.querySelectorAll('.btn-toggle-status').forEach(btn => {
                const action = btn.getAttribute('data-action');
                if (o.estado === action || (o.estado === 'inactivo' && action === 'suspendido')) {
                    btn.style.opacity = '0.4';
                    btn.style.pointerEvents = 'none';
                }
                btn.addEventListener('click', () => handleToggleStatus(o.id, action, o.nombre));
            });

            // Attach status change event for admin user account
            const badgeAdmin = tr.querySelector('.badge-admin-status');
            if (badgeAdmin) {
                badgeAdmin.addEventListener('click', () => {
                    const adminId = badgeAdmin.getAttribute('data-id');
                    const currentAdminStatus = badgeAdmin.getAttribute('data-estado');
                    handleToggleAdminStatus(adminId, currentAdminStatus, `${o.admin_nombre} ${o.admin_apellido}`);
                });
            }

            const btnResetPwd = tr.querySelector('.btn-reset-admin-pwd');
            if (btnResetPwd) {
                btnResetPwd.addEventListener('click', () => {
                    const adminId = btnResetPwd.getAttribute('data-id');
                    const adminName = btnResetPwd.getAttribute('data-name');
                    handleResetAdminPasswordModal(adminId, adminName);
                });
            }

            // Plan config button
            const btnEditPlan = tr.querySelector('.btn-edit-plan');
            if (btnEditPlan) {
                btnEditPlan.addEventListener('click', () => {
                    handleEditPlanModal(
                        parseInt(btnEditPlan.dataset.id),
                        btnEditPlan.dataset.name,
                        parseInt(btnEditPlan.dataset.plan),
                        parseInt(btnEditPlan.dataset.iaLimit),
                        parseInt(btnEditPlan.dataset.hasKey),
                        orgModules
                    );
                });
            }

            tbody.appendChild(tr);
        });

        if (window.lucide) window.lucide.createIcons();
        orgsPagination.render(list.length);
    }

    function updateStats(total, active, suspended) {
        document.getElementById('stat-total').innerText = total;
        document.getElementById('stat-activas').innerText = active;
        document.getElementById('stat-suspendidas').innerText = suspended;
    }

    async function handleEditPlanModal(orgId, orgName, currentPlan, currentIaLimit, hasCustomKey, currentModules = []) {
        if (!window.Swal) return;

        const activeSet = new Set(Array.isArray(currentModules) ? currentModules : MODULE_CATALOG.map(m => m.key));

        const planOptions = [
            { value: 1, label: 'Starter — Plan base' },
            { value: 2, label: 'Profesional — Plan intermedio' },
            { value: 3, label: 'Elite — Plan completo' },
        ];
        const opts = planOptions.map(p =>
            `<option value="${p.value}" ${p.value === currentPlan ? 'selected' : ''}>${p.label}</option>`
        ).join('');

        const modulesCardsHtml = MODULE_CATALOG.map(mod => {
            const isChecked = activeSet.has(mod.key);
            return `
                <label class="perm-card ${isChecked ? 'active' : ''}" style="cursor:pointer;">
                    <div style="min-width:0;">
                        <div style="font-weight:700;font-size:13px;color:var(--text-primary);">${mod.title}</div>
                        <div style="font-size:11px;color:var(--text-muted);margin-top:2px;line-height:1.35;">${mod.shortDesc}</div>
                    </div>
                    <label class="toggle-switch" style="flex-shrink:0;">
                        <input type="checkbox" class="swal-module-toggle" value="${mod.key}" ${isChecked ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </label>
            `;
        }).join('');

        const { value: formValues, isConfirmed } = await Swal.fire({
            title: `Configurar Plan`,
            width: 680,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            html: `
                <p style="color:var(--text-secondary);font-size:13px;margin-bottom:16px;">Org: <strong>${orgName}</strong></p>
                <div style="text-align:left;display:flex;flex-direction:column;gap:14px;">
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                        <div>
                            <label style="font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;text-transform:uppercase;letter-spacing:0.05em;">Etiqueta de Plan</label>
                            <select id="swal-plan" style="width:100%;padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border-color);border-radius:8px;color:var(--text-primary);font-size:13px;">
                                ${opts}
                            </select>
                        </div>
                        <div>
                            <label style="font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;text-transform:uppercase;letter-spacing:0.05em;">Límite diario de IA (0 = deshabilitado)</label>
                            <input id="swal-ia-limit" type="number" min="0" max="9999" value="${currentIaLimit}"
                                style="width:100%;padding:10px 12px;background:rgba(255,255,255,0.05);border:1px solid var(--border-color);border-radius:8px;color:var(--text-primary);font-size:13px;box-sizing:border-box;" />
                        </div>
                    </div>
                    <div>
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                            <label style="font-size:12px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em;">Vistas / Módulos Habilitados</label>
                            <div style="display:flex;gap:6px;">
                                <button type="button" id="swal-mod-all" style="padding:3px 10px;font-size:11px;border-radius:6px;border:1px solid var(--border-color);background:var(--bg-surface);color:var(--text-primary);cursor:pointer;">Todas</button>
                                <button type="button" id="swal-mod-none" style="padding:3px 10px;font-size:11px;border-radius:6px;border:1px solid var(--border-color);background:var(--bg-surface);color:var(--text-secondary);cursor:pointer;">Ninguna</button>
                            </div>
                        </div>
                        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-height:280px;overflow-y:auto;padding-right:4px;">
                            ${modulesCardsHtml}
                        </div>
                    </div>
                    <div>
                        <label style="font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;text-transform:uppercase;letter-spacing:0.05em;">API Key de Gemini propia (opcional)</label>
                        <input id="swal-api-key" type="password" placeholder="${hasCustomKey ? 'Tiene key guardada — escribí para reemplazar' : 'Dejar vacío para usar key global'}"
                            style="width:100%;padding:10px 12px;background:rgba(255,255,255,0.05);border:1px solid var(--border-color);border-radius:8px;color:var(--text-primary);font-size:13px;box-sizing:border-box;" />
                        ${hasCustomKey ? `<label style="font-size:11px;color:var(--text-muted);margin-top:6px;display:flex;align-items:center;gap:6px;"><input type="checkbox" id="swal-clear-key"> Eliminar key propia (volver a key global)</label>` : ''}
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Guardar cambios',
            cancelButtonText: 'Cancelar',
            customClass: { popup: 'swal-dark' },
            didOpen: (popup) => {
                const syncCardState = () => {
                    popup.querySelectorAll('.swal-module-toggle').forEach(cb => {
                        const card = cb.closest('.perm-card');
                        if (card) card.classList.toggle('active', cb.checked);
                    });
                };
                popup.querySelectorAll('.swal-module-toggle').forEach(cb => {
                    cb.addEventListener('change', syncCardState);
                });
                const btnAll = popup.querySelector('#swal-mod-all');
                const btnNone = popup.querySelector('#swal-mod-none');
                if (btnAll) {
                    btnAll.addEventListener('click', () => {
                        popup.querySelectorAll('.swal-module-toggle').forEach(cb => { cb.checked = true; });
                        syncCardState();
                    });
                }
                if (btnNone) {
                    btnNone.addEventListener('click', () => {
                        popup.querySelectorAll('.swal-module-toggle').forEach(cb => { cb.checked = false; });
                        syncCardState();
                    });
                }
            },
            preConfirm: () => {
                const selectedModules = Array.from(document.querySelectorAll('.swal-module-toggle:checked'))
                    .map(cb => cb.value);
                return {
                    plan_id:             parseInt(document.getElementById('swal-plan').value),
                    ia_daily_limit:      parseInt(document.getElementById('swal-ia-limit').value || 0),
                    gemini_api_key:      document.getElementById('swal-api-key').value.trim(),
                    clear_api_key:       document.getElementById('swal-clear-key')?.checked ? 1 : 0,
                    modulos_habilitados: selectedModules
                };
            }
        });

        if (!isConfirmed || !formValues) return;

        try {
            const payload = {
                plan_id: formValues.plan_id,
                ia_daily_limit: formValues.ia_daily_limit,
                modulos_habilitados: formValues.modulos_habilitados
            };
            if (formValues.gemini_api_key) payload.gemini_api_key = formValues.gemini_api_key;
            if (formValues.clear_api_key)  payload.clear_api_key = 1;

            const res = await fetch(`${apiBase}/superadmin/organizaciones/${orgId}/plan`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify(payload)
            });
            const json = await res.json();

            if (json.success) {
                toast.success('¡Guardado!', json.message);
                loadOrganizations();
            } else {
                toast.error('Error', json.error || 'No se pudo actualizar el plan.');
            }
        } catch (err) {
            console.error(err);
            toast.error('Error', 'Error de red al actualizar el plan.');
        }
    }

    async function handleToggleStatus(id, newStatus, orgName) {
        if (!window.Swal) return;

        const actionVerb = newStatus === 'activo' ? 'Habilitar' : 'Suspender';
        const textMsg = newStatus === 'activo' 
            ? `Vas a rehabilitar el acceso de la organización "${orgName}". Sus administradores y operadores podrán loguearse.`
            : `Vas a suspender la suscripción de "${orgName}". Todos sus usuarios serán bloqueados de inmediato.`;

        window.Swal.fire({
            title: `¿Confirmás ${actionVerb} Organización?`,
            text: textMsg,
            icon: newStatus === 'activo' ? 'question' : 'warning',
            showCancelButton: true,
            confirmButtonText: actionVerb,
            cancelButtonText: 'Cancelar',
            confirmButtonColor: newStatus === 'activo' ? 'var(--success)' : 'var(--danger)',
            cancelButtonColor: 'var(--border-color)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const res = await fetch(`${apiBase}/superadmin/organizaciones/${id}/estado`, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({ estado: newStatus })
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('Estado de Organización Actualizado', `"${orgName}" ha sido actualizada a: ${newStatus}`);
                        loadOrganizations();
                    } else {
                        toast.error('Error', json.error || 'Ocurrió un error.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'No se pudo actualizar el estado.');
                }
            }
        });
    }

    async function handleToggleAdminStatus(adminId, currentStatus, adminFullName) {
        if (!window.Swal) return;

        const newStatus = currentStatus === 'activo' ? 'inactivo' : 'activo';
        const actionVerb = currentStatus === 'activo' ? 'Desactivar' : 'Activar';

        window.Swal.fire({
            title: `¿${actionVerb} cuenta del Administrador?`,
            text: `Vas a ${actionVerb.toLowerCase()} de forma individual el acceso de "${adminFullName}" al panel.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: actionVerb,
            cancelButtonText: 'Cancelar',
            confirmButtonColor: currentStatus === 'activo' ? 'var(--danger)' : 'var(--success)',
            cancelButtonColor: 'var(--border-color)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const res = await fetch(`${apiBase}/superadmin/usuarios/${adminId}/estado`, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({ estado: newStatus })
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('Acceso Modificado', `El estado del administrador ha sido actualizado a ${newStatus}.`);
                        loadOrganizations();
                    } else {
                        toast.error('Error', json.error || 'Ocurrió un error al modificar acceso.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'No se pudo actualizar el acceso del administrador.');
                }
            }
        });
    }

    async function handleCreateOrganizationModal() {
        if (!window.Swal) return;

        window.Swal.fire({
            title: 'Registrar Organización y Administrador',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            width: '600px',
            html: `
                <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 12px; max-height: 480px; overflow-y: auto; padding-right: 8px;">
                    <h4 style="margin: 0 0 4px 0; color: var(--primary); font-family: 'Outfit'; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; border-left: 3px solid var(--primary); padding-left: 6px;">Datos de la Organización</h4>
                    
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Nombre de la Organización *</label>
                        <input type="text" id="modal-org-nombre" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Municipalidad de Yerba Buena">
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">CUIT (Opcional)</label>
                            <input type="text" id="modal-org-cuit" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. 30-12345678-9">
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Email Institucional (Opcional)</label>
                            <input type="email" id="modal-org-email" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. institucional@yerbabuena.gob.ar">
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Teléfono (Opcional)</label>
                            <input type="text" id="modal-org-telefono" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. 3814556677">
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Dirección (Opcional)</label>
                            <input type="text" id="modal-org-direccion" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Av. Aconquija 2000">
                        </div>
                    </div>

                    <h4 style="margin: 16px 0 4px 0; color: var(--primary); font-family: 'Outfit'; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; border-left: 3px solid var(--primary); padding-left: 6px; border-top: 1px solid var(--border-color); padding-top: 16px;">Administrador de la Organización</h4>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Nombre *</label>
                            <input type="text" id="modal-admin-nombre" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Ricardo">
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Apellido *</label>
                            <input type="text" id="modal-admin-apellido" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Sosa">
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Email del Administrador (Usuario) *</label>
                        <input type="email" id="modal-admin-email" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. sosa.ricardo@gmail.com">
                        <p style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">Se usará para iniciar sesión y se le pedirá cambiar clave en el primer acceso.</p>
                    </div>

                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Contraseña Inicial *</label>
                        <input type="password" id="modal-admin-password" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Mínimo 6 caracteres">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Registrar Entorno',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--border-color)',
            preConfirm: () => {
                const nombre = document.getElementById('modal-org-nombre').value.trim();
                const cuit = document.getElementById('modal-org-cuit').value.trim();
                const email = document.getElementById('modal-org-email').value.trim();
                const telefono = document.getElementById('modal-org-telefono').value.trim();
                const direccion = document.getElementById('modal-org-direccion').value.trim();

                const adminNombre = document.getElementById('modal-admin-nombre').value.trim();
                const adminApellido = document.getElementById('modal-admin-apellido').value.trim();
                const adminEmail = document.getElementById('modal-admin-email').value.trim();
                const adminPassword = document.getElementById('modal-admin-password').value;

                if (!nombre || !adminNombre || !adminApellido || !adminEmail || !adminPassword) {
                    window.Swal.showValidationMessage('El Nombre de la Organización y todos los campos del Administrador (*) son obligatorios.');
                    return false;
                }

                // Validate admin email format
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(adminEmail)) {
                    window.Swal.showValidationMessage('Por favor, ingresá un correo electrónico válido para el administrador.');
                    return false;
                }

                // If org email is filled, validate format too
                if (email && !emailRegex.test(email)) {
                    window.Swal.showValidationMessage('Por favor, ingresá un correo electrónico institucional de organización válido.');
                    return false;
                }

                if (adminPassword.length < 6) {
                    window.Swal.showValidationMessage('La contraseña del administrador debe tener al menos 6 caracteres.');
                    return false;
                }

                return { nombre, cuit, email, telefono, direccion, adminNombre, adminApellido, adminEmail, adminPassword };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const data = result.value;
                try {
                    const payload = {
                        nombre: data.nombre,
                        admin_nombre: data.adminNombre,
                        admin_apellido: data.adminApellido,
                        admin_email: data.adminEmail,
                        admin_password: data.adminPassword
                    };
                    if (data.cuit) payload.cuit = data.cuit;
                    if (data.email) payload.email = data.email;
                    if (data.telefono) payload.telefono = data.telefono;
                    if (data.direccion) payload.direccion = data.direccion;

                    const res = await fetch(`${apiBase}/superadmin/organizaciones`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify(payload)
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('¡Entorno Creado!', `La organización "${data.nombre}" y su administrador principal se registraron correctamente.`);
                        loadOrganizations();
                    } else {
                        toast.error('Error al crear', json.error || 'Ocurrió un error inesperado.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'No se pudo conectar con el servidor.');
                }
            }
        });
    }

    async function handleResetAdminPasswordModal(adminId, adminFullName) {
        if (!window.Swal) return;

        window.Swal.fire({
            title: `Restablecer Contraseña`,
            text: `Definí una nueva contraseña temporal para el Administrador "${adminFullName}".`,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            input: 'password',
            inputPlaceholder: 'Ingresar nueva contraseña...',
            inputAttributes: {
                minlength: 6,
                autocapitalize: 'off',
                autocorrect: 'off'
            },
            showCancelButton: true,
            confirmButtonText: 'Restablecer',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'var(--warning)',
            cancelButtonColor: 'var(--border-color)',
            inputValidator: (value) => {
                if (!value || value.length < 6) {
                    return 'La contraseña debe tener al menos 6 caracteres.';
                }
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const tempPassword = result.value;
                try {
                    const res = await fetch(`${apiBase}/superadmin/usuarios/${adminId}/reset-password`, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({ password: tempPassword })
                    });

                    const json = await res.json();

                    if (json.success) {
                        toast.success('Clave Renovada', 'Se ha cambiado la contraseña del Administrador con éxito. Se le obligará a cambiarla al ingresar.');
                    } else {
                        toast.error('Error', json.error || 'No se pudo cambiar la contraseña.');
                    }
                } catch (err) {
                    console.error(err);
                    toast.error('Error de red', 'Ocurrió un error al procesar el cambio.');
                }
            }
        });
    }

    await loadOrganizations();
}
