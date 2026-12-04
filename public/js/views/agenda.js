/* AGENDA & CALENDAR VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

const apiBase = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public/api' 
    : '/api';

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
        <div class="main-layout">
            <!-- Sidebar -->
            <aside class="sidebar">
                <div class="brand-logo" style="width: 48px; height: 48px; margin-bottom: 24px;">
                    <i data-lucide="globe"></i>
                </div>
                <h3 style="font-family: 'Outfit'; font-size: 18px; margin-bottom: 4px;">${user.organizacion}</h3>
                <p style="color: var(--text-muted); font-size: 12px; margin-bottom: 32px; text-transform: uppercase; letter-spacing: 0.05em;">
                    <i data-lucide="map-pin" style="width: 12px; height: 12px; display: inline; vertical-align: middle; margin-right: 4px;"></i>${user.sede || 'Sede Central'}
                </p>

                <!-- Sidebar navigation menu -->
                <nav style="display: flex; flex-direction: column; gap: 8px; flex-grow: 1;">
                    <a href="/inicio" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="home"></i>
                        <span>Inicio</span>
                    </a>
                    <a href="/dashboard" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="layout-dashboard"></i>
                        <span>Dashboard / Métricas</span>
                    </a>
                    <a href="/territorio" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="map"></i>
                        <span>Territorio</span>
                    </a>
                    <a href="/personas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="users"></i>
                        <span>Personas</span>
                    </a>
                    <a href="/habitantes" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="file-spreadsheet"></i>
                        <span>Habitantes (Padrón)</span>
                    </a>
                    <a href="/punteros" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="shield"></i>
                        <span>Punteros Políticos</span>
                    </a>
</a>
                    <a href="/gestiones" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="activity"></i>
                        <span>Gestiones</span>
                    </a>
                    
                    <a href="/configuracion" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="sliders"></i>
                        <span>Configuración</span>
                    </a>
                    <a href="/agenda" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
                        <i data-lucide="calendar"></i>
                        <span>Agenda y Actividades</span>
                    </a>
                    <a href="/encuestas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="bar-chart-3"></i>
                        <span>Encuestas y Sondeos</span>
                    </a>
                    <a href="/campanas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="flag"></i>
                        <span>Campañas Políticas</span>
                    </a>
                </nav>

                <!-- Sidebar Footer User Profile -->
                <div style="border-top: 1px solid var(--border-color); padding-top: 16px; margin-top: auto; display: flex; align-items: center; justify-content: space-between;">
                    <div style="text-align: left; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding-right: 8px;">
                        <div style="font-weight: 600; font-size: 14px; text-overflow: ellipsis; overflow: hidden;">${user.nombre} ${user.apellido}</div>
                        <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; font-family: 'Outfit';">${user.rol}</div>
                    </div>
                    <button id="logout-btn" class="toast-close" style="width: 32px; height: 32px; flex-shrink: 0;" title="Cerrar Sesión">
                        <i data-lucide="log-out" style="color: var(--danger);"></i>
                    </button>
                </div>
            </aside>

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
                        <div style="display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; font-weight: 600; font-size: 11px; text-transform: uppercase; color: var(--text-muted); padding-bottom: 8px; border-bottom: 1px solid var(--border-color); gap: 8px;">
                            <div>Lun</div>
                            <div>Mar</div>
                            <div>Mié</div>
                            <div>Jue</div>
                            <div>Vie</div>
                            <div>Sáb</div>
                            <div>Dom</div>
                        </div>

                        <!-- Grilla de días -->
                        <div id="calendar-days-grid" style="display: grid; grid-template-columns: repeat(7, 1fr); grid-template-rows: repeat(6, 1fr); flex-grow: 1; gap: 8px; margin-top: 8px;">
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
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Attach DOM Listeners
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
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
        div.style.minHeight = '80px';
        div.style.cursor = 'pointer';
        div.style.transition = 'all 0.2s ease';
        div.style.opacity = isCurrentMonth ? '1' : '0.4';

        // Hover animations
        div.addEventListener('mouseenter', () => {
            div.style.borderColor = isToday ? 'var(--primary)' : 'rgba(255,255,255,0.15)';
            div.style.background = isToday ? 'rgba(59, 130, 246, 0.12)' : 'rgba(255, 255, 255, 0.03)';
        });
        div.addEventListener('mouseleave', () => {
            div.style.borderColor = isToday ? 'var(--primary)' : 'rgba(255, 255, 255, 0.03)';
            div.style.background = isToday 
                ? 'rgba(59, 130, 246, 0.08)' 
                : (isCurrentMonth ? 'rgba(255, 255, 255, 0.01)' : 'rgba(0, 0, 0, 0.15)');
        });

        // Day label
        const dayLabel = document.createElement('span');
        dayLabel.innerText = dayNum;
        dayLabel.style.fontSize = '12px';
        dayLabel.style.fontWeight = isToday ? '700' : '500';
        dayLabel.style.color = isToday ? 'var(--primary-light)' : (isCurrentMonth ? 'var(--text-primary)' : 'var(--text-muted)');
        dayLabel.style.marginBottom = '6px';
        dayLabel.style.alignSelf = 'flex-start';
        if (isToday) {
            dayLabel.style.background = 'var(--primary-soft)';
            dayLabel.style.padding = '2px 6px';
            dayLabel.style.borderRadius = '4px';
        }
        div.appendChild(dayLabel);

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
        eventsContainer.style.gap = '4px';
        eventsContainer.style.flexGrow = '1';
        eventsContainer.style.overflow = 'hidden';

        dayEvents.slice(0, 3).forEach(e => {
            const eventBadge = document.createElement('div');
            eventBadge.style.fontSize = '10px';
            eventBadge.style.padding = '2px 6px';
            eventBadge.style.borderRadius = '3px';
            eventBadge.style.whiteSpace = 'nowrap';
            eventBadge.style.textOverflow = 'ellipsis';
            eventBadge.style.overflow = 'hidden';
            eventBadge.style.fontWeight = '600';
            eventBadge.style.maxWidth = '100%';

            let badgeBg = 'rgba(255,255,255,0.05)';
            let badgeColor = 'var(--text-primary)';

            if (e.tipo === 'reunion') {
                badgeBg = 'rgba(59, 130, 246, 0.15)';
                badgeColor = '#93c5fd';
            } else if (e.tipo === 'recordatorio') {
                badgeBg = 'rgba(234, 179, 8, 0.15)';
                badgeColor = '#fde047';
            } else if (e.tipo === 'gestion') {
                badgeBg = 'rgba(239, 68, 68, 0.15)';
                badgeColor = '#fca5a5';
            } else if (e.tipo === 'otro') {
                badgeBg = 'rgba(16, 185, 129, 0.15)';
                badgeColor = '#6ee7b7';
            }

            eventBadge.style.color = badgeColor;
            
            let userStr = e.usuario_nombre ? ` (${e.usuario_nombre} ${e.usuario_apellido})` : '';
            eventBadge.innerText = `${e.titulo}${userStr}`;
            eventBadge.title = `${e.titulo}${userStr} (${e.fecha_hora.split(' ')[1].slice(0, 5)}hs)`;

            eventBadge.addEventListener('click', (evt) => {
                evt.stopPropagation();
                handleOpenEventDetail(e);
            });

            eventsContainer.appendChild(eventBadge);
        });

        // If more than 3 events, show indicator
        if (dayEvents.length > 3) {
            const moreIndicator = document.createElement('div');
            moreIndicator.style.fontSize = '9px';
            moreIndicator.style.color = 'var(--text-muted)';
            moreIndicator.style.fontWeight = '600';
            moreIndicator.style.textAlign = 'right';
            moreIndicator.innerText = `+${dayEvents.length - 3} más`;
            eventsContainer.appendChild(moreIndicator);
        }

        div.appendChild(eventsContainer);

        // Click card to create event
        div.addEventListener('click', () => {
            const prefilledDateTime = `${dateStr}T10:00`;
            handleOpenEventModal(null, prefilledDateTime);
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

        // Generate option elements for Gestiones selector
        let gestionesOptions = '<option value="">-- No asociar a ninguna gestión --</option>';
        gestiones.forEach(g => {
            const selected = parseInt(valGestionId) === parseInt(g.id) ? 'selected' : '';
            gestionesOptions += `
                <option value="${g.id}" ${selected}>
                    DNI: ${g.persona_dni} - ${g.persona_apellido}, ${g.persona_nombre} (${g.tipo_nombre})
                </option>
            `;
        });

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

                    <div class="form-group">
                        <label class="form-label" style="color: var(--text-secondary);">O Vincular a Gestión en Curso (Opcional)</label>
                        <select id="modal-evt-gestion" class="form-input" style="padding-left: 16px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                            ${gestionesOptions}
                        </select>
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
            didOpen: () => {
                if (window.lucide) window.lucide.createIcons();
                const searchInput = document.getElementById('modal-evt-persona-search');
                const suggestionsBox = document.getElementById('modal-evt-persona-suggestions');
                const hiddenInput = document.getElementById('modal-evt-persona-id');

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

                    // Close suggestions when clicking outside
                    document.addEventListener('click', (e) => {
                        if (e.target !== searchInput && e.target !== suggestionsBox) {
                            suggestionsBox.style.display = 'none';
                        }
                    });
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
                    const params = new URLSearchParams();
                    params.append('titulo', formData.titulo);
                    params.append('fecha_hora', formData.fecha_hora);
                    params.append('tipo', formData.tipo);
                    if (formData.gestion_id) params.append('gestion_id', formData.gestion_id);
                    if (formData.persona_id) params.append('persona_id', formData.persona_id);
                    if (formData.descripcion) params.append('descripcion', formData.descripcion);
                    if (formData.usuario_id) params.append('usuario_id', formData.usuario_id);

                    const url = isEdit 
                        ? `${apiBase}/agenda/eventos/${eventObj.id}` 
                        : `${apiBase}/agenda/eventos`;

                    const res = await fetch(url, {
                        method: 'POST', // Use POST for inserts/updates
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: params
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

async function handleLogout() {
    try {
        const response = await fetch(`${apiBase}/auth/logout`, {
            method: 'POST',
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        });

        const data = await response.json();

        if (data.success) {
            toast.success('Sesión Cerrada', 'Hasta luego.');
            store.clearUser();
        } else {
            toast.error('Error', 'Ocurrió un error al cerrar la sesión.');
        }
    } catch (error) {
        console.error('Logout error:', error);
        toast.error('Error', 'No pudimos conectarnos al servidor.');
    }
}
