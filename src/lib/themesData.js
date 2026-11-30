// Colores de cada tema. Archivo SIN 'use client' para que layout.js (servidor) pueda leerlo
// y aplicar el tema antes de que se pinte la página. Para añadir un tema, basta con añadirlo aquí.
export const THEMES = {

  // ─────────────────────────────────────────────────────────────────────────
  // 🌾 WARM LINEN — Lino crema, arena tostada, terracota y salvia
  // ─────────────────────────────────────────────────────────────────────────
  linen: {
    name: 'Warm Linen',
    themeColor: '#F4EFE6',          // = --bg-primary → status bar integrada
    emoji: '🌾',
    preview: ['#F4EFE6', '#DACBB8', '#A4684B', '#6B8068'],
    vars: {
      // Fondos
      '--bg-primary': '#F4EFE6',
      '--bg-secondary': '#EEE7DC',
      '--bg-pattern': '',
      '--bg-pattern-size': '360px',
      // Tarjetas
      '--bg-card': '#FAF7F2',
      '--bg-dark-card': '#2C241E',
      '--bg-plastic': '#DACBB8',     // base de las tarjetas de plástico (Mis Tarjetas)
      '--bg-glass': 'rgba(250,247,242,0.82)',   // vidrio cálido translúcido
      '--border-glass': 'rgba(120,100,82,0.16)',
      '--radius-xl': '28px',
      // Navegación
      '--sidebar-bg': '#F8F4ED',
      '--sidebar-border': 'rgba(120,100,82,0.18)',
      '--progress-track': '#E6E0D6',
      // Inputs — claramente más blancos que el vidrio del modal
      '--input-bg': 'rgba(255,255,255,0.88)',
      // Acentos
      '--accent-main': '#A4684B',
      '--accent-green': '#6B8068',
      '--accent-terra': '#A4684B',
      '--accent-blue': '#4A6898',
      '--accent-rose': '#A85050',
      '--accent-violet': '#6858A0',
      '--accent-gold': '#A87028',
      '--accent-danger': '#A83030',
      // Tipografía — jerarquía oscura sobre fondo claro
      '--text-primary': '#1E1A16',   // máximo contraste: títulos
      '--text-secondary': '#4A3C30',   // medio: datos y filas
      '--text-muted': '#7A6A5C',   // suave: etiquetas e inputs
      '--text-on-dark': 'rgba(255,255,255,0.95)',
      // Efectos
      '--glass-blur': '14px',
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 🤍 CRISP STONE — Piedra clara, blanco limpio, tinta casi negra
  // ─────────────────────────────────────────────────────────────────────────
  stone: {
    name: 'Crisp Stone',
    themeColor: '#F5F5F4',          // = --bg-primary → status bar integrada
    emoji: '🤍',
    preview: ['#F5F5F4', '#1C1917', '#FFFFFF', '#059669'],
    vars: {
      // Fondos
      '--bg-primary': '#F5F5F4',
      '--bg-secondary': '#FAFAF9',     // casi blanco: recuadros limpios sobre la tarjeta (con borde)
      '--bg-pattern': '',
      '--bg-pattern-size': '360px',
      // Tarjetas
      '--bg-card': '#FFFFFF',
      '--bg-dark-card': '#18181B',
      '--bg-plastic': '#E7E5E4',     // base de las tarjetas de plástico (Mis Tarjetas)
      '--bg-glass': 'rgba(255,255,255,0.85)',
      '--border-glass': 'rgba(231,229,228,0.9)',
      '--radius-xl': '16px',
      // Navegación
      '--sidebar-bg': '#FAFAF9',
      '--sidebar-border': 'rgba(231,229,228,0.9)',
      '--progress-track': '#E7E5E4',
      // Inputs
      '--input-bg': '#FFFFFF',
      // Acentos
      '--accent-main': '#1C1917',
      '--accent-green': '#059669',
      '--accent-terra': '#C2410C',     // naranja (avisos); antes era casi igual que --accent-rose
      '--accent-blue': '#4338CA',
      '--accent-rose': '#E11D48',
      '--accent-violet': '#6D28D9',
      '--accent-gold': '#F5B301',      // amarillo ámbar (próxima cuota, avisos suaves)
      '--accent-danger': '#DC2626',
      // Tipografía
      '--text-primary': '#1C1917',
      '--text-secondary': '#44403C',
      '--text-muted': '#78716C',
      '--text-on-dark': '#FFFFFF',
      // Efectos
      '--glass-blur': '12px',
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 🌊 OCEAN SLATE — Cielo atlántico, espuma, profundidad marina
  // ─────────────────────────────────────────────────────────────────────────
  ocean: {
    name: 'Ocean Slate',
    themeColor: '#D6EEF5',          // = --bg-primary
    emoji: '🌊',
    preview: ['#D6EEF5', '#0882A8', '#EDF7FB', '#0B1C2E'],
    vars: {
      '--bg-primary': '#D6EEF5',
      '--bg-secondary': '#EDF7FB',
      '--bg-pattern': '',
      '--bg-pattern-size': '360px',
      '--bg-card': '#FAFEFF',
      '--bg-dark-card': '#0B1C2E',
      '--bg-plastic': '#C8E3EC',     // base de las tarjetas de plástico (Mis Tarjetas)
      '--bg-glass': 'rgba(230,246,252,0.76)',
      '--border-glass': 'rgba(8,130,168,0.20)',
      '--radius-xl': '28px',
      '--sidebar-bg': '#E8F5FA',
      '--sidebar-border': 'rgba(8,130,168,0.22)',
      '--progress-track': '#C8E8F2',
      '--input-bg': 'rgba(255,255,255,0.82)',
      '--accent-main': '#0882A8',
      '--accent-green': '#0D9E74',
      '--accent-terra': '#E8703A',
      '--accent-blue': '#2F7FD4',
      '--accent-rose': '#D64F8A',
      '--accent-violet': '#6248C8',
      '--accent-gold': '#C88A10',
      '--accent-danger': '#D63030',
      '--text-primary': '#0B1C2E',
      '--text-secondary': '#1C3A52',
      '--text-muted': '#5C7A90',
      '--text-on-dark': 'rgba(255,255,255,0.95)',
      '--glass-blur': '14px',
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 🌿 GREEN HARMONY — Dosel selvático, lima vibrante, tierra oscura
  // ─────────────────────────────────────────────────────────────────────────
  auroraGlass: {
  name: 'Aurora Glass',
  themeColor: '#0B1120',          // = --bg-primary → status bar integrada
  emoji: '🌌',
  preview: ['#0B1120', '#00E5FF', '#1E293B', '#FFFFFF'],
  vars: {
    // Fondos — azul oscuro muy profundo, estilo dashboard financiero nocturno
    '--bg-primary': '#0B1120',
    '--bg-secondary': '#0F172A',
    '--bg-pattern': '',
    '--bg-pattern-size': '360px',
    // Tarjetas — paneles oscuros para dar base al vidrio
    '--bg-card': '#1E293B',
    '--bg-dark-card': '#0B1120',
    '--bg-plastic': '#26344A',     // base de las tarjetas de plástico (Mis Tarjetas)
    '--bg-glass': 'rgba(30, 41, 59, 0.65)',   // vidrio oscuro translúcido
    '--border-glass': 'rgba(255, 255, 255, 0.12)', // reflejo blanco sutil en el borde
    '--radius-xl': '24px',
    // Navegación
    '--sidebar-bg': '#0F172A',
    '--sidebar-border': 'rgba(255, 255, 255, 0.08)',
    '--progress-track': 'rgba(255, 255, 255, 0.1)', // gris semitransparente para el fondo de la barra
    // Inputs
    '--input-bg': 'rgba(15, 23, 42, 0.6)',
    // Acentos — colores neón vibrantes que contrastan con la oscuridad
    '--accent-main': '#00E5FF',     // Cyan brillante
    '--accent-green': '#34D399',    // Verde neón de la barra de progreso
    '--accent-terra': '#D97706',    // Tono ámbar/tierra para el fondo de la alerta
    '--accent-blue': '#38BDF8',     // Azul vibrante de la barra "Sin asignar"
    '--accent-rose': '#F43F5E',     // Rojo/rosa fuerte para errores
    '--accent-violet': '#A78BFA',   
    '--accent-gold': '#FCD34D',     // Amarillo claro del texto/icono de alerta
    '--accent-danger': '#EF4444',
    // Tipografía — blancos y grises claros para máxima legibilidad
    '--text-primary': '#F8FAFC',    // Blanco puro para números grandes
    '--text-secondary': '#CBD5E1',  // Gris claro para subtítulos
    '--text-muted': '#94A3B8',      // Gris medio/azulado para etiquetas ("Ingreso del mes")
    '--text-on-dark': '#FFFFFF',
    // Efectos
    '--glass-blur': '20px',         // Desenfoque alto para ese efecto "esmerilado" suave
  }
},
  // ─────────────────────────────────────────────────────────────────────────
  // 🕶️ FORGED CARBON — Acero bruñido, oro antiguo, carbono puro
  // ─────────────────────────────────────────────────────────────────────────
  carbon: {
    name: 'Forged Carbon',
    themeColor: '#080808',          // = --bg-primary
    emoji: '🕶️',
    preview: ['#080808', '#C8A020', '#181818', '#E8E8E8'],
    vars: {
      '--bg-primary': '#080808',
      '--bg-secondary': '#121212',
      '--bg-pattern': '',
      '--bg-pattern-size': '360px',
      '--bg-card': '#181818',
      '--bg-dark-card': '#050505',
      '--bg-plastic': '#242424',     // base de las tarjetas de plástico (Mis Tarjetas)
      '--bg-glass': 'rgba(16,16,16,0.88)',      // vidrio oscuro translúcido
      '--border-glass': 'rgba(255,255,255,0.07)',
      '--radius-xl': '28px',
      '--sidebar-bg': '#0A0A0A',
      '--sidebar-border': 'rgba(255,255,255,0.06)',
      '--progress-track': '#262626',
      '--input-bg': '#222222',                  // más claro que card: resalta
      '--accent-main': '#C8A020',
      // Acentos CORREGIDOS: más saturados para ser legibles sobre #181818
      '--accent-green': '#4A8A58',
      '--accent-terra': '#C06830',
      '--accent-blue': '#4A6A9A',
      '--accent-rose': '#A85050',
      '--accent-violet': '#7058A8',
      '--accent-gold': '#D4AF37',
      '--accent-danger': '#B02020',
      // Tríada tipográfica: off-white dorado (no gris genérico) sobre carbono puro
      // --bg-card: #181818 | WCAG AA mínimo 4.5:1 sobre card
      '--text-primary': '#EDE8D8',   // off-white ámbar  — ratio vs #181818 ≈ 17:1
      '--text-secondary': '#BCAC88',   // piedra dorada    — ratio vs #181818 ≈  8.5:1
      '--text-muted': '#9A8848',   // oro ceniza       — ratio vs #181818 ≈  4.5:1 (WCAG AA)
      '--text-on-dark': 'rgba(255,255,255,0.95)',
      '--glass-blur': '14px',
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 🌌 DUSK VIOLET — Catppuccin nocturno, neblina púrpura
  // ─────────────────────────────────────────────────────────────────────────
  dusk: {
    name: 'Dusk Violet',
    themeColor: '#1E1E2E',          // = --bg-primary
    emoji: '🌌',
    preview: ['#1E1E2E', '#CBA6F7', '#2A2739', '#CDD6F4'],
    vars: {
      '--bg-primary': '#1E1E2E',
      '--bg-secondary': '#313244',
      '--bg-pattern': '',
      '--bg-pattern-size': '360px',
      '--bg-card': '#2A2739',
      '--bg-dark-card': '#11111B',
      '--bg-plastic': '#3A3750',     // base de las tarjetas de plástico (Mis Tarjetas)
      '--bg-glass': 'rgba(42,39,57,0.76)',      // vidrio violeta translúcido
      '--border-glass': 'rgba(205,214,244,0.12)',
      '--radius-xl': '28px',
      '--sidebar-bg': '#181825',
      '--sidebar-border': 'rgba(205,214,244,0.08)',
      '--progress-track': 'rgba(49,50,68,0.80)',
      '--input-bg': 'rgba(55,56,76,0.95)',      // más opaco que glass: resalta
      '--accent-main': '#CBA6F7',
      '--accent-green': '#A6E3A1',
      '--accent-terra': '#FAB387',
      '--accent-blue': '#89B4FA',
      '--accent-rose': '#F38BA8',
      '--accent-violet': '#B4BEFE',
      '--accent-gold': '#F9E2AF',
      '--accent-danger': '#F38BA8',
      '--text-primary': '#CDD6F4',
      '--text-secondary': '#BAC2DE',
      '--text-muted': '#6C7086',
      '--text-on-dark': '#1E1E2E',
      '--glass-blur': '14px',
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 🌸 ROSE BLOOM — Peonía apagada, seda nude, malva profundo — PREMIUM
  // ─────────────────────────────────────────────────────────────────────────
  silk: {
    name: 'Rose Bloom',
    themeColor: '#E8D2D8',          // = --bg-primary
    emoji: '🌸',
    preview: ['#E8D2D8', '#A8486A', '#FBF4F6', '#281820'],
    vars: {
      // Fondos — rosa desaturado elegante, no pastel chillón
      '--bg-primary': '#E8D2D8',
      '--bg-secondary': '#F2E5EA',
      '--bg-pattern': '',
      '--bg-pattern-size': '360px',
      // Tarjetas — blanco marfil con tinte rosado mínimo
      '--bg-card': '#FBF4F6',
      '--bg-dark-card': '#281820',
      '--bg-plastic': '#E3C9D0',     // base de las tarjetas de plástico (Mis Tarjetas)
      '--bg-glass': 'rgba(248,242,245,0.78)',   // vidrio rosado suave
      '--border-glass': 'rgba(168,72,106,0.18)',
      '--radius-xl': '28px',
      // Navegación
      '--sidebar-bg': '#F5ECF0',
      '--sidebar-border': 'rgba(168,72,106,0.15)',
      '--progress-track': '#DEC8CE',
      // Inputs — más blancos que el modal: claramente diferenciables
      '--input-bg': 'rgba(255,255,255,0.85)',
      // Acentos — desaturados y profundos (premium, no pop art)
      '--accent-main': '#A8486A',
      '--accent-green': '#5A7A4A',
      '--accent-terra': '#A87050',
      '--accent-blue': '#6070A8',
      '--accent-rose': '#C04068',
      '--accent-violet': '#8050A8',
      '--accent-gold': '#A88038',
      '--accent-danger': '#A02840',
      // Tipografía — jerarquía oscura sobre blanco marfil
      '--text-primary': '#281820',   // casi negro-vino: máximo contraste
      '--text-secondary': '#4A2838',   // malva oscuro: registros y datos
      '--text-muted': '#8A6878',   // polvoriento: etiquetas e inputs
      '--text-on-dark': 'rgba(255,255,255,0.95)',
      // Efectos
      '--glass-blur': '14px',
    }
  }

}
