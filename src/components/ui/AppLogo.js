'use client'
import { useId } from 'react'

/**
 * Logo de la app (casa + tres barras) dibujado con los colores del tema:
 * - Fondo: --bg-card con borde --border-glass
 * - Tejado: --text-primary
 * - Barras: degradado del color principal (--accent-main), con 55 % · 80 % · 100 % de opacidad
 *
 * El icono de la app instalada y el de la pestaña (public/icon.svg) son archivos fijos
 * y usan la versión violeta original.
 *
 * Uso: <AppLogo size={36} />
 */
export default function AppLogo({ size = 36, className = '', style }) {
  const id = useId().replace(/:/g, '')
  const grad = `logo-barras-${id}`
  return (
    <svg viewBox="0 0 1024 1024" width={size} height={size} className={className} style={style}
      role="img" aria-label="Logo">
      <defs>
        <linearGradient id={grad} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--accent-main)' }} />
          <stop offset="1" style={{ stopColor: 'color-mix(in srgb, var(--accent-main) 70%, var(--bg-card))' }} />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="1012" height="1012" rx="226"
        style={{ fill: 'var(--bg-card)', stroke: 'var(--border-glass)', strokeWidth: 12 }} />
      <path d="M286 478 L512 296 L738 478" fill="none"
        style={{ stroke: 'var(--text-primary)', strokeWidth: 64, strokeLinecap: 'round', strokeLinejoin: 'round' }} />
      <rect x="316" y="640" width="104" height="124" rx="30" fill={`url(#${grad})`} opacity=".55" />
      <rect x="460" y="578" width="104" height="186" rx="30" fill={`url(#${grad})`} opacity=".8" />
      <rect x="604" y="516" width="104" height="248" rx="30" fill={`url(#${grad})`} />
    </svg>
  )
}
