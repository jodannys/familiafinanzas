'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ChevronRight, CalendarDays } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useFormatCurrency } from '@/lib/useFormatCurrency'
import { tieneLetraEnMes, fechaLetraEnMes, pagoEnMes } from '@/lib/utils'

function pad(n) { return String(n).padStart(2, '0') }

function formatFechaCorta(fechaStr) {
  const hoy = new Date()
  const hoyStr = `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`
  const man = new Date(hoy); man.setDate(man.getDate() + 1)
  const manStr = `${man.getFullYear()}-${pad(man.getMonth() + 1)}-${pad(man.getDate())}`
  if (fechaStr === hoyStr) return 'Hoy'
  if (fechaStr === manStr) return 'Mañana'
  const [y, m, d] = fechaStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
}

export default function AgendaWidget() {

  const [eventos, setEventos] = useState([])
  const formatCurrency = useFormatCurrency()

  useEffect(() => {
    let activo = true
    async function cargar() {
      const hoy = new Date()
      const hoyStr = `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`
      const en7 = new Date(hoy); en7.setDate(en7.getDate() + 7)
      const en7Str = `${en7.getFullYear()}-${pad(en7.getMonth() + 1)}-${pad(en7.getDate())}`

      const [{ data: notas, error: e1 }, { data: deudas, error: e2 }, { data: movs }] = await Promise.all([
        supabase.from('agenda_notas').select('*')
          .gte('fecha', hoyStr).lte('fecha', en7Str)
          .eq('completado', false).order('fecha').limit(5),
        supabase.from('deudas').select('id,nombre,emoji,dia_pago,cuota,pendiente,color,fecha_primer_pago,plazo_meses,pagadas,tipo,tipo_deuda,estado,created_at').eq('estado', 'activa'),
        supabase.from('deuda_movimientos').select('deuda_id,tipo,mes,año').eq('tipo', 'pago'),
      ])
      if (e1 || e2) return
      const movsPorDeuda = {}
      ;(movs || []).forEach(m => { (movsPorDeuda[m.deuda_id] ||= []).push(m) })

      // Letras de deudas en los próximos 7 días que aún NO están pagadas
      // (revisa este mes y el siguiente por si la semana cruza de mes)
      const eventosDeudas = (deudas || []).flatMap(d => {
        const out = []
        for (let k = 0; k < 2; k++) {
          const ref = new Date(hoy.getFullYear(), hoy.getMonth() + k, 1)
          const y = ref.getFullYear(), m0 = ref.getMonth()
          if (!tieneLetraEnMes(d, y, m0)) continue
          if (pagoEnMes(movsPorDeuda[d.id], m0 + 1, y)) continue
          const f = fechaLetraEnMes(d, y, m0)
          if (!f) continue
          const fecha = `${y}-${pad(m0 + 1)}-${pad(f.getDate())}`
          if (fecha >= hoyStr && fecha <= en7Str) {
            out.push({
              id: `auto-${d.id}-${y}-${m0}`,
              fecha,
              titulo: `${d.emoji || '💳'} ${d.nombre}`,
              color: d.color || 'var(--accent-rose)',
              _cuota: d.cuota,
              _auto: true,
            })
          }
        }
        return out
      })

      const todos = [...(notas || []), ...eventosDeudas]
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .slice(0, 5)

      if (activo) setEventos(todos)
    }
    cargar()
    return () => { activo = false }
  }, [])

  return (
    <div className="flex flex-col rounded-[28px] overflow-hidden"
      style={{ background: 'var(--bg-card)', border: '1px solid var(--border-glass)' }}>

      <div className="flex items-center justify-between px-5 py-3.5"
        style={{ borderBottom: '1px solid var(--border-glass)' }}>
        <div className="flex items-center gap-2">
          <CalendarDays size={12} style={{ color: 'var(--text-muted)' }} />
          <p style={{ fontSize: 9, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.18em', color: 'var(--text-muted)' }}>
            Próximos eventos
          </p>
        </div>
        <Link href="/agenda" style={{ color: 'var(--text-muted)', display: 'flex' }}>
          <ChevronRight size={14} />
        </Link>
      </div>

      <div className="flex-1">
        {eventos.length === 0 ? (
          <p className="text-center text-xs italic py-8" style={{ color: 'var(--text-muted)' }}>
            Sin eventos esta semana
          </p>
        ) : eventos.map((ev, idx) => (
          <div key={ev.id} className="flex items-center gap-3 px-5 py-2.5"
            style={{ borderBottom: idx < eventos.length - 1 ? '1px solid var(--border-glass)' : 'none' }}>
            <div style={{
              width: 8, height: 8, borderRadius: '50%', background: ev.color, flexShrink: 0,
            }} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {ev.titulo}
              </p>
              <p style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {formatFechaCorta(ev.fecha)}
              </p>
            </div>
            {ev._cuota > 0 && (
              <span style={{ fontSize: 11, fontWeight: 900, flexShrink: 0, color: 'var(--text-primary)' }}>
                {formatCurrency(ev._cuota)}
              </span>
            )}
          </div>
        ))}
      </div>

      <div style={{ borderTop: '1px solid var(--border-glass)' }}>
        <Link href="/agenda"
          className="flex items-center justify-center gap-1.5 py-3"
          style={{ textDecoration: 'none', color: 'var(--accent-green)', fontSize: 11, fontWeight: 700 }}>
          Ver agenda completa
          <ChevronRight size={12} />
        </Link>
      </div>
    </div>
  )
}
