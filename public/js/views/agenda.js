/* AGENDA & CALENDAR VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

import { apiBase } from '../config.js';
import { escapeHtml } from '../utils/escape.js';

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<div class="initial-loader"><div class="loader-spinner"></div><p>Cargando sesión...</p></div>`;
        return;
    }

    // State for local calendar instance
    let currentDate = new Date();
    let events = [];
    let gestiones = [];
    let selectedFilter = 'all';

    container.innerHTML = `

            <!-- Main Content Panel -->
            <main class="main-content" style="display: flex; flex-direction: column;">
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; border-bottom: 1px solid var(--border-color); padding-bottom: 16px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Agenda y Actividades</h1>
                        <p style="color: var(--text-secondary);">Planificación de reuniones, recordatorios y tareas vinculadas a la gestión territorial</p>
                    </div>
                    <button id="btn-nuevo-evento" class="btn btn-primary">
                        <i data-lucide="plus-circle"></i>
                        <span>Nuevo Evento</span>
                    </button>
                </header>

                <div style="display: grid; grid-template-columns: 3fr 1fr; gap: 24px; flex-grow: 1;">
                    <!-- Columna Izquierda: Calendario -->
                    <div class="glass-card" style="display: flex; flex-direction: column; padding: 20px; overflow: hidden; min-height: 600px;">
                        <!-- Cabecera del Calendario -->
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                            <div style="display: flex; align-items: center; gap: 12px;">
                                <button id="btn-prev-month" class="btn" style="padding: 8px; background: rgba(255,255,255,0.03); border: 1px solid var(--border-color);">
                                    <i data-lucide="chevron-left" style="margin: 0; width: 16px; height: 16px;"></i>
                                </button>
                                <h2 id="calendar-month-year" style="font-family: 'Outfit'; font-size: 20px; font-weight: 700; min-width: 180px; text-align: center; margin: 0; text-transform: capitalize;">-</h2>
                                <button id="btn-next-month" class="btn" style="padding: 8px; background: rgba(255,255,255,0.03); border: 1px solid var(--border-color);">
                                    <i data-lucide="chevron-right" style="margin: 0; width: 16px; height: 16px;"></i>
                                </button>
                            </div>
                            <button id="btn-today" class="btn" style="background: rgba(255,255,255,0.05); border: 1px solid var(--border-color); font-size: 13px;">Hoy</button>
                        </div>

                        <!-- Días de la semana -->
                        <div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); text-align: center; font-weight: 600; font-size: 11px; text-transform: uppercase; color: var(--text-muted); padding-bottom: 8px; border-bottom: 1px solid var(--border-color); gap: 8px;">
                            <div>Lun</div>
                            <div>Mar</div>
                            <div>Mié</div>
                            <div>Jue</div>
                            <div>Vie</div>
                            <div>Sáb</div>
                            <div>Dom</div>
                        </div>

                        <!-- Grilla de días -->
                        <div id="calendar-days-grid" style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); grid-template-rows: repeat(6, 114px); flex-grow: 1; gap: 8px; margin-top: 8px;">
                            <!-- Días inyectados dinámicamente -->
                        </div>
                    </div>

                    <!-- Columna Derecha: Panel Lateral y Filtros -->
                    <div style="display: flex; flex-direction: column; gap: 20px;">
                        <!-- Panel de Filtros -->
                        <div class="glass-card" style="padding: 16px;">
                            <h4 style="font-family: 'Outfit'; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-top: 0; margin-bottom: 12px; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">Filtros de Agenda</h4>
                            <div style="display: flex; flex-direction: column; gap: 6px;">
                                <button class="filter-type-btn btn active" data-filter="all" style="justify-content: flex-start; width: 100%; font-size: 13px;">
                                    <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #ffffff; margin-right: 8px;"></span> Todos
                                </button>
                                <button class="filter-type-btn btn" data-filter="reunion" style="justify-content: flex-start; width: 100%; font-size: 13px;">
                                    <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #3b82f6; margin-right: 8px;"></span> Reunión
                                </button>
                                <button class="filter-type-btn btn" data-filter="recordatorio" style="justify-content: flex-start; width: 100%; font-size: 13px;">
                                    <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #eab308; margin-right: 8px;"></span> Recordatorio
                                </button>
                                <button class="filter-type-btn btn" data-filter="gestion" style="justify-content: flex-start; width: 100%; font-size: 13px;">
                                    <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #ef4444; margin-right: 8px;"></span> Entrega / Gestión
                                </button>
                                <button class="filter-type-btn btn" data-filter="otro" style="justify-content: flex-start; width: 100%; font-size: 13px;">
                                    <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #10b981; margin-right: 8px;"></span> Otros
                                </button>
                            </div>
                        </div>

                        <!-- Panel de Eventos Próximos -->
                        <div class="glass-card" style="padding: 16px; flex-grow: 1; display: flex; flex-direction: column; min-height: 300px; max-height: 440px;">
                            <h4 style="font-family: 'Outfit'; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-top: 0; margin-bottom: 12px; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">Próximos Eventos</h4>
                            <div id="upcoming-events-list" style="flex-grow: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding-right: 4px;">
                                <div style="color: var(--text-muted); font-size: 13px; text-align: center; padding: 24px;">Cargando...</div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
    `;

    if (window.lucide) window.lucide.createIcons({ node: container });

    // Attach DOM Listeners
    document.getElementById('btn-prev-month').addEventListener('click', () => changeMonth(-1));
    document.getElementById('btn-next-month').addEventListener('click', () => changeMonth(1));
    document.getElementById('btn-today').addEventListener('click', goToday);
    document.getElementById('btn-nuevo-evento').addEventListener('click', () => handleOpenEventModal());

    // Attach Filter Listeners
    document.querySelectorAll('.filter-type-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const currentActive = document.querySelector('.filter-type-btn.active');
            if (currentActive) {
                currentActive.classList.remove('active', 'btn-primary');
                // restore base styling
                currentActive.style.background = '';
                currentActive.style.borderColor = '';
            }
            btn.classList.add('active');
            selectedFilter = btn.getAttribute('data-filter');
            renderCalendarGrid();
            renderUpcomingList();
        });
    });

    // Helper functions for state updates
    function changeMonth(dir) {
        currentDate.setMonth(currentDate.getMonth() + dir);
        loadEvents();
    }

    function goToday() {
        currentDate = new Date();
        loadEvents();
    }

    // Load Events API call
    async function loadEvents() {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();

        // Calculate start and end range for current month +/- 7 days padding
        const startRange = new Date(year, month, -7).toISOString().slice(0, 10) + ' 00:00:00';
        const endRange = new Date(year, month + 1, 7).toISOString().slice(0, 10) + ' 23:59:59';

        try {
            const res = await fetch(`${apiBase}/agenda/eventos?start=${encodeURIComponent(startRange)}&end=${encodeURIComponent(endRange)}`);
            const json = await res.json();
            if (json.success && json.data) {
                events = json.data;
                renderCalendarGrid();
                renderUpcomingList();
            } else {
                toast.error('Error', 'No se pudieron cargar los eventos de agenda.');
            }
        } catch (error) {
            console.error('Error loading events:', error);
            toast.error('Error de red', 'Fallo al conectar con el servidor.');
        }
    }

    // Load Gestiones list for the modal selector
    async function loadGestiones() {
        try {
            const res = await fetch(`${apiBase}/social/gestiones`);
            const json = await res.json();
            if (json.success && json.data) {
                // Keep only gestiones that are not resolved (Pendiente = 1, En Proceso = 2)
                gestiones = json.data.filter(g => parseInt(g.estado_id) !== 3);
            }
        } catch (error) {
            console.error('Error loading gestiones list for agenda:', error);
        }
    }

    // Render monthly calendar grid
    function renderCalendarGrid() {
        const grid = document.getElementById('calendar-days-grid');
        const monthYearLabel = document.getElementById('calendar-month-year');
        if (!grid) return;

        grid.innerHTML = '';

        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();

        // Display month year in title
        const monthFormatter = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' });
        monthYearLabel.innerText = monthFormatter.format(currentDate);

        // Find calendar grid start offset (Monday as start of week)
        // new Date(year, month, 1).getDay(): Sunday=0, Mon=1, Tue=2, Wed=3, Thu=4, Fri=5, Sat=6
        let firstDayIndex = new Date(year, month, 1).getDay();
        // Shift Sunday (0) to index 6, Monday (1) to index 0, etc.
        firstDayIndex = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();

        const today = new Date();
        const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

        // Render previous month padding days
        for (let i = firstDayIndex - 1; i >= 0; i--) {
            const dayNum = daysInPrevMonth - i;
            const dateStr = new Date(year, month - 1, dayNum).toISOString().slice(0, 10);
            grid.appendChild(createDayCard(dayNum, dateStr, false, false));
        }

        // Render current month days
        for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
            const isToday = isCurrentMonth && today.getDate() === dayNum;
            const dateStr = new Date(year, month, dayNum).toISOString().slice(0, 10);
            grid.appendChild(createDayCard(dayNum, dateStr, true, isToday));
        }

        // Render next month padding days to fill 42 cells (6 rows * 7 columns)
        const totalCellsRendered = firstDayIndex + daysInMonth;
        const remainingCells = 42 - totalCellsRendered;
        for (let dayNum = 1; dayNum <= remainingCells; dayNum++) {
            const dateStr = new Date(year, month + 1, dayNum).toISOString().slice(0, 10);
            grid.appendChild(createDayCard(dayNum, dateStr, false, false));
        }

        if (window.lucide) window.lucide.createIcons();
    }

    function createDayCard(dayNum, dateStr, isCurrentMonth, isToday) {
        const div = document.createElement('div');
        div.className = 'calendar-day-cell';
        div.style.background = isToday 
            ? 'rgba(59, 130, 246, 0.08)' 
            : (isCurrentMonth ? 'rgba(255, 255, 255, 0.01)' : 'rgba(0, 0, 0, 0.15)');
        div.style.border = isToday 
            ? '1px solid var(--primary)' 
            : '1px solid rgba(255, 255, 255, 0.03)';
        div.style.borderRadius = 'var(--radius-sm)';
        div.style.padding = '8px';
        div.style.display = 'flex';
        div.style.flexDirection = 'column';
        div.style.minWidth = '0';
        div.style.height = '100%';
        div.style.overflow = 'hidden';
        div.style.boxSizing = 'border-box';
        div.style.cursor = 'pointer';
        div.style.transition = 'all 0.2s ease';
        div.style.opacity = isCurrentMonth ? '1' : '0.4';

        // Day header (number + quick add button)
        const dayHeader = document.createElement('div');
        dayHeader.style.display = 'flex';
        dayHeader.style.alignItems = 'center';
        dayHeader.style.justifyContent = 'space-between';
        dayHeader.style.marginBottom = '4px';
        dayHeader.style.flexShrink = '0';

        // Day label
        const dayLabel = document.createElement('span');
        dayLabel.innerText = dayNum;
        dayLabel.style.fontSize = '12px';
        dayLabel.style.fontWeight = isToday ? '700' : '500';
        dayLabel.style.color = isToday ? 'var(--primary-light)' : (isCurrentMonth ? 'var(--text-primary)' : 'var(--text-muted)');
        if (isToday) {
            dayLabel.style.background = 'var(--primary-soft)';
            dayLabel.style.padding = '2px 6px';
            dayLabel.style.borderRadius = '4px';
        }
        dayHeader.appendChild(dayLabel);

        const quickAddBtn = document.createElement('button');
        quickAddBtn.type = 'button';
        quickAddBtn.title = 'Agendar evento este día';
        quickAddBtn.innerHTML = '+';
        quickAddBtn.style.cssText = 'width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:var(--text-secondary);font-size:13px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:0;transition:opacity 0.15s ease, background 0.15s ease;padding:0;';
        quickAddBtn.addEventListener('click', (evt) => {
            evt.stopPropagation();
            handleOpenEventModal(null, `${dateStr}T10:00`);
        });
        dayHeader.appendChild(quickAddBtn);
        div.appendChild(dayHeader);

        // Hover animations
        div.addEventListener('mouseenter', () => {
            div.style.borderColor = isToday ? 'var(--primary)' : 'rgba(255,255,255,0.15)';
            div.style.background = isToday ? 'rgba(59, 130, 246, 0.12)' : 'rgba(255, 255, 255, 0.03)';
            quickAddBtn.style.opacity = '1';
        });
        div.addEventListener('mouseleave', () => {
            div.style.borderColor = isToday ? 'var(--primary)' : 'rgba(255, 255, 255, 0.03)';
            div.style.background = isToday 
                ? 'rgba(59, 130, 246, 0.08)' 
                : (isCurrentMonth ? 'rgba(255, 255, 255, 0.01)' : 'rgba(0, 0, 0, 0.15)');
            quickAddBtn.style.opacity = '0';
        });

        // Filter events for this day
        const dayEvents = events.filter(e => {
            const eDate = e.fecha_hora.split(' ')[0];
            const matchesDate = eDate === dateStr;
            const matchesFilter = selectedFilter === 'all' || e.tipo === selectedFilter;
            return matchesDate && matchesFilter;
        });

        // Event elements inside card
        const eventsContainer = document.createElement('div');
        eventsContainer.style.display = 'flex';
        eventsContainer.style.flexDirection = 'column';
        eventsContainer.style.gap = '3px';
        eventsContainer.style.flexGrow = '1';
        eventsContainer.style.minWidth = '0';
        eventsContainer.style.width = '100%';
        eventsContainer.style.overflow = 'hidden';

        dayEvents.slice(0, 2).forEach(e => {
            const meta = getEventTypeMeta(e.tipo);
            const eventBadge = document.createElement('div');
            eventBadge.className = `agenda-event-badge ${meta.typeClass}`;
            
            let userStr = e.usuario_nombre ? ` (${e.usuario_nombre} ${e.usuario_apellido})` : '';
            eventBadge.innerText = `${e.titulo}${userStr}`;
            eventBadge.title = `${e.titulo}${userStr} (${e.fecha_hora.split(' ')[1].slice(0, 5)}hs)`;

            eventBadge.addEventListener('click', (evt) => {
                evt.stopPropagation();
                handleOpenEventDetail(e);
            });

            eventsContainer.appendChild(eventBadge);
        });

        // If more than 2 events, show clickable indicator
        if (dayEvents.length > 2) {
            const moreIndicator = document.createElement('button');
            moreIndicator.type = 'button';
            moreIndicator.className = 'agenda-more-btn';
            moreIndicator.innerText = `+${dayEvents.length - 2} más · Ver todas`;
            moreIndicator.addEventListener('click', (evt) => {
                evt.stopPropagation();
                handleOpenDayEventsModal(dateStr, dayEvents);
            });
            eventsContainer.appendChild(moreIndicator);
        }

        div.appendChild(eventsContainer);

        // Click card: show day overview if events exist, otherwise open create modal directly
        div.addEventListener('click', () => {
            if (dayEvents.length > 0) {
                handleOpenDayEventsModal(dateStr, dayEvents);
            } else {
                handleOpenEventModal(null, `${dateStr}T10:00`);
            }
        });

        return div;
    }

    // Render right sidebar list of upcoming events
    function renderUpcomingList() {
        const containerList = document.getElementById('upcoming-events-list');
        if (!containerList) return;

        containerList.innerHTML = '';

        const now = new Date();
        const tomorrowStr = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString().slice(0, 10);

        // Filter and sort events chronologically
        const filteredEvents = events.filter(e => {
            const matchesFilter = selectedFilter === 'all' || e.tipo === selectedFilter;
            const eventDate = new Date(e.fecha_hora);
            return matchesFilter && eventDate >= new Date(tomorrowStr + ' 00:00:00');
        });

        // Sort events ascending
        filteredEvents.sort((a, b) => new Date(a.fecha_hora) - new Date(b.fecha_hora));

        if (filteredEvents.length === 0) {
            containerList.innerHTML = `
                <div style="color: var(--text-muted); font-size: 12px; text-align: center; padding: 32px 16px;">
                    No hay eventos programados a partir de hoy.
                </div>
            `;
            return;
        }

        filteredEvents.forEach(e => {
            const div = document.createElement('div');
            div.style.background = 'rgba(255, 255, 255, 0.02)';
            div.style.border = '1px solid var(--border-color)';
            div.style.borderRadius = 'var(--radius-sm)';
            div.style.padding = '10px';
            div.style.cursor = 'pointer';
            div.style.display = 'flex';
            div.style.flexDirection = 'column';
            div.style.gap = '4px';
            div.style.transition = 'all 0.2s ease';

            div.addEventListener('mouseenter', () => {
                div.style.background = 'rgba(255, 255, 255, 0.05)';
                div.style.borderColor = 'rgba(255,255,255,0.1)';
            });
            div.addEventListener('mouseleave', () => {
                div.style.background = 'rgba(255, 255, 255, 0.02)';
                div.style.borderColor = 'var(--border-color)';
            });

            let dotColor = '#ffffff';
            if (e.tipo === 'reunion') dotColor = '#3b82f6';
            else if (e.tipo === 'recordatorio') dotColor = '#eab308';
            else if (e.tipo === 'gestion') dotColor = '#ef4444';
            else if (e.tipo === 'otro') dotColor = '#10b981';

            const formattedDate = new Date(e.fecha_hora).toLocaleDateString('es-AR', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
            });

            div.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                    <span style="font-weight: 600; font-size: 13px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; color: var(--text-primary);" title="${e.titulo}">
                        <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: ${dotColor}; margin-right: 6px;"></span>
                        ${e.titulo}
                    </span>
                </div>
                <div style="font-size: 11px; color: var(--text-secondary); display: flex; align-items: center; gap: 4px; margin-left: 14px;">
                    <i data-lucide="user" style="width: 10px; height: 10px; display: inline;"></i>
                    ${e.usuario_nombre ? `${e.usuario_nombre} ${e.usuario_apellido}` : 'Sin asignar'}
                </div>
                <div style="font-size: 11px; color: var(--text-secondary); display: flex; align-items: center; gap: 4px; margin-left: 14px;">
                    <i data-lucide="calendar" style="width: 10px; height: 10px; display: inline;"></i>
                    ${formattedDate} hs
                </div>
            `;

            div.addEventListener('click', () => handleOpenEventDetail(e));
            containerList.appendChild(div);
        });

        if (window.lucide) window.lucide.createIcons();
    }

    function getEventTypeMeta(tipo) {
        if (tipo === 'reunion') {
            return { dotColor: '#3b82f6', typeLabel: 'Reunión', typeClass: 'agenda-type-reunion', textClass: 'agenda-type-text-reunion' };
        }
        if (tipo === 'recordatorio') {
            return { dotColor: '#eab308', typeLabel: 'Recordatorio', typeClass: 'agenda-type-recordatorio', textClass: 'agenda-type-text-recordatorio' };
        }
        if (tipo === 'gestion') {
            return { dotColor: '#ef4444', typeLabel: 'Gestión / Entrega', typeClass: 'agenda-type-gestion', textClass: 'agenda-type-text-gestion' };
        }
        if (tipo === 'otro') {
            return { dotColor: '#10b981', typeLabel: 'Otros', typeClass: 'agenda-type-otro', textClass: 'agenda-type-text-otro' };
        }
        return { dotColor: '#64748b', typeLabel: 'Evento', typeClass: '', textClass: '' };
    }

    // Modal listing all events for a specific day
    function handleOpenDayEventsModal(dateStr, dayEvents) {
        if (!window.Swal) return;

        const sorted = [...dayEvents].sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora));
        const dayTitle = new Date(`${dateStr}T12:00:00`).toLocaleDateString('es-AR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });

        const itemsHtml = sorted.map((ev, idx) => {
            const meta = getEventTypeMeta(ev.tipo);
            const timeStr = ev.fecha_hora.split(' ')[1]?.slice(0, 5) || '';
            const assignee = ev.usuario_nombre ? `${ev.usuario_nombre} ${ev.usuario_apellido}` : 'Sin asignar';
            const linkedLabel = ev.gestion_id
                ? `<span style="font-size:11px;color:var(--danger);"><i data-lucide="link" style="width:11px;height:11px;display:inline;vertical-align:middle;margin-right:3px;"></i>${escapeHtml(ev.persona_apellido || '')}, ${escapeHtml(ev.persona_nombre || '')}</span>`
                : (ev.persona_id
                    ? `<span style="font-size:11px;color:var(--primary-light);"><i data-lucide="user-check" style="width:11px;height:11px;display:inline;vertical-align:middle;margin-right:3px;"></i>${escapeHtml(ev.persona_apellido || '')}, ${escapeHtml(ev.persona_nombre || '')}</span>`
                    : '');
            const descPreview = ev.descripcion
                ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:6px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(ev.descripcion)}</div>`
                : '';

            return `
                <div class="day-event-item" data-event-idx="${idx}" style="text-align:left;padding:12px 14px;border-radius:8px;background:rgba(255,255,255,0.03);border:1px solid var(--border-color);border-left:3px solid ${meta.dotColor};cursor:pointer;transition:background 0.15s ease,border-color 0.15s ease;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
                        <span class="${meta.textClass}" style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;">${meta.typeLabel}</span>
                        <span style="font-size:12px;font-weight:600;color:var(--text-secondary);white-space:nowrap;">
                            <i data-lucide="clock" style="width:12px;height:12px;display:inline;vertical-align:middle;margin-right:3px;"></i>${escapeHtml(timeStr)} hs
                        </span>
                    </div>
                    <div style="font-size:14px;font-weight:600;color:var(--text-primary);word-break:break-word;">${escapeHtml(ev.titulo)}</div>
                    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:6px;font-size:12px;color:var(--text-muted);">
                        <span><i data-lucide="user" style="width:12px;height:12px;display:inline;vertical-align:middle;margin-right:3px;"></i>${escapeHtml(assignee)}</span>
                        ${linkedLabel}
                    </div>
                    ${descPreview}
                </div>
            `;
        }).join('');

        window.Swal.fire({
            title: `<span style="text-transform:capitalize;font-size:20px;">${escapeHtml(dayTitle)}</span>`,
            html: `
                <div style="text-align:left;">
                    <div style="font-size:12px;color:var(--text-secondary);margin-bottom:12px;">
                        ${sorted.length} ${sorted.length === 1 ? 'actividad agendada' : 'actividades agendadas'} · Hacé clic en una para ver detalle, editar o eliminar
                    </div>
                    <div style="display:flex;flex-direction:column;gap:10px;max-height:52vh;overflow-y:auto;padding-right:4px;">
                        ${itemsHtml}
                    </div>
                </div>
            `,
            width: 560,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            showCancelButton: true,
            confirmButtonText: '+ Nuevo Evento en este día',
            cancelButtonText: 'Cerrar',
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--border-color)',
            didOpen: (popup) => {
                if (window.lucide) window.lucide.createIcons({ node: popup });
                popup.querySelectorAll('.day-event-item').forEach(item => {
                    item.addEventListener('mouseenter', () => {
                        item.style.background = 'rgba(255,255,255,0.06)';
                    });
                    item.addEventListener('mouseleave', () => {
                        item.style.background = 'rgba(255,255,255,0.03)';
                    });
                    item.addEventListener('click', () => {
                        const idx = parseInt(item.getAttribute('data-event-idx'), 10);
                        window.Swal.close();
                        if (sorted[idx]) handleOpenEventDetail(sorted[idx]);
                    });
                });
            }
        }).then((result) => {
            if (result.isConfirmed) {
                handleOpenEventModal(null, `${dateStr}T10:00`);
            }
        });
    }

    // Modal to display event details (View / Delete / Edit)
    function handleOpenEventDetail(e) {
        if (!window.Swal) return;

        let dotColor = '#ffffff';
        let typeLabel = 'Reunión';
        if (e.tipo === 'reunion') dotColor = '#3b82f6';
        else if (e.tipo === 'recordatorio') { dotColor = '#eab308'; typeLabel = 'Recordatorio'; }
        else if (e.tipo === 'gestion') { dotColor = '#ef4444'; typeLabel = 'Gestión / Entrega'; }
        else if (e.tipo === 'otro') { dotColor = '#10b981'; typeLabel = 'Otros'; }

        const formattedDate = new Date(e.fecha_hora).toLocaleDateString('es-AR', {
            weekday: 'long',
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        let linkedGestionHtml = '';
        if (e.gestion_id) {
            linkedGestionHtml = `
                <div style="margin-top: 14px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 12px; font-size: 13px; text-align: left;">
                    <div style="font-weight: 600; color: var(--danger); font-size: 11px; text-transform: uppercase; margin-bottom: 4px; letter-spacing: 0.05em;">Gestión Vinculada</div>
                    <div><strong>Ciudadano:</strong> ${e.persona_apellido}, ${e.persona_nombre} (DNI ${e.persona_dni})</div>
                    <div style="margin-top: 4px; color: var(--text-secondary); font-style: italic; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                        <strong>Detalle:</strong> ${e.gestion_desc}
                    </div>
                </div>
            `;
        } else if (e.persona_id) {
            linkedGestionHtml = `
                <div style="margin-top: 14px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 12px; font-size: 13px; text-align: left;">
                    <div style="font-weight: 600; color: var(--primary); font-size: 11px; text-transform: uppercase; margin-bottom: 4px; letter-spacing: 0.05em;">Ciudadano Vinculado</div>
                    <div><strong>Ciudadano:</strong> ${e.persona_apellido}, ${e.persona_nombre} (DNI ${e.persona_dni})</div>
                </div>
            `;
        }

        window.Swal.fire({
            title: e.titulo,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            html: `
                <div style="text-align: left; display: flex; flex-direction: column; gap: 8px;">
                    <div style="display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.05em;">
                        <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: ${dotColor};"></span>
                        ${typeLabel}
                    </div>
                    <div style="font-size: 14px; color: var(--text-primary); font-family: 'Outfit'; margin-top: 8px;">
                        <i data-lucide="user" style="width: 14px; height: 14px; display: inline-block; vertical-align: middle; margin-right: 4px; color: var(--primary);"></i>
                        <span style="vertical-align: middle;">${e.usuario_nombre ? `${e.usuario_nombre} ${e.usuario_apellido}` : 'Sin asignar'}</span>
                    </div>
                    <div style="font-size: 14px; color: var(--text-primary); font-family: 'Outfit'; margin-top: 8px;">
                        <i data-lucide="clock" style="width: 14px; height: 14px; display: inline-block; vertical-align: middle; margin-right: 4px; color: var(--primary);"></i>
                        <span style="vertical-align: middle;">${formattedDate} hs</span>
                    </div>
                    
                    ${e.descripcion ? `
                        <div style="margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;">
                            <div style="font-weight: 600; font-size: 11px; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">Descripción</div>
                            <p style="margin: 0; font-size: 13px; color: var(--text-secondary); line-height: 1.5; white-space: pre-line;">${e.descripcion}</p>
                        </div>
                    ` : ''}

                    ${linkedGestionHtml}
                </div>
            `,
            showCancelButton: true,
            showDenyButton: true,
            confirmButtonText: '<i data-lucide="edit-2" style="width:14px; height:14px; display:inline; margin-right:4px;"></i> Editar',
            denyButtonText: '<i data-lucide="trash-2" style="width:14px; height:14px; display:inline; margin-right:4px;"></i> Eliminar',
            cancelButtonText: 'Cerrar',
            confirmButtonColor: 'var(--primary)',
            denyButtonColor: 'var(--danger)',
            cancelButtonColor: 'var(--border-color)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)'
        }).then(async (result) => {
            if (result.isConfirmed) {
                // Edit event trigger
                handleOpenEventModal(e);
            } else if (result.isDenied) {
                // Delete event trigger
                confirmDeleteEvent(e.id, e.titulo);
            }
        });

        if (window.lucide) window.lucide.createIcons();
    }

    // Modal Form (Create / Edit)
    async function handleOpenEventModal(eventObj = null, prefilledDateTime = null) {
        if (!window.Swal) return;

        // Ensure gestiones list is loaded
        await loadGestiones();

        const isEdit = !!eventObj;
        const modalTitle = isEdit ? 'Editar Evento de Agenda' : 'Nuevo Evento de Agenda';

        // Select prefill values
        const valTitulo = isEdit ? eventObj.titulo : '';
        const valDescripcion = isEdit ? (eventObj.descripcion || '') : '';
        const valTipo = isEdit ? eventObj.tipo : 'reunion';
        const valGestionId = isEdit ? (eventObj.gestion_id || '') : '';
        const valPersonaId = isEdit ? (eventObj.persona_id || '') : '';
        const valPersonaNombre = (isEdit && eventObj.persona_nombre) ? `${eventObj.persona_apellido}, ${eventObj.persona_nombre} (DNI: ${eventObj.persona_dni})` : '';
        
        let valDateTime = '';
        if (isEdit) {
            // "YYYY-MM-DD HH:MM:SS" -> "YYYY-MM-DDTHH:MM"
            valDateTime = eventObj.fecha_hora.replace(' ', 'T').slice(0, 16);
        } else if (prefilledDateTime) {
            valDateTime = prefilledDateTime;
        } else {
            // Prefill with tomorrow 10:00
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            valDateTime = `${tomorrow.toISOString().slice(0, 10)}T10:00`;
        }

        const MAX_VISIBLE_GESTIONES = 5;
        const formatGestionLabel = (g) => `DNI: ${g.persona_dni} - ${g.persona_apellido}, ${g.persona_nombre} (${g.tipo_nombre})`;
        const selectedGestion = valGestionId
            ? gestiones.find(g => parseInt(g.id, 10) === parseInt(valGestionId, 10))
            : null;
        const initialGestionLabel = selectedGestion ? formatGestionLabel(selectedGestion) : '-- No asociar a ninguna gestión --';
        let outsideClickHandler = null;

        const normalizeText = (value) =>
            String(value ?? '')
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '');

        const filterGestiones = (query) => {
            const normalizedQuery = normalizeText(query).trim();
            if (!normalizedQuery) return gestiones;
            const tokens = normalizedQuery.split(/\s+/);
            return gestiones.filter((g) => {
                const searchable = normalizeText(`${g.persona_dni ?? ''} ${g.persona_nombre ?? ''} ${g.persona_apellido ?? ''}`);
                return tokens.every((token) => searchable.includes(token));
            });
        };

        // Fetch usuarios if allowed
        let usuariosHtml = '';
        try {
            const res = await fetch(`${apiBase}/tenant/usuarios`);
            const data = await res.json();
            if (data.success && data.data) {
                const currentUser = store.getState().user;
                const valUsuarioId = isEdit ? (eventObj.usuario_id || currentUser.id) : currentUser.id;
                const options = data.data.map(u => 
                    `<option value="${u.id}" ${parseInt(u.id) === parseInt(valUsuarioId) ? 'selected' : ''}>${u.nombre} ${u.apellido} (${u.rol_nombre})</option>`
                ).join('');
                usuariosHtml = `
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Usuario Asignado</label>
                        <select id="modal-evt-usuario" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                            ${options}
                        </select>
                    </div>
                `;
            }
        } catch(e) {
            console.error('No se pudieron cargar los usuarios para el select de agenda');
        }

        window.Swal.fire({
            title: modalTitle,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            width: '550px',
            customClass: {
                popup: 'swal2-overflow-visible',
                htmlContainer: 'swal2-overflow-visible'
            },
            html: `
                <div style="text-align: left; display: flex; flex-direction: column; gap: 12px; margin-top: 10px;">
                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Título del Evento *</label>
                        <input type="text" id="modal-evt-titulo" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Reunión Barrial Alberdi" value="${valTitulo.replace(/"/g, '&quot;')}">
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Fecha y Hora *</label>
                            <input type="datetime-local" id="modal-evt-fecha" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${valDateTime}">
                        </div>
                        <div class="form-group">
                            <label class="form-label" style="color: var(--text-secondary);">Tipo de Evento</label>
                            <select id="modal-evt-tipo" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                                <option value="reunion" ${valTipo === 'reunion' ? 'selected' : ''}>Reunión</option>
                                <option value="recordatorio" ${valTipo === 'recordatorio' ? 'selected' : ''}>Recordatorio</option>
                                <option value="gestion" ${valTipo === 'gestion' ? 'selected' : ''}>Entrega / Gestión</option>
                                <option value="otro" ${valTipo === 'otro' ? 'selected' : ''}>Otro</option>
                            </select>
                        </div>
                    </div>

                    ${usuariosHtml}

                    <div class="form-group" style="position: relative;">
                        <label class="form-label" style="color: var(--text-secondary);">Vincular Ciudadano Directamente (Opcional)</label>
                        <div class="input-container">
                            <div class="input-icon">
                                <i data-lucide="search" style="width: 18px; height: 18px;"></i>
                            </div>
                            <input type="text" id="modal-evt-persona-search" class="form-input" placeholder="Buscar por DNI, Nombre o Apellido..." autocomplete="off" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${valPersonaNombre}">
                        </div>
                        <input type="hidden" id="modal-evt-persona-id" value="${valPersonaId}">
                        <div id="modal-evt-persona-suggestions" class="autocomplete-suggestions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: 9999; max-height: 200px; overflow-y: auto;"></div>
                    </div>

                    <div class="form-group" style="position: relative; z-index: 30;">
                        <label class="form-label" style="color: var(--text-secondary);">O Vincular a Gestión en Curso (Opcional)</label>
                        <input type="hidden" id="modal-evt-gestion" value="${escapeHtml(valGestionId)}">
                        <div id="modal-evt-gestion-select" style="position: relative;">
                            <button
                                type="button"
                                id="modal-evt-gestion-trigger"
                                class="form-input"
                                aria-haspopup="listbox"
                                aria-expanded="false"
                                style="width: 100%; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; text-align: left;"
                            >
                                <span id="modal-evt-gestion-label" style="color: ${selectedGestion ? 'var(--text-primary)' : 'var(--text-muted)'}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(initialGestionLabel)}</span>
                                <i data-lucide="chevron-down" style="width: 16px; height: 16px; color: var(--text-muted); flex-shrink: 0;"></i>
                            </button>
                            <div id="modal-evt-gestion-dropdown" class="crm-combo-dropdown" style="display: none; max-height: none; overflow: visible;">
                                <div style="position: relative; margin-bottom: 6px;">
                                    <input
                                        type="text"
                                        id="modal-evt-gestion-search"
                                        class="form-input"
                                        placeholder="Buscar por DNI, nombre o apellido..."
                                        autocomplete="off"
                                        style="height: 36px; margin: 0; padding: 6px 10px 6px 32px; font-size: 13px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);"
                                    >
                                    <span style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; display: flex;">
                                        <i data-lucide="search" style="width: 14px; height: 14px;"></i>
                                    </span>
                                </div>
                                <div id="modal-evt-gestion-options" role="listbox" style="display: flex; flex-direction: column; gap: 2px;"></div>
                                <div id="modal-evt-gestion-footer" style="display: none; padding: 6px 10px 2px; margin-top: 4px; border-top: 1px solid var(--border-color); font-size: 11px; color: var(--text-muted);"></div>
                            </div>
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">Descripción / Notas</label>
                        <textarea id="modal-evt-descripcion" class="form-input" style="padding: 10px 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); height: 80px; resize: none;" placeholder="Detalles de la reunión o recordatorio...">${valDescripcion}</textarea>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: isEdit ? 'Guardar Cambios' : 'Crear Evento',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--border-color)',
            didOpen: (popup) => {
                if (window.lucide) window.lucide.createIcons({ node: popup });
                const searchInput = document.getElementById('modal-evt-persona-search');
                const suggestionsBox = document.getElementById('modal-evt-persona-suggestions');
                const hiddenInput = document.getElementById('modal-evt-persona-id');

                // Searchable Gestión select (max 5 visible results)
                const gestionSelectWrap = document.getElementById('modal-evt-gestion-select');
                const gestionTrigger = document.getElementById('modal-evt-gestion-trigger');
                const gestionLabel = document.getElementById('modal-evt-gestion-label');
                const gestionDropdown = document.getElementById('modal-evt-gestion-dropdown');
                const gestionSearch = document.getElementById('modal-evt-gestion-search');
                const gestionOptionsEl = document.getElementById('modal-evt-gestion-options');
                const gestionFooterEl = document.getElementById('modal-evt-gestion-footer');
                const gestionHidden = document.getElementById('modal-evt-gestion');

                const closeGestionDropdown = () => {
                    if (!gestionDropdown || !gestionTrigger) return;
                    gestionDropdown.style.display = 'none';
                    gestionTrigger.setAttribute('aria-expanded', 'false');
                };

                const renderGestionOptions = (query = '') => {
                    if (!gestionOptionsEl || !gestionFooterEl) return;
                    const matches = filterGestiones(query);
                    const visible = matches.slice(0, MAX_VISIBLE_GESTIONES);
                    gestionOptionsEl.innerHTML = '';

                    if (!query.trim()) {
                        const clearItem = document.createElement('div');
                        const isNoneSelected = !gestionHidden.value;
                        clearItem.className = `crm-combo-item${isNoneSelected ? ' active' : ''}`;
                        clearItem.setAttribute('role', 'option');
                        clearItem.setAttribute('aria-selected', isNoneSelected ? 'true' : 'false');
                        clearItem.innerHTML = `<div style="font-size: 12px; color: var(--text-muted);">-- No asociar a ninguna gestión --</div>`;
                        clearItem.addEventListener('mousedown', (e) => {
                            e.preventDefault();
                            gestionHidden.value = '';
                            gestionLabel.textContent = '-- No asociar a ninguna gestión --';
                            gestionLabel.style.color = 'var(--text-muted)';
                            closeGestionDropdown();
                        });
                        gestionOptionsEl.appendChild(clearItem);
                    }

                    if (visible.length === 0) {
                        const emptyDiv = document.createElement('div');
                        emptyDiv.style.cssText = 'padding: 10px 12px; font-size: 13px; color: var(--text-muted); text-align: center;';
                        emptyDiv.textContent = 'No se encontraron gestiones.';
                        gestionOptionsEl.appendChild(emptyDiv);
                        gestionFooterEl.style.display = 'none';
                        return;
                    }

                    visible.forEach((g) => {
                        const item = document.createElement('div');
                        const isSelected = String(gestionHidden.value) === String(g.id);
                        item.className = `crm-combo-item${isSelected ? ' active' : ''}`;
                        item.setAttribute('role', 'option');
                        item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
                        item.innerHTML = `
                            <div style="min-width: 0;">
                                <div style="font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    ${escapeHtml(g.persona_apellido)}, ${escapeHtml(g.persona_nombre)}
                                </div>
                                <div style="font-size: 11px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    DNI: ${escapeHtml(g.persona_dni)} · ${escapeHtml(g.tipo_nombre)}
                                </div>
                            </div>
                        `;
                        item.addEventListener('mousedown', (e) => {
                            e.preventDefault();
                            gestionHidden.value = g.id;
                            gestionLabel.textContent = formatGestionLabel(g);
                            gestionLabel.style.color = 'var(--text-primary)';
                            closeGestionDropdown();
                        });
                        gestionOptionsEl.appendChild(item);
                    });

                    if (matches.length > MAX_VISIBLE_GESTIONES) {
                        gestionFooterEl.textContent = `Mostrando ${MAX_VISIBLE_GESTIONES} de ${matches.length} gestiones. Use el buscador para filtrar.`;
                        gestionFooterEl.style.display = 'block';
                    } else {
                        gestionFooterEl.style.display = 'none';
                    }
                };

                if (gestionTrigger && gestionDropdown && gestionSearch) {
                    gestionTrigger.addEventListener('click', () => {
                        if (gestionDropdown.style.display === 'none') {
                            renderGestionOptions(gestionSearch.value);
                            gestionDropdown.style.display = 'block';
                            gestionTrigger.setAttribute('aria-expanded', 'true');
                            gestionSearch.focus();
                        } else {
                            closeGestionDropdown();
                        }
                    });

                    gestionSearch.addEventListener('input', () => {
                        renderGestionOptions(gestionSearch.value);
                    });

                    gestionSearch.addEventListener('keydown', (e) => {
                        if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            closeGestionDropdown();
                            gestionTrigger.focus();
                        } else if (e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                        }
                    });
                }

                if (searchInput && suggestionsBox && hiddenInput) {
                    let timeout = null;

                    searchInput.addEventListener('input', () => {
                        clearTimeout(timeout);
                        const query = searchInput.value.trim();

                        if (query.length < 2) {
                            suggestionsBox.innerHTML = '';
                            suggestionsBox.style.display = 'none';
                            hiddenInput.value = '';
                            return;
                        }

                        timeout = setTimeout(async () => {
                            try {
                                const res = await fetch(`${apiBase}/social/personas?search=${encodeURIComponent(query)}`);
                                const json = await res.json();

                                if (json.success && json.data) {
                                    renderSuggestions(json.data);
                                }
                            } catch (err) {
                                console.error('Error fetching citizens for event:', err);
                            }
                        }, 300);
                    });

                    function renderSuggestions(filtered) {
                        suggestionsBox.innerHTML = '';
                        if (filtered.length === 0) {
                            suggestionsBox.innerHTML = `
                                <div style="padding: 10px 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
                                    Sin coincidencias.
                                </div>
                            `;
                            suggestionsBox.style.display = 'block';
                            return;
                        }

                        filtered.forEach(p => {
                            const div = document.createElement('div');
                            div.className = 'suggestion-item';
                            div.style.padding = '8px 12px';
                            div.style.cursor = 'pointer';
                            div.style.borderBottom = '1px solid var(--border-color)';
                            div.style.fontSize = '12px';
                            div.innerHTML = `<strong>${p.apellido}, ${p.nombre}</strong> <span style="font-size: 10px; margin-left: 8px;">(DNI: ${p.dni})</span>`;
                            
                            div.addEventListener('click', () => {
                                searchInput.value = `${p.apellido}, ${p.nombre} (DNI: ${p.dni})`;
                                hiddenInput.value = p.id;
                                suggestionsBox.innerHTML = '';
                                suggestionsBox.style.display = 'none';
                            });

                            suggestionsBox.appendChild(div);
                        });

                        suggestionsBox.style.display = 'block';
                    }

                    // Close suggestions and gestión dropdown when clicking outside
                }

                outsideClickHandler = (e) => {
                    if (suggestionsBox && searchInput && e.target !== searchInput && !suggestionsBox.contains(e.target)) {
                        suggestionsBox.style.display = 'none';
                    }
                    if (gestionSelectWrap && !gestionSelectWrap.contains(e.target)) {
                        closeGestionDropdown();
                    }
                };
                document.addEventListener('mousedown', outsideClickHandler);
            },
            willClose: () => {
                if (outsideClickHandler) {
                    document.removeEventListener('mousedown', outsideClickHandler);
                    outsideClickHandler = null;
                }
            },
            preConfirm: () => {
                const titulo = document.getElementById('modal-evt-titulo').value.trim();
                const fechaRaw = document.getElementById('modal-evt-fecha').value;
                const tipo = document.getElementById('modal-evt-tipo').value;
                const gestionId = document.getElementById('modal-evt-gestion').value;
                const personaId = document.getElementById('modal-evt-persona-id').value;
                const descripcion = document.getElementById('modal-evt-descripcion').value.trim();
                const usuarioSelect = document.getElementById('modal-evt-usuario');
                const usuarioId = usuarioSelect ? usuarioSelect.value : store.getState().user.id;

                if (!titulo) {
                    window.Swal.showValidationMessage('El título es obligatorio.');
                    return false;
                }
                if (!fechaRaw) {
                    window.Swal.showValidationMessage('La fecha y la hora son obligatorias.');
                    return false;
                }

                // Format "YYYY-MM-DDTHH:MM" -> "YYYY-MM-DD HH:MM:00"
                const fecha_hora = fechaRaw.replace('T', ' ') + ':00';

                return { titulo, fecha_hora, tipo, gestion_id: gestionId, persona_id: personaId, descripcion, usuario_id: usuarioId };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const formData = result.value;
                try {
                    const payload = {
                        titulo: formData.titulo,
                        fecha_hora: formData.fecha_hora,
                        tipo: formData.tipo
                    };
                    if (formData.gestion_id) payload.gestion_id = formData.gestion_id;
                    if (formData.persona_id) payload.persona_id = formData.persona_id;
                    if (formData.descripcion) payload.descripcion = formData.descripcion;
                    if (formData.usuario_id) payload.usuario_id = formData.usuario_id;

                    const url = isEdit 
                        ? `${apiBase}/agenda/eventos/${eventObj.id}` 
                        : `${apiBase}/agenda/eventos`;

                    const res = await fetch(url, {
                        method: 'POST', // Use POST for inserts/updates
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify(payload)
                    });

                    const json = await res.json();
                    if (json.success) {
                        toast.success(
                            isEdit ? 'Evento Actualizado' : '¡Evento Creado!', 
                            `"${formData.titulo}" se guardó correctamente.`
                        );
                        loadEvents();
                    } else {
                        toast.error('Error al guardar', json.error || 'No se pudo guardar el evento.');
                    }
                } catch (error) {
                    console.error('Error saving event:', error);
                    toast.error('Error de red', 'No se pudo conectar con el servidor.');
                }
            }
        });
    }

    // Confirm and Delete Event API call
    function confirmDeleteEvent(id, titulo) {
        if (!window.Swal) return;

        window.Swal.fire({
            title: '¿Confirmás eliminar el evento?',
            text: `Vas a borrar de forma definitiva "${titulo}" de tu agenda.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, Eliminar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'var(--danger)',
            cancelButtonColor: 'var(--border-color)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const res = await fetch(`${apiBase}/agenda/eventos/${id}`, {
                        method: 'DELETE',
                        headers: {
                            'X-Requested-With': 'XMLHttpRequest'
                        }
                    });
                    const json = await res.json();
                    if (json.success) {
                        toast.success('Evento Eliminado', `"${titulo}" fue borrado con éxito.`);
                        loadEvents();
                    } else {
                        toast.error('Error', json.error || 'No se pudo eliminar el evento.');
                    }
                } catch (error) {
                    console.error('Error deleting event:', error);
                    toast.error('Error de red', 'No se pudo comunicar con el servidor.');
                }
            }
        });
    }

    // Trigger first load
    await loadEvents();
}

