'use client'
import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronUp, Trash2 } from 'lucide-react'
import CustomSelect from '@/components/ui/CustomSelect'
import MonthPicker from '@/components/temaCalendario/MonthPicker'
import { esAbonoPrevio } from '@/lib/utils'

const PERIODOS = [
  { v: 'mes', l: 'Este mes' },
  { v: 'elegir', l: 'Elegir mes' },
  { v: 'año', l: 'Este año' },
  { v: 'todo', l: 'Todo' },
]

function pad(n) { return String(n).padStart(2, '0') }

function formatFecha(f) {
  if (!f) return '—'
  const [y, m, d] = f.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
}

/**
 * Historial de deudas: deudas saldadas + todos los movimientos,
 * filtrable por período y por deuda. Vive dentro de la pantalla de Deudas.
 */
export default function HistorialDeudas({ deudas, movimientos, formatCurrency, onEliminarDeuda, onEliminarMov }) {
  const hoy = new Date()
  const [periodo, setPeriodo] = useState('todo')
  const [mesElegido, setMesElegido] = useState(`${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}`)
  const [deudaFiltro, setDeudaFiltro] = useState('todas')
  const [abierta, setAbierta] = useState(null)

  // Rango de fechas [desde, hasta] como strings YYYY-MM-DD (null = sin límite)
  const rango = useMemo(() => {
    const y = hoy.getFullYear(), m = hoy.getMonth() + 1
    if (periodo === 'mes') return [`${y}-${pad(m)}-01`, `${y}-${pad(m)}-31`]
    if (periodo === 'elegir' && mesElegido) return [`${mesElegido}-01`, `${mesElegido}-31`]
    if (periodo === 'año') return [`${y}-01-01`, `${y}-12-31`]
    return [null, null]
  }, [periodo, mesElegido]) // eslint-disable-line react-hooks/exhaustive-deps

  const enRango = (fecha) => {
    if (!rango[0]) return true
    if (!fecha) return false
    const f = fecha.slice(0, 10)
    return f >= rango[0] && f <= rango[1]
  }

  const deudaPorId = useMemo(() => Object.fromEntries(deudas.map(d => [d.id, d])), [deudas])

  const saldadas = useMemo(() => deudas
    .filter(d => d.estado === 'pagada')
    .map(d => {
      const movs = movimientos[d.id] || []
      const pagos = movs.filter(m => m.tipo === 'pago')
      const fechaSaldada = pagos.reduce((max, m) => (m.fecha && m.fecha > max ? m.fecha : max), '') || null
      const totalPagado = pagos.reduce((s, m) => s + (parseFloat(m.monto) || 0), 0)
      return { ...d, fechaSaldada, totalPagado, movs }
    })
    .filter(d => (deudaFiltro === 'todas' || d.id === deudaFiltro) && enRango(d.fechaSaldada))
    .sort((a, b) => (b.fechaSaldada || '').localeCompare(a.fechaSaldada || ''))
  , [deudas, movimientos, deudaFiltro, rango]) // eslint-disable-line react-hooks/exhaustive-deps

  const movsFiltrados = useMemo(() => Object.entries(movimientos)
    .flatMap(([id, movs]) => (deudaFiltro === 'todas' || id === deudaFiltro) ? movs : [])
    .filter(m => m && deudaPorId[m.deuda_id] && enRango(m.fecha))
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
  , [movimientos, deudaFiltro, deudaPorId, rango]) // eslint-disable-line react-hooks/exhaustive-deps

  const totalPagos = movsFiltrados.filter(m => m.tipo === 'pago').reduce((s, m) => s + (parseFloat(m.monto) || 0), 0)
  const totalCargos = movsFiltrados.filter(m => m.tipo === 'cargo').reduce((s, m) => s + (parseFloat(m.monto) || 0), 0)

  const opcionesDeuda = [
    { id: 'todas', label: 'Todas las deudas' },
    ...deudas.map(d => ({ id: d.id, label: `${d.emoji || '💳'} ${d.nombre}${d.estado === 'pagada' ? ' · saldada' : ''}` })),
  ]

  return (
    <div className="space-y-4 animate-enter">
      {/* Filtros */}
      <div className="glass-card p-3 space-y-3">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl" style={{ background: 'var(--bg-secondary)' }}>
          {PERIODOS.map(p => (
            <button key={p.v} type="button" onClick={() => setPeriodo(p.v)}
              className="py-2 rounded-xl text-[11px] font-semibold transition-all"
              style={{
                background: periodo === p.v ? 'var(--bg-card)' : 'transparent',
                color: periodo === p.v ? 'var(--text-primary)' : 'var(--text-muted)',
                boxShadow: periodo === p.v ? 'var(--shadow-sm)' : 'none',
              }}>
              {p.l}
            </button>
          ))}
        </div>
        {periodo === 'elegir' && <MonthPicker value={mesElegido} onChange={setMesElegido} />}
        <CustomSelect value={deudaFiltro} onChange={setDeudaFiltro} options={opcionesDeuda} />
        <div className="grid grid-cols-2 gap-2">
          <div className="px-3 py-2 rounded-xl" style={{ background: 'color-mix(in srgb, var(--accent-green) 8%, transparent)' }}>
            <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>Pagado</p>
            <p className="text-sm font-semibold" style={{ color: 'var(--accent-green)' }}>{formatCurrency(totalPagos)}</p>
          </div>
          <div className="px-3 py-2 rounded-xl" style={{ background: 'color-mix(in srgb, var(--accent-rose) 8%, transparent)' }}>
            <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>Más deuda</p>
            <p className="text-sm font-semibold" style={{ color: 'var(--accent-rose)' }}>{formatCurrency(totalCargos)}</p>
          </div>
        </div>
      </div>

      {/* Deudas saldadas */}
      <div>
        <p className="text-[11px] uppercase tracking-widest font-semibold mb-2 px-1" style={{ color: 'var(--text-muted)' }}>
          🎉 Deudas saldadas ({saldadas.length})
        </p>
        {saldadas.length === 0 ? (
          <p className="text-xs italic text-center py-6" style={{ color: 'var(--text-muted)' }}>
            No hay deudas saldadas en este período
          </p>
        ) : (
          <div className="space-y-2">
            {saldadas.map(d => {
              const open = abierta === d.id
              const esMeDeben = d.tipo === 'medeben'
              return (
                <div key={d.id} className="glass-card overflow-hidden" style={{ padding: '12px 14px' }}>
                  <button type="button" onClick={() => setAbierta(open ? null : d.id)}
                    className="w-full flex items-center gap-2.5 text-left">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                      style={{ background: `color-mix(in srgb, ${d.color || 'var(--accent-green)'} 12%, transparent)` }}>
                      {d.emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{d.nombre}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {esMeDeben ? 'Cobrada' : 'Saldada'} el {formatFecha(d.fechaSaldada)}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-semibold" style={{ color: 'var(--accent-green)' }}>{formatCurrency(d.monto || d.capital || d.totalPagado)}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{d.movs.filter(m => m.tipo === 'pago').length} pagos</p>
                    </div>
                    {open ? <ChevronUp size={14} style={{ color: 'var(--text-muted)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />}
                  </button>
                  {open && (
                    <div className="mt-3 pt-3 space-y-1.5" style={{ borderTop: '1px solid var(--border-glass)' }}>
                      {[...d.movs].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).map(m => (
                        <MovRow key={m.id} m={m} formatCurrency={formatCurrency} onEliminar={onEliminarMov} />
                      ))}
                      <button type="button" onClick={() => onEliminarDeuda(d.id)}
                        className="mt-2 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold uppercase"
                        style={{ background: 'color-mix(in srgb, var(--accent-rose) 10%, transparent)', color: 'var(--accent-rose)' }}>
                        <Trash2 size={11} /> Eliminar del historial
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Movimientos */}
      <div>
        <p className="text-[11px] uppercase tracking-widest font-semibold mb-2 px-1" style={{ color: 'var(--text-muted)' }}>
          Movimientos ({movsFiltrados.length})
        </p>
        {movsFiltrados.length === 0 ? (
          <p className="text-xs italic text-center py-6" style={{ color: 'var(--text-muted)' }}>
            Sin movimientos en este período
          </p>
        ) : (
          <div className="glass-card space-y-1.5" style={{ padding: '10px 12px' }}>
            {movsFiltrados.map(m => (
              <MovRow key={m.id} m={m} deuda={deudaPorId[m.deuda_id]} formatCurrency={formatCurrency} onEliminar={onEliminarMov} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function MovRow({ m, deuda, formatCurrency, onEliminar }) {
  const esPago = m.tipo === 'pago'
  const esPrevio = esAbonoPrevio(m)
  const color = esPago ? 'var(--accent-green)' : 'var(--accent-rose)'
  return (
    <div className="flex items-center gap-2 py-1">
      <div className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, color }}>
        {esPago ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
          {deuda ? `${deuda.emoji || ''} ${deuda.nombre} · ` : ''}{m.descripcion || (esPago ? 'Pago' : 'Más deuda')}
        </p>
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {formatFecha(m.fecha)}
          {m.mes ? ` · Cuota de ${pad(m.mes)}/${m.año}` : ''}{esPrevio ? ' · Pagado antes de usar la app' : ''}
        </p>
      </div>
      <span className="text-xs font-semibold flex-shrink-0" style={{ color }}>
        {esPago ? '-' : '+'}{formatCurrency(m.monto)}
      </span>
      {onEliminar && (
        <button type="button" onClick={() => onEliminar(m)} title="Eliminar movimiento"
          className="p-1 rounded-lg" style={{ color: 'var(--text-muted)' }}>
          <Trash2 size={11} />
        </button>
      )}
    </div>
  )
}
