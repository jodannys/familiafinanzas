export default function manifest() {
  return {
    name: 'Economía del Hogar',
    short_name: 'Finanzas',
    description: 'Control financiero familiar',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#5B3FE0',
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
