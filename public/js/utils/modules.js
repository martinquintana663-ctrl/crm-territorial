export const MODULE_CATALOG = [
    {
        key: 'dashboard',
        title: 'Dashboard / Métricas',
        icon: 'bar-chart-3',
        shortDesc: 'Tablero de indicadores, estadísticas territoriales y métricas por escuela.',
        features: [
            'Visualizá métricas clave de ciudadanos, gestiones activas y cobertura territorial en tiempo real.',
            'Consultá estadísticas por escuela de votación, circuito electoral y distribución demográfica.',
            'Analizá la evolución de asistencia y demanda por barrio o localidad.',
            'Exportá resúmenes ejecutivos para seguimiento de gestión.'
        ]
    },
    {
        key: 'territorio',
        title: 'Territorio',
        icon: 'map-pin',
        shortDesc: 'Mapa interactivo, geolocalización de ciudadanos, escuelas y mapa de calor.',
        features: [
            'Visualizá en el mapa interactivo a todos los ciudadanos geolocalizados diferenciados por estado de ayuda y punteros.',
            'Ubicá escuelas electorales y filtrá votantes por circuito, edad y asistencias recibidas.',
            'Activá la capa de mapa de calor (heatmap) para detectar zonas de mayor densidad o necesidad.',
            'Buscá rápidamente por DNI o nombre para centrar el mapa y abrir la ficha del ciudadano.'
        ]
    },
    {
        key: 'personas',
        title: 'Personas',
        icon: 'users',
        shortDesc: 'Padrón de ciudadanos, fichas completas, grupos familiares, notas y visitas.',
        features: [
            'Administrá el padrón completo con búsqueda rápida por DNI, nombre, barrio o circuito.',
            'Accedé a la ficha integral de cada ciudadano con datos personales, electorales y domicilio georreferenciado.',
            'Agrupá ciudadanos en núcleos familiares y registrá notas o visitas domiciliarias en su línea de tiempo.',
            'Etiquetá perfiles para segmentar y dar seguimiento personalizado.'
        ]
    },
    {
        key: 'punteros',
        title: 'Punteros Políticos',
        icon: 'network',
        shortDesc: 'Red de referentes territoriales, asignación de votantes y seguimiento de estructura.',
        features: [
            'Gestioná el listado de referentes y punteros políticos de tu organización.',
            'Asigná votantes a cada referente y consultá su padrón detallado de personas a cargo.',
            'Medí el alcance territorial y la actividad de cada referente en tiempo real.',
            'Organizá la estructura territorial por zona, barrio o circuito.'
        ]
    },
    {
        key: 'gestiones',
        title: 'Gestiones',
        icon: 'clipboard-list',
        shortDesc: 'Seguimiento de pedidos, entregas de asistencia, estados, notas y adjuntos.',
        features: [
            'Registrá y seguí solicitudes de asistencia social o territorial vinculadas a cada ciudadano.',
            'Actualizá estados (pendiente, en proceso, entregada/resuelta) con historial completo.',
            'Adjuntá archivos, comprobantes y notas internas de seguimiento por cada gestión.',
            'Filtrá por tipo de asistencia, estado o fechas para priorizar entregas.'
        ]
    },
    {
        key: 'configuracion',
        title: 'Configuración',
        icon: 'sliders-horizontal',
        shortDesc: 'Tipos de asistencia, datos de organización, usuarios del panel, roles y permisos.',
        features: [
            'Personalizá el catálogo de tipos de asistencia y parámetros de tu organización.',
            'Creá y administrá usuarios del panel con sus sedes asignadas.',
            'Definí roles personalizados con permisos granulares por módulo y acción.',
            'Controlá accesos y revocación de sesiones de forma centralizada.'
        ]
    },
    {
        key: 'agenda',
        title: 'Agenda y Actividades',
        icon: 'calendar',
        shortDesc: 'Calendario mensual de reuniones, recordatorios y tareas vinculadas a gestiones.',
        features: [
            'Organizá reuniones, recordatorios y entregas en un calendario mensual claro y ordenado.',
            'Filtrá actividades por tipo y visualizá los próximos eventos desde el panel lateral.',
            'Vinculá eventos directamente a ciudadanos o gestiones en curso.',
            'Consultá el detalle completo diario de todas las actividades agendadas por responsable.'
        ]
    },
    {
        key: 'encuestas',
        title: 'Encuestas y Sondeos',
        icon: 'pie-chart',
        shortDesc: 'Diseño de encuestas, relevamiento móvil offline, importación CSV y análisis IA.',
        features: [
            'Creá encuestas personalizadas con múltiples tipos de preguntas y compartilas mediante enlace público.',
            'Usá el modo Encuestador Móvil para relevar datos en territorio incluso sin conexión.',
            'Importá bases de datos externas desde CSV y visualizá gráficos de resultados en tiempo real.',
            'Generá análisis inteligentes con IA sobre tendencias y conclusiones de cada sondeo.'
        ]
    },
    {
        key: 'campanas',
        title: 'Campañas Políticas',
        icon: 'flag',
        shortDesc: 'Planificación de campañas, objetivos, equipos, segmentación, mapa y comparador IA.',
        features: [
            'Planificá campañas territoriales con objetivos cuantitativos y seguimiento de avance.',
            'Armá equipos de trabajo, registrá actividades de campo y contactos realizados.',
            'Segmentá el padrón por territorio o perfil y visualizá el despliegue en el mapa.',
            'Compará rendimiento entre campañas y obtené recomendaciones estratégicas con IA.'
        ]
    }
];

export function getModuleMeta(moduleKey) {
    return MODULE_CATALOG.find(m => m.key === moduleKey) || null;
}
