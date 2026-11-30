'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Info } from 'lucide-react'

/**
 * Icono ⓘ que al tocarlo muestra una explicación corta.
 * Funciona en el móvil (no depende del "hover" ni de `title`).
 * Uso: <InfoTip>Lo que pagas cada mes.</InfoTip>
 */
export default function InfoTip({ children, size = 12 }) {
  const [pos, setPos] = useState(null)
  const btnRef = useRef(null)

  useEffect(() => {
    if (!pos) return
    const cerrar = () => setPos(null)
    const onKey = (e) => { if (e.key === 'Escape') cerrar() }
    window.addEventListener('scroll', cerrar, true)
    window.addEventListener('resize', cerrar)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', cerrar, true)
      window.removeEventListener('resize', cerrar)
      window.removeEventListener('keydown', onKey)
    }
  }, [pos])

  function abrir(e) {
    e.preventDefault()
    e.stopPropagation()
    if (pos) { setPos(null); return }
    const r = btnRef.current.getBoundingClientRect()
    const ancho = Math.min(260, window.innerWidth - 24)
    const left = Math.max(12, Math.min(r.left + r.width / 2 - ancho / 2, window.innerWidth - ancho - 12))
    const abajo = r.bottom + 8
    // Si no cabe debajo, se muestra encima
    const arriba = window.innerHeight - abajo < 120
    setPos({ left, ancho, top: arriba ? null : abajo, bottom: arriba ? window.innerHeight - r.top + 8 : null })
  }

  return (
    <>
      <button ref={btnRef} type="button" onClick={abrir} aria-label="Más información"
        className="inline-flex items-center justify-center align-middle flex-shrink-0"
        style={{
          background: 'none', border: 'none', padding: 2, margin: '-2px 0 -2px 2px', cursor: 'pointer',
          color: pos ? 'var(--accent-blue)' : 'var(--text-muted)', opacity: pos ? 1 : 0.75,
          textTransform: 'none', letterSpacing: 'normal',
        }}>
        <Info size={size} strokeWidth={2.25} />
      </button>
      {pos && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[99998]" onClick={(e) => { e.stopPropagation(); setPos(null) }}>
          <div onClick={e => e.stopPropagation()}
            className="animate-enter"
            style={{
              position: 'fixed', left: pos.left, width: pos.ancho,
              ...(pos.top != null ? { top: pos.top } : { bottom: pos.bottom }),
              background: 'var(--bg-card)', color: 'var(--text-secondary)',
              border: '1px solid var(--border-glass)', borderRadius: 14,
              boxShadow: 'var(--shadow-xl)', padding: '10px 12px',
              fontSize: 13, fontWeight: 500, lineHeight: 1.45,
              textTransform: 'none', letterSpacing: 'normal', textAlign: 'left',
            }}>
            {children}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
