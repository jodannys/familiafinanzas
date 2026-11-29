'use client'
import { useState, useMemo } from 'react'
import { AlertTriangle, Calculator } from 'lucide-react'
import { MODALIDADES, simularTarjeta } from '@/lib/tarjetas'

/**
 * Simulador "¿y si no pago el total?" para una tarjeta.
 * Parte de la configuración de la tarjeta, pero todo se puede cambiar para probar escenarios.
 */
export default function SimuladorTarjeta({ tarjeta, saldoInicial, formatCurrency }) {
  const color = tarjeta.color || 'var(--accent-violet)'
  const [saldo, setSaldo] = useState(saldoInicial ? saldoInicial.toFixed(2) : '')
  const [modalidad, setModalidad] = useState(tarjeta.modalidad_pago && tarjeta.modalidad_pago !== 'total' ? tarjeta.modalidad_pago : 'cuota_fija')
  const [cuotaFija, setCuotaFija] = useState(tarjeta.cuota_fija?.toString() || '')
  const [porcentaje, setPorcentaje] = useState(tarjeta.porcentaje_pago?.toString() || '')
  const [minimo, setMinimo] = useState(tarjeta.pago_minimo?.toString() || '')
  const [tin, setTin] = useState(tarjeta.tin_aplazado?.toString() || '')

  const sim = useMemo(() => simularTarjeta({
    saldo: parseFloat(saldo) || 0,
    modalidad,
    cuotaFija: parseFloat(cuotaFija) || 0,
    porcentaje: parseFloat(porcentaje) || 0,
    minimo: parseFloat(minimo) || 0,
    tin: parseFloat(tin) || 0,
  }), [saldo, modalidad, cuotaFija, porcentaje, minimo, tin])

  const saldoNum = parseFloat(saldo) || 0
  const faltaConfig = (modalidad === 'cuota_fija' && !(parseFloat(cuotaFija) > 0))
    || (modalidad === 'porcentaje' && !(parseFloat(porcentaje) > 0) && !(parseFloat(minimo) > 0))

  return (
    <div className="mt-4 pt-4 space-y-3" style={{ borderTop: '1px solid var(--border-glass)' }}
      onClick={e => e.stopPropagation()}>
      <div className="flex items-center gap-1.5">
        <Calculator size={12} style={{ color }} />
        <p className="ff-label !mb-0">¿Y si no pago el total?</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="ff-label">Saldo a pagar</label>
          <input className="ff-input" type="number" min="0" step="0.01" placeholder="0.00"
            value={saldo} onChange={e => setSaldo(e.target.value)} />
        </div>
        <div>
          <label className="ff-label">TIN aplazado (%)</label>
          <input className="ff-input" type="number" min="0" step="0.01" placeholder="Ej: 21.84"
            value={tin} onChange={e => setTin(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl" style={{ background: 'var(--bg-card)' }}>
        {MODALIDADES.filter(m => m.v !== 'total').map(m => (
          <button key={m.v} type="button" onClick={() => setModalidad(m.v)}
            className="py-2 rounded-xl text-[10px] font-semibold transition-all"
            style={{
              background: modalidad === m.v ? `color-mix(in srgb, ${color} 14%, transparent)` : 'transparent',
              color: modalidad === m.v ? color : 'var(--text-muted)',
            }}>
            {m.l}
          </button>
        ))}
      </div>

      {modalidad === 'cuota_fija' ? (
        <div>
          <label className="ff-label">Cuota fija al mes</label>
          <input className="ff-input" type="number" min="0" step="0.01" placeholder="Ej: 60"
            value={cuotaFija} onChange={e => setCuotaFija(e.target.value)} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="ff-label">% del saldo</label>
            <input className="ff-input" type="number" min="0" max="100" step="0.1" placeholder="Ej: 3"
              value={porcentaje} onChange={e => setPorcentaje(e.target.value)} />
          </div>
          <div>
            <label className="ff-label">Mínimo (€)</label>
            <input className="ff-input" type="number" min="0" step="0.01" placeholder="Ej: 25"
              value={minimo} onChange={e => setMinimo(e.target.value)} />
          </div>
        </div>
      )}

      {saldoNum > 0 && (
        <div className="rounded-xl overflow-hidden text-[10px]" style={{ border: '1px solid var(--border-glass)' }}>
          <Fila label="Pagando el total" valor={`${formatCurrency(saldoNum)} · 0 € intereses`} color="var(--accent-green)" fuerte />
          {faltaConfig ? (
            <p className="px-3 py-2" style={{ color: 'var(--text-muted)' }}>Indica la cuota o el porcentaje para comparar.</p>
          ) : (
            <>
              <Fila label="Pagarías este mes" valor={formatCurrency(sim.pagoMes)} />
              <Fila label="Quedaría aplazado" valor={formatCurrency(sim.aplazado)} />
              <Fila label="Intereses del próximo mes" valor={`+ ${formatCurrency(sim.interesProxMes)}`} color="var(--accent-terra)" />
              {sim.nunca ? (
                <div className="flex items-start gap-1.5 px-3 py-2.5"
                  style={{ background: 'color-mix(in srgb, var(--accent-rose) 10%, transparent)', color: 'var(--accent-rose)' }}>
                  <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
                  <span className="font-semibold">Con este pago la deuda casi no baja: los intereses se comen la cuota. Sube la cuota.</span>
                </div>
              ) : (
                <>
                  <Fila label="Tardarías en liquidarlo" valor={`${sim.meses} ${sim.meses === 1 ? 'mes' : 'meses'}`} />
                  <Fila label="Intereses totales" valor={`+ ${formatCurrency(sim.totalIntereses)}`} color="var(--accent-rose)" fuerte />
                  <Fila label="Pagarías en total" valor={formatCurrency(sim.totalPagado)} fuerte />
                </>
              )}
            </>
          )}
        </div>
      )}
      <p className="text-[9px] px-1" style={{ color: 'var(--text-muted)' }}>
        Estimación sin compras nuevas. El TIN del aplazado lo encuentras en el contrato o en la app de tu tarjeta.
      </p>
    </div>
  )
}

function Fila({ label, valor, color, fuerte }) {
  return (
    <div className="flex items-center justify-between px-3 py-2 border-t first:border-t-0" style={{ borderColor: 'var(--border-glass)' }}>
      <span style={{ color: 'var(--text-muted)' }}>{label}</span>
      <span className={fuerte ? 'font-bold' : 'font-semibold'} style={{ color: color || 'var(--text-secondary)' }}>{valor}</span>
    </div>
  )
}
