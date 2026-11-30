'use client'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Trash2, Check } from 'lucide-react'

/**
 * Modal de confirmación con estilo propio — reemplaza window.confirm().
 * Uso: const { confirmProps, showConfirm } = useConfirm()
 *      showConfirm('¿Eliminar esto?', () => handleDelete(id))
 *      showConfirm('¿Pagar 50 €?', pagar, { labelConfirm: 'Sí, pagar', variant: 'ok' })
 *      <ConfirmDialog {...confirmProps} />
 */
export function useConfirm() {
  const [state, setState] = useState({ open: false, message: '', onConfirm: null })

  /** opts: { labelConfirm, variant: 'danger' | 'ok' } */
  function showConfirm(message, onConfirm, opts = {}) {
    setState({ open: true, message, onConfirm, ...opts })
  }

  function handleConfirm() {
    state.onConfirm?.()
    setState({ open: false, message: '', onConfirm: null })
  }

  function handleCancel() {
    setState({ open: false, message: '', onConfirm: null })
  }

  return {
    confirmProps: {
      open: state.open, message: state.message, onConfirm: handleConfirm, onCancel: handleCancel,
      ...(state.labelConfirm ? { labelConfirm: state.labelConfirm } : {}),
      ...(state.variant ? { variant: state.variant } : {}),
    },
    showConfirm,
  }
}

export default function ConfirmDialog({ open, message, onConfirm, onCancel, labelConfirm = 'Eliminar', labelCancel = 'Cancelar', variant = 'danger' }) {
  const [visible, setVisible] = useState(false)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (open) {
      setClosing(false)
      setVisible(true)
    } else if (visible) {
      setClosing(true)
      const t = setTimeout(() => { setVisible(false); setClosing(false) }, 200)
      return () => clearTimeout(t)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!visible) return
    const handler = (e) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [visible, onCancel])

  if (!visible) return null
  const acento = variant === 'ok' ? 'var(--accent-green)' : 'var(--accent-rose)'
  const Icono = variant === 'ok' ? Check : Trash2

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
      <div
        className="absolute inset-0"
        style={{
          background: 'color-mix(in srgb, var(--bg-dark-card), transparent 35%)',
          touchAction: 'none',
          animation: closing ? 'overlay-out 0.2s ease forwards' : 'overlay-in 0.2s ease forwards',
        }}
        onClick={onCancel}
      />
      <div
        className={`relative w-full max-w-xs ${closing ? 'animate-leave' : 'animate-enter'}`}
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-glass)',
          borderRadius: 20,
          padding: '28px 24px 24px',
          boxShadow: 'var(--shadow-xl)',
        }}
      >
        {/* Icono */}
        <div className="flex justify-center mb-4">
          <div style={{
            width: 48, height: 48, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: `color-mix(in srgb, ${acento} 12%, transparent)`,
          }}>
            <Icono size={22} style={{ color: acento }} />
          </div>
        </div>

        {/* Mensaje */}
        <p style={{
          textAlign: 'center', fontSize: 14, fontWeight: 600, lineHeight: 1.5,
          color: 'var(--text-primary)', marginBottom: 20,
        }}>
          {message}
        </p>

        {/* Botones */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onCancel}
            style={{
              flex: 1, padding: '11px 0', borderRadius: 12, border: '1px solid var(--border-glass)',
              background: 'var(--bg-secondary)', color: 'var(--text-secondary)',
              fontSize: 13, fontWeight: 700, cursor: 'pointer',
            }}
          >
            {labelCancel}
          </button>
          <button
            onClick={onConfirm}
            style={{
              flex: 1, padding: '11px 0', borderRadius: 12, border: 'none',
              background: acento, color: 'var(--text-on-dark)',
              fontSize: 13, fontWeight: 700, cursor: 'pointer',
            }}
          >
            {labelConfirm}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
