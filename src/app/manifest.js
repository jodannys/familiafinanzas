export default function manifest() {
  return {
    name: 'Finanzas Personales',
    short_name: 'Finanzas',
    description: 'Control financiero familiar',
    start_url: '/',
    display: 'standalone',
    // Color de fondo de la app (Warm Linen), no el del logo: Android pinta con él la barra
    // de navegación del sistema y la pantalla de carga (con violeta salía una franja morada).
    // El color de la barra de estado lo cambia el tema activo en tiempo real (meta theme-color).
    background_color: '#F4EFE6',
    theme_color: '#F4EFE6',
    orientation: 'portrait',
    // Logo violeta (casa + barras). PNG para móviles que no aceptan SVG;
    // la versión "maskable" lleva margen para que Android no recorte el dibujo.
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
