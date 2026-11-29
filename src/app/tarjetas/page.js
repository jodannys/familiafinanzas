'use client'
import { useState, useEffect } from 'react'
import AppShell from '@/components/layout/AppShell'
import { Card, ProgressBar } from '@/components/ui/Card'
import Modal from '@/components/ui/Modal'
import ConfirmDialog, { useConfirm } from '@/components/ui/ConfirmDialog'
import { Plus, Loader2, Trash2, Pencil, Pause, Play, CreditCard, Save, AlertTriangle, DollarSign } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { toast } from '@/lib/toast'
import { useFormatCurrency } from '@/lib/useFormatCurrency'
import { useTheme, getThemeColors } from '@/lib/themes'
import DatePicker from '@/components/temaCalendario/DatePicker'
import SimuladorTarjeta from '@/components/tarjetas/SimuladorTarjeta'
import { extractoTarjeta, tieneLetraEnMes, pagoEnMes, mesQueCubrePago } from '@/lib/utils'
import { MODALIDADES } from '@/lib/tarjetas'
import { guardarTolerante } from '@/lib/guardarTolerante'

const FORM_VACIO = {
  nombre_tarjeta: '', banco: '', limite_credito: '',
  dia_corte: '', dia_pago: '', estado: 'activa', color: '', tipo_tarjeta: 'credito',
  modalidad_pago: 'total', cuota_fija: '', porcentaje_pago: '', pago_minimo: '', tin_aplazado: '', tae_aplazado: '',
}

const fmtCorto = (dt) => dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })

/** Extracto de la tarjeta: periodo, fecha límite e importe de las compras que tocan. */
function calcularExtracto(t, deudasCard, movsPorDeuda) {
  const e = extractoTarjeta(t.dia_corte, t.dia_pago)
  if (!e) return null
  const y = e.limite.getFullYear(), m0 = e.limite.getMonth()
  let importe = 0, pagado = 0
  deudasCard.forEach(d0 => {
    const d = { ...d0, dia_corte: d0.dia_corte ?? t.dia_corte, dia_pago: d0.dia_pago ?? t.dia_pago }
    const movs = movsPorDeuda[d.id] || []
    pagado += movs.filter(mv => mv.tipo === 'pago' && mv.mes === m0 + 1 && mv.año === y)
      .reduce((s, mv) => s + (parseFloat(mv.monto) || 0), 0)
    if (tieneLetraEnMes(d, y, m0) && !pagoEnMes(movs, m0 + 1, y)) {
      importe += Math.min(d.cuota || 0, d.pendiente || d.cuota || 0)
    }
  })
  return { ...e, importe, pagado }
}

function IconBtn({ onClick, title, bg, color, children }) {
  return (
    <button onClick={onClick} title={title}
      className="flex items-center justify-center rounded-xl transition-all active:scale-90"
      style={{ background: bg, color, width: 36, height: 36, flexShrink: 0 }}>
      {children}
    </button>
  )
}

export default function TarjetasPage() {
  const { theme } = useTheme()
  const themeColors = getThemeColors(theme)

  const [tarjetas, setTarjetas] = useState([])
  const [deudas, setDeudas] = useState([])
  const [movsPorDeuda, setMovsPorDeuda] = useState({})
  const [usadoPorTarjeta, setUsadoPorTarjeta] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [modal, setModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [modalPago, setModalPago] = useState(false)
  const [pagoDeuda, setPagoDeuda] = useState(null)
  const [formPago, setFormPago] = useState({ monto: '', descripcion: '', fecha: '' })
  const [savingPago, setSavingPago] = useState(false)
  const formatCurrency = useFormatCurrency()

  const [form, setForm] = useState(FORM_VACIO)

  const { confirmProps, showConfirm } = useConfirm()

  useEffect(() => {
    if (themeColors.length && form.color && !themeColors.includes(form.color)) {
      setForm(f => ({ ...f, color: themeColors[0] }))
    }
    if (!form.color && themeColors.length) {
      setForm(f => ({ ...f, color: themeColors[0] }))
    }
  }, [theme]) // eslint-disable-line react-hooks/exhaustive-deps

  // 🔴 FIX: cleanup flag para evitar setState sobre componente desmontado
  useEffect(() => {
    let activo = true
    cargar(activo)

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') cargar(activo)
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      activo = false
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  async function cargar(activo = true) {
    setLoading(true)

    const [
      { data: tarjetasData, error: e1 },
      { data: deudasTarjeta },
    ] = await Promise.all([
      supabase.from('perfiles_tarjetas').select('*').order('created_at', { ascending: false }),
      supabase.from('deudas')
        .select('*')
        .eq('tipo_deuda', 'tarjeta')
        .order('created_at', { ascending: false }),
    ])

    if (e1 || !activo) { if (activo) setLoading(false); return }

    const todasDeudas = deudasTarjeta || []

    if (!activo) return

    setTarjetas(tarjetasData || [])
    setDeudas(todasDeudas)

    const usado = {}
    ;(tarjetasData || []).forEach(t => { usado[t.id] = 0 })
    ;todasDeudas.filter(d => d.estado !== 'pagada').forEach(d => {
      if (d.perfil_tarjeta_id && usado[d.perfil_tarjeta_id] !== undefined) {
        const tarjeta = (tarjetasData || []).find(t => t.id === d.perfil_tarjeta_id)
        if (tarjeta && tarjeta.estado !== 'pausada') {
          usado[d.perfil_tarjeta_id] += (d.pendiente || 0)
        }
      }
    })
    setUsadoPorTarjeta(usado)

    if (todasDeudas.length) {
      const ids = todasDeudas.map(d => d.id)
      const { data: movs } = await supabase
        .from('deuda_movimientos')
        .select('id, deuda_id, tipo, monto, fecha, descripcion, mes, año')
        .in('deuda_id', ids)
        .order('fecha', { ascending: false })

      if (!activo) return

      const grouped = {}
      ;(movs || []).forEach(m => {
        if (!grouped[m.deuda_id]) grouped[m.deuda_id] = []
        grouped[m.deuda_id].push(m)
      })
      setMovsPorDeuda(grouped)
    }

    if (activo) setLoading(false)
  }

  const openModal = (tarjeta = null) => {
    if (tarjeta) {
      setEditingId(tarjeta.id)
      setForm({
        nombre_tarjeta: tarjeta.nombre_tarjeta || '',
        banco: tarjeta.banco || '',
        limite_credito: tarjeta.limite_credito?.toString() || '',
        dia_corte: tarjeta.dia_corte?.toString() || '',
        dia_pago: tarjeta.dia_pago?.toString() || '',
        estado: tarjeta.estado || 'activa',
        color: tarjeta.color || themeColors[0] || '',
        tipo_tarjeta: tarjeta.tipo_tarjeta || 'credito',
        modalidad_pago: tarjeta.modalidad_pago || 'total',
        cuota_fija: tarjeta.cuota_fija?.toString() || '',
        porcentaje_pago: tarjeta.porcentaje_pago?.toString() || '',
        pago_minimo: tarjeta.pago_minimo?.toString() || '',
        tin_aplazado: tarjeta.tin_aplazado?.toString() || '',
        tae_aplazado: tarjeta.tae_aplazado?.toString() || '',
      })
    } else {
      setEditingId(null)
      setForm({ ...FORM_VACIO, color: themeColors[0] || '' })
    }
    setModal(true)
  }

  const closeModal = () => { setModal(false); setEditingId(null) }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)

    const diaCorte = parseInt(form.dia_corte) || null
    const diaPago = parseInt(form.dia_pago) || null
    if (diaCorte !== null && (diaCorte < 1 || diaCorte > 31)) {
      toast('El día de corte debe estar entre 1 y 31')
      setSaving(false)
      return
    }
    if (diaPago !== null && (diaPago < 1 || diaPago > 31)) {
      toast('El día de pago debe estar entre 1 y 31')
      setSaving(false)
      return
    }

    const esDebito = form.tipo_tarjeta === 'debito'
    const payload = {
      nombre_tarjeta: form.nombre_tarjeta,
      banco: form.banco,
      tipo_tarjeta: esDebito ? 'debito' : 'credito',
      limite_credito: esDebito ? 0 : (parseFloat(form.limite_credito) || 0),
      dia_corte: esDebito ? null : diaCorte,
      dia_pago: esDebito ? null : diaPago,
      estado: form.estado,
      color: form.color,
      modalidad_pago: form.modalidad_pago || 'total',
      cuota_fija: parseFloat(form.cuota_fija) || null,
      porcentaje_pago: parseFloat(form.porcentaje_pago) || null,
      pago_minimo: parseFloat(form.pago_minimo) || null,
      tin_aplazado: parseFloat(form.tin_aplazado) || null,
      tae_aplazado: parseFloat(form.tae_aplazado) || null,
    }

    // Columnas nuevas: si falta la migración, se guarda sin ellas en vez de fallar.
    // Una tarjeta de débito sí necesita tipo_tarjeta (si no, se guardaría como crédito).
    const opcionales = ['modalidad_pago', 'cuota_fija', 'porcentaje_pago', 'pago_minimo', 'tin_aplazado', 'tae_aplazado']
    if (!esDebito) opcionales.push('tipo_tarjeta')
    const errorMsg = (err) => /tipo_tarjeta/.test(err?.message || '')
      ? 'Para tarjetas de débito falta aplicar la migración 20261201_tarjetas_debito.sql en Supabase (SQL Editor).'
      : ('Error al guardar la tarjeta: ' + (err?.message || ''))

    if (editingId) {
      const { error } = await guardarTolerante(
        pl => supabase.from('perfiles_tarjetas').update(pl).eq('id', editingId), payload, opcionales)
      if (error) { toast(errorMsg(error)); setSaving(false); return }
      // Las compras de esta tarjeta usan su corte y día de pago.
      // (Se omiten compras antiguas cuya fecha guardada ya era la de pago, para no moverlas un mes.)
      const yaEsFechaPago = (d) => diaCorte && diaPago && diaPago > diaCorte
        && d.fecha_primer_pago && parseInt(d.fecha_primer_pago.slice(8, 10)) === (d.dia_pago || diaPago) && !d.dia_corte
      const aActualizar = deudas.filter(d => d.perfil_tarjeta_id === editingId && d.estado !== 'pagada' && !yaEsFechaPago(d))
      if (aActualizar.length && !esDebito) {
        await supabase.from('deudas')
          .update({ dia_corte: diaCorte, dia_pago: diaPago })
          .in('id', aActualizar.map(d => d.id))
      }
      const ids = new Set(aActualizar.map(d => d.id))
      setDeudas(prev => prev.map(d => ids.has(d.id) ? { ...d, dia_corte: diaCorte, dia_pago: diaPago } : d))
      setTarjetas(prev => prev.map(t => t.id === editingId ? { ...t, ...payload } : t))
    } else {
      const { data, error } = await guardarTolerante(
        pl => supabase.from('perfiles_tarjetas').insert([pl]).select(), payload, opcionales)
      if (error) { toast(errorMsg(error)); setSaving(false); return }
      if (data?.[0]) {
        setTarjetas(prev => [data[0], ...prev])
        setUsadoPorTarjeta(prev => ({ ...prev, [data[0].id]: 0 }))
      }
    }

    toast(editingId ? 'Tarjeta actualizada' : 'Tarjeta creada', 'success')
    setSaving(false)
    closeModal()
  }

  async function handleToggleEstado(tarjeta) {
    const nuevoEstado = tarjeta.estado === 'activa' ? 'pausada' : 'activa'
    const { error } = await supabase.from('perfiles_tarjetas').update({ estado: nuevoEstado }).eq('id', tarjeta.id)
    if (error) { toast('' + error.message); return }
    setTarjetas(prev => prev.map(t => t.id === tarjeta.id ? { ...t, estado: nuevoEstado } : t))
  }

  function handleDelete(id) {
    showConfirm('¿Eliminar esta tarjeta? Las compras a plazos asociadas quedarán sin perfil.', async () => {
      const { error: errDesvincular } = await supabase.from('deudas')
        .update({ perfil_tarjeta_id: null })
        .eq('perfil_tarjeta_id', id)

      if (errDesvincular) { toast('' + errDesvincular.message); return }

      const { error } = await supabase.from('perfiles_tarjetas').delete().eq('id', id)
      if (error) { toast('' + error.message); return }

      setTarjetas(prev => prev.filter(t => t.id !== id))
      setDeudas(prev => prev.map(d =>
        d.perfil_tarjeta_id === id ? { ...d, perfil_tarjeta_id: null } : d
      ))
      if (selectedId === id) setSelectedId(null)
    })
  }

  function handleDeleteDeuda(e, deuda) {
    e.stopPropagation()
    showConfirm(`¿Eliminar "${deuda.nombre}"? Se borrarán también sus pagos registrados.`, async () => {
      const { error: errMovs } = await supabase.from('deuda_movimientos').delete().eq('deuda_id', deuda.id)
      if (errMovs) { toast('Error al borrar los pagos: ' + errMovs.message); return }

      const { error } = await supabase.from('deudas').delete().eq('id', deuda.id)
      if (error) { toast('' + error.message); return }

      setDeudas(prev => prev.filter(d => d.id !== deuda.id))

      // 🟡 FIX: actualizar usadoPorTarjeta al eliminar una deuda activa
      if (deuda.estado !== 'pagada' && deuda.perfil_tarjeta_id) {
        setUsadoPorTarjeta(prev => ({
          ...prev,
          [deuda.perfil_tarjeta_id]: Math.max(0, (prev[deuda.perfil_tarjeta_id] || 0) - (deuda.pendiente || 0)),
        }))
      }
    })
  }

  function abrirPago(e, deuda) {
    e.stopPropagation()
    setPagoDeuda(deuda)
    // 🔴 FIX: fecha inicial en formPago, no en form
    setFormPago({
      monto: deuda.cuota > 0 ? deuda.cuota.toString() : '',
      descripcion: '',
      fecha: new Date().toISOString().slice(0, 10),
    })
    setModalPago(true)
  }

  async function handlePago(e) {
    e.preventDefault()
    const monto = parseFloat(formPago.monto)
    if (!monto || monto <= 0 || !pagoDeuda) return
    setSavingPago(true)

    const fecha = formPago.fecha || new Date().toISOString().slice(0, 10)
    // Con corte 23 / pago 3, pagar el 29 nov cubre la letra del 3 dic
    const tarjetaDeuda = tarjetas.find(t => t.id === pagoDeuda.perfil_tarjeta_id)
    const { mes: mesNum, año: añoNum } = mesQueCubrePago(
      { ...pagoDeuda, dia_corte: pagoDeuda.dia_corte ?? tarjetaDeuda?.dia_corte, dia_pago: pagoDeuda.dia_pago ?? tarjetaDeuda?.dia_pago },
      movsPorDeuda[pagoDeuda.id] || [], fecha)
    const nuevoPendiente = Math.max(0, (pagoDeuda.pendiente || 0) - monto)
    const estaPagada = nuevoPendiente === 0

    // 🟡 FIX: cuotaPagada solo si el monto es exactamente >= la cuota (sin tolerancia engañosa)
    const cuotaPagada = pagoDeuda.cuota > 0 && monto >= pagoDeuda.cuota

    const desc = formPago.descripcion || `Pago cuota: ${pagoDeuda.nombre}`

    const [{ error: errDM }, { error: errDeuda }] = await Promise.all([
      supabase.rpc('registrar_deuda_movimiento', {
        p_deuda_id: pagoDeuda.id,
        p_tipo: 'pago',
        p_monto: monto,
        p_descripcion: desc,
        p_fecha: fecha,
        p_mes: mesNum,
        p_año: añoNum,
      }),
      supabase.from('deudas').update({
        pendiente: nuevoPendiente,
        ...(estaPagada ? { estado: 'pagada' } : {}),
        ...(cuotaPagada ? { pagadas: (pagoDeuda.pagadas || 0) + 1 } : {}),
      }).eq('id', pagoDeuda.id),
    ])

    if (errDM || errDeuda) {
      toast('Error al registrar el pago')
      setSavingPago(false)
      return
    }

    // 🔴 FIX: añadido deuda_id para que el movimiento no quede huérfano
    const { error: errMov } = await supabase.from('movimientos').insert([{
      tipo: 'egreso',
      monto,
      descripcion: desc,
      categoria: 'deuda',
      fecha,
      quien: 'Ambos',
      metodo_pago: 'transferencia',
      deuda_id: pagoDeuda.id, // 🔴 FIX: vinculación al movimiento de deuda
    }])
    if (errMov) {
      toast('Pago registrado pero no apareció en gastos: ' + errMov.message)
    }

    // Actualizar estado local
    setDeudas(prev => prev.map(d => d.id === pagoDeuda.id
      ? {
        ...d,
        pendiente: nuevoPendiente,
        ...(estaPagada ? { estado: 'pagada' } : {}),
        ...(cuotaPagada ? { pagadas: (d.pagadas || 0) + 1 } : {}),
      }
      : d
    ))
    setMovsPorDeuda(prev => ({
      ...prev,
      [pagoDeuda.id]: [
        { tipo: 'pago', monto, fecha, mes: mesNum, año: añoNum, descripcion: formPago.descripcion || 'Pago tarjeta' },
        ...(prev[pagoDeuda.id] || []),
      ],
    }))
    setUsadoPorTarjeta(prev => ({
      ...prev,
      [pagoDeuda.perfil_tarjeta_id]: Math.max(0, (prev[pagoDeuda.perfil_tarjeta_id] || 0) - monto),
    }))

    setSavingPago(false)
    setModalPago(false)
    setPagoDeuda(null)
    toast(`Pago de ${formatCurrency(monto)} registrado${estaPagada ? ' — compra pagada ✓' : ''}`, 'success')
  }

  return (
    <AppShell>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-[10px] uppercase tracking-widest font-semibold mb-0.5"
            style={{ color: 'var(--text-muted)' }}>Configuración</p>
          <h1 className="text-xl tracking-tight" style={{ color: 'var(--text-primary)' }}>Mis Tarjetas</h1>
        </div>
        <button onClick={() => openModal()} className="ff-btn-primary flex items-center gap-2">
          <Plus size={16} strokeWidth={3} />
          <span className="hidden sm:inline text-sm font-semibold">Agregar</span>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="animate-spin opacity-30" style={{ color: 'var(--text-muted)' }} />
        </div>
      ) : tarjetas.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-20 px-6">
          <div className="w-16 h-12 rounded-xl mb-6 flex items-center justify-center border-2 border-dashed opacity-20"
            style={{ borderColor: 'var(--text-muted)' }}>
            <CreditCard size={24} style={{ color: 'var(--text-muted)' }} />
          </div>
          <p className="text-sm mb-6 font-medium" style={{ color: 'var(--text-muted)' }}>
            No hay tarjetas registradas
          </p>
          <button
            onClick={() => openModal()}
            className="ff-btn-primary !w-auto min-w-[220px] shadow-lg active:scale-95 transition-transform">
            Agregar primera tarjeta
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tarjetas.map((t) => {
            const isSelected = selectedId === t.id
            const usado = usadoPorTarjeta[t.id] || 0
            const limite = t.limite_credito || 0
            const disponible = Math.max(0, limite - usado)
            const pctUsado = limite > 0 ? Math.min(100, Math.round((usado / limite) * 100)) : 0
            const deudasCard = deudas.filter(d => d.perfil_tarjeta_id === t.id)
            const extracto = calcularExtracto(t, deudasCard.filter(d => d.estado !== 'pagada'), movsPorDeuda)
            const modalidad = MODALIDADES.find(m => m.v === (t.modalidad_pago || 'total'))
            const esDebito = t.tipo_tarjeta === 'debito'

            return (
              <Card key={t.id}
                onClick={() => setSelectedId(isSelected ? null : t.id)}
                className={`cursor-pointer transition-all ${t.estado === 'pausada' ? 'opacity-60' : ''}`}
                style={{
                  border: isSelected ? `1px solid ${t.color}80` : '1px solid transparent',
                  padding: '16px',
                }}>

                {/* Cabecera */}
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: `${t.color}20`, color: t.color }}>
                      <CreditCard size={20} />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase leading-none mb-1"
                        style={{ color: 'var(--text-muted)' }}>{t.banco || '—'}</p>
                      <h3 className="font-semibold text-sm leading-none"
                        style={{ color: 'var(--text-primary)' }}>{t.nombre_tarjeta}</h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full"
                      style={{ background: `color-mix(in srgb, ${t.color} 12%, transparent)`, color: t.color }}>
                      {esDebito ? 'Débito' : 'Crédito'}
                    </span>
                    {t.estado === 'pausada' && (
                      <span className="text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full"
                        style={{ background: 'var(--bg-secondary)', color: 'var(--text-muted)' }}>
                        Pausada
                      </span>
                    )}
                  </div>
                </div>

                {esDebito && (
                  <p className="text-[10px] mb-3 px-1" style={{ color: 'var(--text-muted)' }}>
                    El dinero sale directo de tu cuenta: no genera deuda. Registra sus compras como gasto con método «Débito».
                  </p>
                )}

                {/* Barra de uso */}
                {!esDebito && (<>
                <div className="space-y-2 mb-4">
                  <div className="flex justify-between items-baseline">
                    <span className="text-[10px] font-semibold uppercase"
                      style={{ color: 'var(--text-muted)' }}>Usado</span>
                    <span className="text-sm font-semibold"
                      style={{ color: t.color }}>{formatCurrency(usado)}</span>
                  </div>
                  <ProgressBar value={usado} max={limite} color={pctUsado > 80 ? 'var(--accent-rose)' : t.color} />
                  <div className="flex justify-between text-[10px] font-semibold"
                    style={{ color: 'var(--text-muted)' }}>
                    <span>{pctUsado}% usado</span>
                    <span style={{ color: 'var(--accent-green)' }}>Disp: {formatCurrency(disponible)}</span>
                  </div>
                  {pctUsado >= 75 && limite > 0 && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg mt-1"
                      style={{ background: `color-mix(in srgb, var(--accent-rose) ${pctUsado >= 90 ? 12 : 8}%, transparent)` }}>
                      <AlertTriangle size={10} style={{ color: 'var(--accent-rose)', flexShrink: 0 }} />
                      <p className="text-[9px] font-semibold" style={{ color: 'var(--accent-rose)' }}>
                        {pctUsado >= 90 ? `¡Límite casi agotado! Solo quedan ${formatCurrency(disponible)}` : `Cerca del límite — ${formatCurrency(disponible)} disponible`}
                      </p>
                    </div>
                  )}
                </div>

                </>)}

                {/* Extracto: periodo de corte y fecha límite */}
                {extracto && !esDebito && (
                  <div className="rounded-xl px-3 py-2.5 mb-3 space-y-1"
                    style={{
                      background: extracto.enVentana
                        ? `color-mix(in srgb, ${extracto.diasLimite <= 3 ? 'var(--accent-rose)' : 'var(--accent-terra)'} 9%, transparent)`
                        : 'var(--bg-secondary)',
                    }}>
                    <div className="flex justify-between items-baseline gap-2">
                      <span className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                        {extracto.enVentana ? 'Extracto a pagar' : 'Extracto en curso'}
                      </span>
                      <span className="text-sm font-semibold" style={{ color: extracto.enVentana ? 'var(--accent-rose)' : 'var(--text-secondary)' }}>
                        {formatCurrency(extracto.importe)}
                      </span>
                    </div>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Compras del {fmtCorto(extracto.inicio)} al {fmtCorto(extracto.corte)}
                      {' · '}
                      {extracto.enVentana
                        ? <b style={{ color: 'var(--text-secondary)' }}>paga antes del {fmtCorto(extracto.limite)} ({extracto.diasLimite} {extracto.diasLimite === 1 ? 'día' : 'días'})</b>
                        : <>se calcula el {fmtCorto(extracto.corte)} y se paga antes del {fmtCorto(extracto.limite)}</>}
                    </p>
                    {extracto.pagado > 0 && (
                      <p className="text-[10px] font-semibold" style={{ color: 'var(--accent-green)' }}>
                        ✓ Ya pagado {formatCurrency(extracto.pagado)}{extracto.importe <= 0 ? ' · extracto al día' : ''}
                      </p>
                    )}
                  </div>
                )}

                {/* Días de corte y pago */}
                <div className="flex items-center justify-between">
                  <div className="flex gap-3 text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}>
                    {t.dia_corte && <span>Corte: día {t.dia_corte}</span>}
                    {t.dia_pago && <span>Pago: día {t.dia_pago}</span>}
                    {modalidad && !esDebito && <span style={{ color: 'var(--text-muted)' }}>{modalidad.l}{t.tin_aplazado ? ` · TIN ${t.tin_aplazado}%` : ''}</span>}
                  </div>
                  {isSelected && (
                    <div className="flex gap-1">
                      <IconBtn
                        onClick={e => { e.stopPropagation(); handleToggleEstado(t) }}
                        bg="var(--bg-secondary)" color={t.color}
                        title={t.estado === 'pausada' ? 'Activar' : 'Pausar'}>
                        {t.estado === 'pausada' ? <Play size={14} /> : <Pause size={14} />}
                      </IconBtn>
                      <IconBtn
                        onClick={e => { e.stopPropagation(); openModal(t) }}
                        bg="var(--bg-secondary)" color="var(--text-secondary)"
                        title="Editar">
                        <Pencil size={14} />
                      </IconBtn>
                      <IconBtn
                        onClick={e => { e.stopPropagation(); handleDelete(t.id) }}
                        bg="color-mix(in srgb, var(--accent-rose) 8%, transparent)"
                        color="var(--accent-rose)"
                        title="Eliminar">
                        <Trash2 size={14} />
                      </IconBtn>
                    </div>
                  )}
                </div>

                {/* Historial de compras */}
                {isSelected && !esDebito && (
                  <div className="mt-4 pt-4 space-y-2 max-h-72 overflow-y-auto custom-scroll pr-1"
                    style={{ borderTop: '1px solid var(--border-glass)' }}>
                    <p className="ff-label mb-2">Historial de compras</p>
                    {deudasCard.length === 0 ? (
                      <p className="text-[11px] italic opacity-50">Sin compras registradas</p>
                    ) : (
                      deudasCard.map(deuda => {
                        const pagos = (movsPorDeuda[deuda.id] || []).filter(m => m.tipo === 'pago')
                        const pagadas = deuda.pagadas || 0
                        const total = deuda.plazo_meses || 1
                        const esPagada = deuda.estado === 'pagada'
                        const fechaCompra = deuda.fecha_primer_pago
                          ? new Date(deuda.fecha_primer_pago + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })
                          : new Date(deuda.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })
                        return (
                          <div key={deuda.id} className="rounded-xl p-3 space-y-1.5"
                            style={{ background: 'var(--bg-secondary)', border: `1px solid ${esPagada ? 'color-mix(in srgb, var(--accent-green) 20%, transparent)' : 'transparent'}` }}>
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0">
                                <p className="text-[11px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{deuda.nombre}</p>
                                <p className="text-[9px] mt-0.5" style={{ color: 'var(--text-muted)' }}>{fechaCompra}</p>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <p className="text-[11px] font-semibold" style={{ color: esPagada ? 'var(--accent-green)' : t.color }}>
                                  {formatCurrency(deuda.capital || 0)}
                                </p>
                                {esPagada
                                  ? <p className="text-[9px] font-semibold" style={{ color: 'var(--accent-green)' }}>✓ pagada</p>
                                  : <p className="text-[9px]" style={{ color: 'var(--text-muted)' }}>{formatCurrency(deuda.pendiente)} pend.</p>
                                }
                              </div>
                            </div>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {total > 1 && (
                                  <span className="text-[9px] px-2 py-0.5 rounded-full font-semibold"
                                    style={{ background: `color-mix(in srgb, ${t.color} 12%, transparent)`, color: t.color }}>
                                    {pagadas}/{total} cuotas
                                  </span>
                                )}
                                {deuda.cuota > 0 && total > 1 && (
                                  <span className="text-[9px]" style={{ color: 'var(--text-muted)' }}>
                                    {formatCurrency(deuda.cuota)}/mes
                                  </span>
                                )}
                                {total === 1 && (
                                  <span className="text-[9px] px-2 py-0.5 rounded-full font-semibold"
                                    style={{ background: 'var(--bg-card)', color: 'var(--text-muted)' }}>
                                    Contado
                                  </span>
                                )}
                              </div>
                              {total > 1 && (
                                <div className="flex-1 max-w-[80px] h-1 rounded-full ml-3" style={{ background: 'var(--progress-track)' }}>
                                  <div className="h-1 rounded-full" style={{
                                    width: `${Math.min(100, Math.round((pagadas / total) * 100))}%`,
                                    background: esPagada ? 'var(--accent-green)' : t.color,
                                  }} />
                                </div>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              {pagos.length > 0 ? (
                                <p className="text-[9px]" style={{ color: 'var(--text-muted)' }}>
                                  Último: {new Date(pagos[0].fecha + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} · {formatCurrency(pagos[0].monto)}
                                </p>
                              ) : <span />}
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  onClick={e => handleDeleteDeuda(e, deuda)}
                                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-semibold"
                                  style={{
                                    background: 'color-mix(in srgb, var(--accent-rose) 10%, transparent)',
                                    color: 'var(--accent-rose)',
                                  }}>
                                  <Trash2 size={9} />
                                </button>
                                {!esPagada && (
                                  <button
                                    onClick={e => abrirPago(e, deuda)}
                                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-semibold"
                                    style={{
                                      background: `color-mix(in srgb, ${t.color} 12%, transparent)`,
                                      color: t.color,
                                    }}>
                                    <DollarSign size={9} />
                                     Pagar
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
                {isSelected && !esDebito && (
                  <SimuladorTarjeta
                    key={t.id + (t.modalidad_pago || '') + (t.tin_aplazado || '')}
                    tarjeta={t}
                    saldoInicial={extracto?.importe > 0 ? extracto.importe : usado}
                    formatCurrency={formatCurrency}
                  />
                )}
              </Card>
            )
          })}
        </div>
      )}

      {/* Modal pago directo */}
      <Modal
        open={modalPago}
        onClose={() => { setModalPago(false); setPagoDeuda(null) }}
        title="Registrar pago">
        {pagoDeuda && (
          <form onSubmit={handlePago} className="space-y-4">
            <div className="px-3 py-2.5 rounded-xl text-xs font-semibold"
              style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
              {pagoDeuda.nombre}
              <span className="ml-2 font-normal" style={{ color: 'var(--text-muted)' }}>
                Pendiente: {formatCurrency(pagoDeuda.pendiente)}
              </span>
            </div>

            <div>
              <label className="ff-label">Monto del pago</label>
              <input className="ff-input" type="number" min="0.01" step="0.01" required autoFocus
                value={formPago.monto}
                onChange={e => setFormPago(p => ({ ...p, monto: e.target.value }))} />
            </div>

            <div>
              <label className="ff-label">Descripción (opcional)</label>
              <input className="ff-input" placeholder="Ej: Pago mínimo, pago total..."
                value={formPago.descripcion}
                onChange={e => setFormPago(p => ({ ...p, descripcion: e.target.value }))} />
            </div>

            <div className="space-y-1">
              <label className="ff-label">Fecha</label>
              {/* 🔴 FIX: DatePicker vinculado a formPago, no a form */}
              <DatePicker
                value={formPago.fecha}
                onChange={date => setFormPago(p => ({ ...p, fecha: date }))}
                placeholder="Fecha"
              />
            </div>

            {formPago.monto > 0 && (
              <div className="px-3 py-2 rounded-xl text-[10px] font-semibold"
                style={{
                  background: parseFloat(formPago.monto) >= pagoDeuda.pendiente
                    ? 'color-mix(in srgb, var(--accent-green) 8%, transparent)'
                    : 'color-mix(in srgb, var(--accent-blue) 8%, transparent)',
                  color: parseFloat(formPago.monto) >= pagoDeuda.pendiente ? 'var(--accent-green)' : 'var(--accent-blue)',
                }}>
                {parseFloat(formPago.monto) >= pagoDeuda.pendiente
                  ? '✓ Pago total — la compra quedará liquidada'
                  : `Quedará pendiente: ${formatCurrency(Math.max(0, pagoDeuda.pendiente - parseFloat(formPago.monto)))}`}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => { setModalPago(false); setPagoDeuda(null) }}
                className="ff-btn-ghost flex-1">Cancelar</button>
              <button type="submit" disabled={savingPago}
                className="ff-btn-primary flex-1 flex items-center justify-center gap-2">
                {savingPago && <Loader2 size={14} className="animate-spin" />}
                {savingPago ? 'Guardando...' : 'Registrar pago'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal crear / editar */}
      <Modal open={modal} onClose={closeModal} title={editingId ? 'Editar Tarjeta' : 'Nueva Tarjeta'}>
        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Tipo de tarjeta */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl" style={{ background: 'var(--bg-secondary)' }}>
            {[{ v: 'credito', l: '💳 Crédito' }, { v: 'debito', l: '🏦 Débito' }].map(o => (
              <button key={o.v} type="button" onClick={() => setForm(p => ({ ...p, tipo_tarjeta: o.v }))}
                className="py-2.5 rounded-xl text-xs font-semibold transition-all"
                style={{
                  background: form.tipo_tarjeta === o.v ? 'var(--bg-card)' : 'transparent',
                  color: form.tipo_tarjeta === o.v ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: form.tipo_tarjeta === o.v ? 'var(--shadow-sm)' : 'none',
                }}>
                {o.l}
              </button>
            ))}
          </div>
          {form.tipo_tarjeta === 'debito' && (
            <p className="text-[10px] px-1 -mt-2" style={{ color: 'var(--text-muted)' }}>
              Sin límite, corte ni intereses: las compras salen directo de tu cuenta.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="ff-label">Nom. Tarjeta</label>
              <input className="ff-input" required placeholder="Ej: Visa Oro"
                value={form.nombre_tarjeta}
                onChange={e => setForm(p => ({ ...p, nombre_tarjeta: e.target.value }))} />
            </div>
            <div>
              <label className="ff-label">Banco</label>
              <input className="ff-input" placeholder="Ej: BBVA, Santander..."
                value={form.banco}
                onChange={e => setForm(p => ({ ...p, banco: e.target.value }))} />
            </div>
          </div>

          {form.tipo_tarjeta !== 'debito' && (<>
          <div>
            <label className="ff-label">Límite de crédito</label>
            <input className="ff-input" type="number" min="0" step="0.01" placeholder="0.00" required
              value={form.limite_credito}
              onChange={e => setForm(p => ({ ...p, limite_credito: e.target.value }))} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="ff-label">Día de corte</label>
              <input className="ff-input" type="number" min="1" max="31" placeholder="Ej: 23"
                value={form.dia_corte}
                onChange={e => setForm({ ...form, dia_corte: e.target.value })} />
            </div>
            <div>
              <label className="ff-label">Día límite de pago</label>
              <input className="ff-input" type="number" min="1" max="31" placeholder="Ej: 3"
                value={form.dia_pago}
                onChange={e => setForm({ ...form, dia_pago: e.target.value })} />
            </div>
          </div>
          {parseInt(form.dia_corte) > 0 && parseInt(form.dia_pago) > 0 && (() => {
            const c = parseInt(form.dia_corte), p = parseInt(form.dia_pago)
            return (
              <p className="text-[10px] px-1 -mt-2" style={{ color: 'var(--text-muted)' }}>
                Las compras hasta el día {c} se calculan ese día y se pagan antes del día {p}
                {p <= c ? ' del mes siguiente' : ' del mismo mes'}. Las del {c + 1 > 31 ? 1 : c + 1} en adelante van al siguiente extracto.
              </p>
            )
          })()}

          {/* Forma de pago */}
          <div>
            <label className="ff-label mb-1.5 block">¿Cómo pagas esta tarjeta?</label>
            <div className="grid grid-cols-3 gap-1.5">
              {MODALIDADES.map(m => (
                <button key={m.v} type="button" onClick={() => setForm(p => ({ ...p, modalidad_pago: m.v }))}
                  className="py-2 px-2 rounded-xl text-[10px] font-semibold transition-all"
                  style={{
                    background: form.modalidad_pago === m.v ? `color-mix(in srgb, ${form.color || 'var(--accent-violet)'} 14%, transparent)` : 'var(--bg-secondary)',
                    color: form.modalidad_pago === m.v ? (form.color || 'var(--accent-violet)') : 'var(--text-muted)',
                    border: `1px solid ${form.modalidad_pago === m.v ? `color-mix(in srgb, ${form.color || 'var(--accent-violet)'} 35%, transparent)` : 'var(--border-glass)'}`,
                  }}>
                  {m.l}
                </button>
              ))}
            </div>
            <p className="text-[9px] mt-1 px-1" style={{ color: 'var(--text-muted)' }}>
              {MODALIDADES.find(m => m.v === form.modalidad_pago)?.desc}
            </p>
          </div>
          {form.modalidad_pago === 'cuota_fija' && (
            <div>
              <label className="ff-label">Cuota fija al mes</label>
              <input className="ff-input" type="number" min="0" step="0.01" placeholder="Ej: 60"
                value={form.cuota_fija} onChange={e => setForm(p => ({ ...p, cuota_fija: e.target.value }))} />
            </div>
          )}
          {form.modalidad_pago === 'porcentaje' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="ff-label">% del saldo</label>
                <input className="ff-input" type="number" min="0" max="100" step="0.1" placeholder="Ej: 3"
                  value={form.porcentaje_pago} onChange={e => setForm(p => ({ ...p, porcentaje_pago: e.target.value }))} />
              </div>
              <div>
                <label className="ff-label">Pago mínimo (€)</label>
                <input className="ff-input" type="number" min="0" step="0.01" placeholder="Ej: 25"
                  value={form.pago_minimo} onChange={e => setForm(p => ({ ...p, pago_minimo: e.target.value }))} />
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="ff-label">TIN aplazado (%)</label>
              <input className="ff-input" type="number" min="0" step="0.01" placeholder="Ej: 21.84"
                value={form.tin_aplazado} onChange={e => setForm(p => ({ ...p, tin_aplazado: e.target.value }))} />
            </div>
            <div>
              <label className="ff-label">TAE aplazado (%)</label>
              <input className="ff-input" type="number" min="0" step="0.01" placeholder="Opcional"
                value={form.tae_aplazado} onChange={e => setForm(p => ({ ...p, tae_aplazado: e.target.value }))} />
            </div>
          </div>
          <p className="text-[9px] px-1 -mt-2" style={{ color: 'var(--text-muted)' }}>
            Interés que cobra la tarjeta por lo que no pagas. Aunque pagues siempre el total, ponlo para poder simular.
          </p>
          </>)}

          <div>
            <label className="ff-label">Color</label>
            <div className="flex gap-2 mt-1 flex-wrap">
              {themeColors.map(hex => (
                <button key={hex} type="button"
                  onClick={() => setForm(p => ({ ...p, color: hex }))}
                  className="w-8 h-8 rounded-full transition-all"
                  style={{
                    backgroundColor: hex,
                    outline: form.color === hex ? '3px solid var(--text-secondary)' : 'none',
                    outlineOffset: 2,
                    opacity: form.color === hex ? 1 : 0.5,
                    transform: form.color === hex ? 'scale(1.15)' : 'scale(1)',
                  }} />
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={closeModal} className="ff-btn-ghost flex-1">Cancelar</button>
            <button type="submit" disabled={saving}
              className="ff-btn-primary flex-1 flex items-center justify-center gap-2">
              {saving
                ? <><Loader2 size={14} className="animate-spin" /> Guardando...</>
                : <><Save size={14} /> {editingId ? 'Guardar' : 'Crear'}</>
              }
            </button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog {...confirmProps} />
    </AppShell>
  )
}