'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { toast } from '@/lib/toast'
import { fechaHoy, diasHastaPago, tieneLetraEnMes, letraCubierta, cuotaVigente, planLetras, mesQueCubrePago, mesesAbonoPrevio, esAbonoPrevio, rangoLetras } from '@/lib/utils'
import { arrayMove } from '@dnd-kit/sortable'
import { guardarTolerante } from '@/lib/guardarTolerante'

// ─── Helpers de cálculo (sin JSX, reutilizables) ─────────────────────────────

export function calcularCuota(capital, tasaAnual, meses) {
  if (!capital || !meses) return 0
  if (!tasaAnual || tasaAnual === 0) return capital / meses
  // Interés simple: interés total = capital × tasa mensual × meses
  // tasaAnual viene siempre en % anual, convertimos a mensual
  const tasaMensual = tasaAnual / 100 / 12
  const interesTotal = capital * tasaMensual * meses
  return (capital + interesTotal) / meses
}

/** Cuota fija con sistema francés (bancos/financieras). tinAnual en % (TIN). */
export function calcularCuotaFrances(capital, tinAnual, meses) {
  if (!capital || !meses) return 0
  const r = (tinAnual || 0) / 100 / 12
  if (r === 0) return capital / meses
  const f = Math.pow(1 + r, meses)
  return (capital * r * f) / (f - 1)
}

export const esFrances = (d) => d?.sistema_amortizacion === 'frances'

/**
 * Total a pagar de un préstamo o compra a plazos.
 * - Con intereses: cuota × meses (lo que de verdad se paga).
 * - Sin intereses: lo prestado exacto. La cuota va redondeada (203,91 / 12 = 16,99) y
 *   cuota × meses perdía céntimos (203,88); la última cuota ya se ajusta para cuadrar.
 * - Si la cuota del contrato no sale del reparto (comisiones), también cuota × meses.
 */
export function totalPrestamo(capital, cuota, meses, tasa) {
  const c = parseFloat(capital) || 0
  if (!meses || !cuota) return c
  const porCuotas = parseFloat((cuota * meses).toFixed(2))
  if (tasa > 0) return porCuotas
  // El redondeo de la cuota desvía como mucho medio céntimo por cuota; más que eso es cuota del contrato
  return Math.abs(porCuotas - c) <= meses * 0.005 + 0.001 ? c : porCuotas
}

/** Total original a pagar (sin cargos extra). */
export function baseTotalDeuda(d) {
  if (esFrances(d) && d.plazo_meses && d.cuota) return totalPrestamo(d.capital, d.cuota, d.plazo_meses, d.tasa_interes || d.tasa || 0)
  return d.capital || 0
}

// Columnas que se pueden omitir si falta la migración. sistema_amortizacion solo es
// imprescindible en préstamos con interés (cambia cómo se calcula lo pendiente).
function columnasOpcionales(payload) {
  const cols = ['dia_corte', 'tae', 'comision_apertura', 'quien']
  if (!(payload.tasa > 0)) cols.push('sistema_amortizacion')
  return cols
}

// Si se guardó sin alguna columna porque falta su migración, avisar (antes se perdía sin decir nada)
const MIGRACION_DE = {
  quien: '20261202_deudas_quien.sql',
  dia_corte: '20261130_tarjetas_corte_modalidad.sql',
  tae: '20261129_deudas_tin_tae.sql',
  comision_apertura: '20261129_deudas_tin_tae.sql',
  sistema_amortizacion: '20261129_deudas_tin_tae.sql',
}
function avisarOmitidas(omitidas = []) {
  if (!omitidas.length) return
  const archivos = [...new Set(omitidas.map(c => MIGRACION_DE[c]).filter(Boolean))]
  const que = omitidas.includes('quien') ? 'el responsable (quién paga)' : 'algunos datos nuevos'
  toast(`Deuda guardada, pero sin ${que}: falta aplicar en Supabase ${archivos.join(', ')}`, 'warning')
}

// Si la BD aún no tiene las columnas nuevas, damos un mensaje claro
function mensajeError(err) {
  const m = err?.message || ''
  if (/dia_corte/.test(m))
    return 'Falta aplicar la migración 20261130_tarjetas_corte_modalidad.sql en Supabase (SQL Editor).'
  if (/sistema_amortizacion|tae|comision_apertura/.test(m))
    return 'Falta aplicar la migración 20261129_deudas_tin_tae.sql en Supabase (SQL Editor).'
  return m
}

export function generarTablaAmortizacion(deuda, movs = []) {
  const meses = deuda.plazo_meses
  if (!meses) return []

  const capital = deuda.capital || deuda.monto || 0
  const tasaAnual = deuda.tasa_interes || deuda.tasa || 0
  const tasaMensual = tasaAnual / 100 / 12
  const tieneInteres = tasaMensual > 0

  const interesMensual = tieneInteres
    ? parseFloat((capital * tasaMensual).toFixed(2))
    : 0
  const capitalMensual = parseFloat((capital / meses).toFixed(2))
  const frances = esFrances(deuda)
  const cuotaBase = frances
    ? parseFloat((deuda.cuota || calcularCuotaFrances(capital, tasaAnual, meses)).toFixed(2))
    : parseFloat((capitalMensual + interesMensual).toFixed(2))
  let saldoCapital = capital

  // Mismo calendario que Agenda/Inicio (rangoLetras) y mismos pagos (incluido el abono previo)
  const plan = planLetras(deuda, movs)
  const hoy = new Date()
  let start = plan.start
  if (!Number.isFinite(start)) start = hoy.getFullYear() * 12 + hoy.getMonth()
  const cur = hoy.getFullYear() * 12 + hoy.getMonth()

  // Letras sin pagar: sin intereses se reparte lo pendiente (la última ajusta el redondeo)
  const libres = []
  for (let i = 0; i < meses; i++) {
    const k = start + i
    if (plan.pagos[k] == null && plan.abono[k] == null) libres.push(k)
  }
  const pendiente = Math.max(0, parseFloat(deuda.pendiente) || 0)
  const cuotaLibre = {}
  libres.forEach((k, j) => {
    if (tieneInteres) cuotaLibre[k] = cuotaBase
    else if (j === libres.length - 1) cuotaLibre[k] = parseFloat((pendiente - plan.cuotaRestante * (libres.length - 1)).toFixed(2))
    else cuotaLibre[k] = plan.cuotaRestante
  })

  const rows = []
  for (let i = 0; i < meses; i++) {
    const k = start + i
    const añoNum = Math.floor(k / 12)
    const mesNum = (k % 12) + 1

    const montoPagado = plan.pagos[k] ?? plan.abono[k] ?? null
    const esAbono = plan.pagos[k] == null && plan.abono[k] != null
    const esParcial = montoPagado !== null && montoPagado < cuotaBase - 0.01
    const cuotaFila = montoPagado !== null ? montoPagado : Math.max(0, cuotaLibre[k] ?? cuotaBase)

    // Sistema francés: interés sobre el capital vivo; el resto de la cuota amortiza capital
    let interesFila = interesMensual, capitalFila = capitalMensual
    if (frances) {
      interesFila = parseFloat((saldoCapital * tasaMensual).toFixed(2))
      capitalFila = i === meses - 1
        ? parseFloat(saldoCapital.toFixed(2))
        : parseFloat(Math.min(saldoCapital, cuotaBase - interesFila).toFixed(2))
      saldoCapital = Math.max(0, saldoCapital - capitalFila)
    }

    rows.push({
      periodo: i + 1,
      mes: mesNum,
      año: añoNum,
      cuota: cuotaFila,
      cuotaPlan: cuotaBase,
      cuotaReal: montoPagado,
      interes: interesFila,
      capital: capitalFila,
      capitalVivo: frances ? parseFloat(saldoCapital.toFixed(2)) : null,
      saldo: 0,
      pagada: montoPagado !== null,
      abono: esAbono,
      montoPagado,
      parcial: esParcial,
      vencida: k < cur && montoPagado === null,
      fechaLabel: `${String(mesNum).padStart(2, '0')}/${añoNum}`,
    })
  }
  // Saldo tras cada letra = lo que queda por pagar después de ella
  let resto = rows.reduce((s, r) => s + r.cuota, 0)
  rows.forEach(r => { resto -= r.cuota; r.saldo = Math.max(0, parseFloat(resto.toFixed(2))) })
  return rows
}

/** Letras pagadas y cuota que toca ahora, para la tarjeta de la deuda. */
export function resumenLetras(deuda, movs = []) {
  if (!deuda?.plazo_meses) return null
  const plan = planLetras(deuda, movs)
  if (!Number.isFinite(plan.start)) return { pagadas: deuda.pagadas || 0, total: deuda.plazo_meses, cuota: deuda.cuota || 0 }
  return {
    pagadas: Math.min(deuda.plazo_meses, plan.cubiertas.size),
    total: deuda.plazo_meses,
    cuota: plan.cuotaRestante,
  }
}

/**
 * Préstamo con intereses (cuota fija): lo que costaría cancelarlo hoy, sin los intereses futuros.
 * "Lo que debo" incluye los intereses de las cuotas que faltan; el banco no los cobra si cancelas antes.
 * @returns {number|null} null si la deuda no tiene intereses
 */
export function capitalVivo(d, movs = []) {
  const tasa = d?.tasa_interes || d?.tasa || 0
  if (!esFrances(d) || !(tasa > 0) || !d.plazo_meses || !d.capital) return null
  const r = tasa / 100 / 12
  const cuota = parseFloat(d.cuota) || calcularCuotaFrances(d.capital, tasa, d.plazo_meses)
  const k = Math.min(d.plazo_meses, resumenLetras(d, movs)?.pagadas || 0)
  const f = Math.pow(1 + r, k)
  const vivo = d.capital * f - cuota * (f - 1) / r
  return Math.max(0, parseFloat(Math.min(vivo, parseFloat(d.pendiente) || 0).toFixed(2)))
}
// ─── Estadísticas derivadas ───────────────────────────────────────────────────

/** 'YYYY-MM-DD' del último día de un mes (mes0 = 0-11). */
function finDeMesStr(año, mes0) {
  const d = new Date(año, mes0 + 1, 0)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Saldo de una deuda al final de un mes.
 * - Mes actual: lo pendiente hoy.
 * - Meses pasados: pendiente actual + pagos hechos después de ese mes − cargos posteriores.
 * - Meses futuros: estimación, suponiendo que pagas las letras programadas hasta ese mes.
 */
export function saldoDeudaEnMes(d, movs = [], año, mes0, hoy = new Date()) {
  const cur = hoy.getFullYear() * 12 + hoy.getMonth()
  const idx = año * 12 + mes0
  const fin = finDeMesStr(año, mes0)
  // Si la deuda aún no existía en ese mes, no cuenta.
  // (Se contrata como mucho un mes antes del primer pago.)
  const idxDe = (str) => { const [y, m] = str.split('-').map(Number); return y * 12 + m - 1 }
  const inicios = []
  if (d.fecha_primer_pago) inicios.push(idxDe(d.fecha_primer_pago) - 1)
  if (d.created_at) inicios.push(idxDe(d.created_at.slice(0, 10)))
  if (inicios.length && idx < Math.min(...inicios)) return 0
  const pendiente = d.estado === 'pagada' ? 0 : (parseFloat(d.pendiente) || 0)
  if (idx === cur) return pendiente
  if (idx < cur) {
    let saldo = pendiente
    movs.forEach(m => {
      const monto = parseFloat(m.monto) || 0
      if (m.tipo === 'pago') {
        if (!m.mes) return // abono previo sin mes: ya estaba pagado
        const idxPago = m.año * 12 + (m.mes - 1)
        if (idxPago > idx) saldo += monto
      } else if (m.tipo === 'cargo' && m.fecha && m.fecha > fin) {
        saldo -= monto
      }
    })
    return Math.max(0, saldo)
  }
  // Futuro: restar las letras pendientes desde este mes hasta el mes elegido
  let saldo = pendiente
  const { end } = rangoLetras(d)
  for (let i = cur; i <= idx && saldo > 0; i++) {
    const y = Math.floor(i / 12), m0 = i % 12
    if (tieneLetraEnMes(d, y, m0) && !letraCubierta(d, movs, m0 + 1, y)) {
      // La última letra liquida lo que quede (p. ej. una última cuota algo mayor)
      saldo -= i === end ? saldo : Math.min(cuotaVigente(d, movs), saldo)
    }
  }
  return Math.max(0, saldo)
}

/**
 * Estadísticas de Deudas para un mes (por defecto el actual).
 * @param {{ mes: number, año: number }} ref - mes 1-12
 */
export function calcularEstadisticas(deudas, movimientos, ref) {
  const now = new Date()
  const mes = ref?.mes || now.getMonth() + 1
  const año = ref?.año || now.getFullYear()
  const esMesActual = mes === now.getMonth() + 1 && año === now.getFullYear()

  const activas = deudas.filter(d => d.estado !== 'pagada')
  const deboActivas = activas.filter(d => d.tipo !== 'medeben')
  const meDebenActivas = activas.filter(d => d.tipo === 'medeben')

  const saldo = (lista) => lista.reduce((s, d) => s + saldoDeudaEnMes(d, movimientos[d.id] || [], año, mes - 1, now), 0)
  const totalDebo = saldo(deudas.filter(d => d.tipo !== 'medeben'))
  const totalMeDeben = saldo(deudas.filter(d => d.tipo === 'medeben'))

  // Letras del mes elegido: lo programado (pagado + pendiente)
  const deboTodas = deudas.filter(d => d.tipo !== 'medeben')
  const pagadoMes = deboTodas.reduce((s, d) => s + (movimientos[d.id] || [])
    .filter(m => m.tipo === 'pago' && m.mes === mes && m.año === año)
    .reduce((t, m) => t + (parseFloat(m.monto) || 0), 0), 0)
  const letrasPendientes = deboActivas.filter(d =>
    tieneLetraEnMes(d, año, mes - 1) && !letraCubierta(d, movimientos[d.id], mes, año))
  const pendienteMes = letrasPendientes.reduce((s, d) => {
    const c = cuotaVigente(d, movimientos[d.id])
    return s + Math.min(c, d.pendiente || c)
  }, 0)
  const cuotasMes = pagadoMes + pendienteMes

  // Solo lo que TÚ tienes que pagar (los cobros van aparte)
  const vencenProximo = deboActivas.filter(d => {
    const dias = diasHastaPago(d, movimientos[d.id])
    return dias !== null && dias <= 7
  }).length

  // Cobros del mes (deudas "Me deben"): cobrado + lo que falta por cobrar
  const cobradoMes = deudas.filter(d => d.tipo === 'medeben').reduce((s, d) => s + (movimientos[d.id] || [])
    .filter(m => m.tipo === 'pago' && m.mes === mes && m.año === año)
    .reduce((t, m) => t + (parseFloat(m.monto) || 0), 0), 0)
  const porCobrarMes = meDebenActivas
    .filter(d => tieneLetraEnMes(d, año, mes - 1) && !letraCubierta(d, movimientos[d.id], mes, año))
    .reduce((s, d) => {
      const c = cuotaVigente(d, movimientos[d.id])
      return s + Math.min(c, d.pendiente || c)
    }, 0)

  return {
    activas, deboActivas, meDebenActivas, totalDebo, totalMeDeben,
    cobradoMes, porCobrarMes,
    cuotasMes, pagadoMes, pendienteMes, letrasPendientes: letrasPendientes.length,
    vencenProximo, mes, año, esMesActual,
    esFuturo: año * 12 + mes > now.getFullYear() * 12 + now.getMonth() + 1,
  }
}

// ─── Abono previo ─────────────────────────────────────────────────────────────
/**
 * Registra lo pagado ANTES de usar la app (no crea gasto: no sale de tus ingresos actuales).
 * Si cubre `n` cuotas, se reparte en `n` pagos marcados en sus meses (desde la primera letra),
 * para que esas letras cuenten como pagadas en el calendario, la tabla y "Letras este mes".
 * Si no indica cuotas, se guarda como un único abono sin mes.
 * @returns {Promise<{ movs: object[], error: object|null }>}
 */
async function registrarAbonoPrevio(deuda, monto, n, fecha, descripcion, movsExistentes = []) {
  const desc = /^abono previo/i.test(descripcion || '')
    ? descripcion
    : `Abono previo (antes de usar la app)${descripcion ? ' · ' + descripcion : ''}`
  const meses = mesesAbonoPrevio(deuda, movsExistentes, n)
  const partes = meses.length || 1
  const base = Math.floor((monto / partes) * 100) / 100
  const movs = []
  for (let i = 0; i < partes; i++) {
    const importe = i === partes - 1 ? parseFloat((monto - base * (partes - 1)).toFixed(2)) : base
    const { data, error } = await supabase.rpc('registrar_deuda_movimiento', {
      p_deuda_id: deuda.id, p_tipo: 'pago',
      p_descripcion: desc, p_monto: importe, p_fecha: fecha,
      p_mes: meses[i]?.mes ?? null, p_año: meses[i]?.año ?? null,
    })
    if (error) return { movs, error }
    movs.push(Array.isArray(data) ? data[0] : data)
  }
  return { movs, error: null }
}

// ─── Hook principal ───────────────────────────────────────────────────────────

export function useDeudas() {
  const [deudas, setDeudas] = useState([])
  const [movimientos, setMovimientos] = useState({})
  const [misTarjetas, setMisTarjetas] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)



  // 🟡 FIX: cleanup para evitar setState sobre componente desmontado
  useEffect(() => {
    let activo = true
    cargar(activo)
    return () => { activo = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function cargar(activo = true) {
    setLoading(true); setError(null)
    try {
      const [{ data: deudasData, error: e1 }, { data: tarjetasData }] = await Promise.all([
        supabase.from('deudas').select('*').order('orden', { nullsFirst: false }).order('created_at', { ascending: true }),
        // Todas las tarjetas guardadas (activas primero; las pausadas se ven pero no se pueden elegir)
        supabase.from('perfiles_tarjetas').select('*').order('created_at', { ascending: true }),
      ])
      if (e1) throw e1

      if (!activo) return

      setDeudas(deudasData || [])
      setMisTarjetas([...(tarjetasData || [])].sort((a, b) => (a.estado === 'pausada') - (b.estado === 'pausada')))

      if ((deudasData || []).length) {
        const { data: movs, error: e3 } = await supabase
          .from('deuda_movimientos').select('*').order('fecha', { ascending: true })
        if (!e3 && activo) {
          const grouped = {}
            ; (movs || []).forEach(m => {
              if (!grouped[m.deuda_id]) grouped[m.deuda_id] = []
              grouped[m.deuda_id].push(m)
            })
          setMovimientos(grouped)
        }
      }
    } catch (err) {
      if (activo) setError(err.message)
    }
    finally {
      if (activo) setLoading(false)
    }
  }

  async function guardarDeuda({ editandoId, tipoSeleccionado, formTarjeta, formPrestamo, formCuota }) {
    if (saving) return false
    setSaving(true)
    let payload = {}

    if (tipoSeleccionado === 'tarjeta') {
      const f = formTarjeta
      // Solo al crear: una compra ya guardada se puede editar aunque su tarjeta esté pausada
      if (f.tarjeta_id && !editandoId) {
        const tarjetaPerfil = misTarjetas.find(t => t.id === f.tarjeta_id)
        if (tarjetaPerfil && tarjetaPerfil.estado === 'pausada') {
          setError('Esta tarjeta está pausada. Actívala primero en el módulo Mis Tarjetas.')
          setSaving(false)
          return false
        }
      }
      const capital = parseFloat(f.monto_compra) || 0
      if (!capital || capital <= 0) {
        setError('El monto de la compra es obligatorio.')
        setSaving(false)
        return false
      }
      const meses = parseInt(f.num_cuotas) || 1
      const cuota = parseFloat((capital / meses).toFixed(2))
      payload = {
        tipo_deuda: 'tarjeta', tipo: f.tipo, emoji: f.emoji, nombre: f.nombre,
        descripcion: f.descripcion || null,
        categoria: f.categoria, limite: parseFloat(f.limite) || 0,
        capital, monto: capital, pendiente: capital, cuota, plazo_meses: meses,
        perfil_tarjeta_id: f.tarjeta_id || null, tasa: 0, tasa_interes: 0,
        dia_pago: parseInt(f.dia_pago) || null, color: f.color, estado: 'activa', pagadas: 0,
        ...(parseInt(f.dia_corte) ? { dia_corte: parseInt(f.dia_corte) } : {}),
        fecha_primer_pago: f.fecha_operacion || null,
        telefono: f.telefono || null,
      }
    } else if (tipoSeleccionado === 'prestamo' || tipoSeleccionado === 'financiacion') {
      const f = formPrestamo
      const capital = parseFloat(f.capital) || 0
      if (!capital || capital <= 0) {
        setError('El capital del préstamo es obligatorio.')
        setSaving(false)
        return false
      }
      const tasa = f.tiene_interes ? (parseFloat(f.tasa_interes) || 0) : 0
      const meses = f.plazo_libre ? null : (parseInt(f.plazo_meses) || null)
      // Cuota: la del contrato si la indicas; si no, sistema francés con el TIN
      const cuotaContrato = parseFloat(f.cuota_contrato) || 0
      const cuota = meses
        ? parseFloat((cuotaContrato > 0 ? cuotaContrato : calcularCuotaFrances(capital, tasa, meses)).toFixed(2))
        : 0
      // Total a pagar = cuota × plazo (incluye intereses)
      const total = meses ? totalPrestamo(capital, cuota, meses, tasa) : capital
      payload = {
        // Financiación (compras a plazos, coche, Klarna…) siempre es "debo"
        tipo_deuda: tipoSeleccionado, tipo: tipoSeleccionado === 'financiacion' ? 'debo' : f.tipo, emoji: f.emoji, nombre: f.nombre,
        descripcion: f.descripcion || null,
        categoria: f.categoria, capital, monto: total, pendiente: total,
        sistema_amortizacion: 'frances',
        tasa, tasa_interes: tasa, plazo_meses: meses, cuota,
        fecha_primer_pago: f.fecha_primer_pago || null, dia_pago: parseInt(f.dia_pago) || null,
        color: f.color, estado: 'activa', pagadas: 0,
        telefono: f.telefono || null,
      }
    } else {
      const f = formCuota
      const monto = parseFloat(f.monto) || 0
      if (!monto || monto <= 0) {
        setError('El monto de la cuota es obligatorio.')
        setSaving(false)
        return false
      }
      const numCuotas = parseInt(f.num_cuotas) > 0 ? parseInt(f.num_cuotas) : null
      const totalCuotas = numCuotas ? parseFloat((monto * numCuotas).toFixed(2)) : monto
      payload = {
        tipo_deuda: 'cuota', tipo: f.tipo, emoji: f.emoji, nombre: f.nombre,
        descripcion: f.descripcion || null,
        categoria: f.categoria,
        // Nº de cuotas lo indica el usuario; vacío = pago único
        cuota: monto,
        plazo_meses: numCuotas,
        monto: totalCuotas, capital: totalCuotas, pendiente: totalCuotas,
        fecha_primer_pago: f.fecha_primer_pago || null,
        dia_pago: parseInt(f.dia_pago) || null, color: f.color,
        estado: 'activa', pagadas: 0, tasa: 0, tasa_interes: 0,
        telefono: f.telefono || null,
      }
    }

    // Responsable (quién paga / a quién se cobra)
    {
      const fq = tipoSeleccionado === 'tarjeta' ? formTarjeta : (tipoSeleccionado === 'prestamo' || tipoSeleccionado === 'financiacion') ? formPrestamo : formCuota
      if (fq.quien) payload.quien = fq.quien
    }

    if (editandoId) {
      // Al editar NO se pierde el progreso: el pendiente se recalcula con los pagos y cargos ya registrados
      const movsD = movimientos[editandoId] || []
      const pagos = movsD.filter(m => m.tipo === 'pago').reduce((t, m) => t + (parseFloat(m.monto) || 0), 0)
      const cargos = movsD.filter(m => m.tipo === 'cargo').reduce((t, m) => t + (parseFloat(m.monto) || 0), 0)
      const original = deudas.find(d => d.id === editandoId)
      const base = payload.monto ?? payload.capital ?? 0
      payload.monto = parseFloat((base + cargos).toFixed(2))
      payload.pendiente = Math.max(0, parseFloat((base + cargos - pagos).toFixed(2)))
      payload.estado = payload.pendiente <= 0 ? 'pagada' : (original?.estado === 'pausada' ? 'pausada' : 'activa')
      delete payload.pagadas
      // Deudas antiguas sin TIN: se mantienen con su cálculo anterior
      if (payload.sistema_amortizacion && original && !esFrances(original) && !(payload.tasa > 0)) {
        delete payload.sistema_amortizacion
      }
      const { error: err, omitidas } = await guardarTolerante(
        pl => supabase.from('deudas').update(pl).eq('id', editandoId), payload, columnasOpcionales(payload))
      if (err) { setError(mensajeError(err)); setSaving(false); return false }
      avisarOmitidas(omitidas)
    } else {
      // Abono previo: lo ya pagado antes de usar la app (no afecta a tus ingresos actuales)
      const f = tipoSeleccionado === 'tarjeta' ? formTarjeta : (tipoSeleccionado === 'prestamo' || tipoSeleccionado === 'financiacion') ? formPrestamo : formCuota
      let cuotasPrevias = Math.max(0, parseInt(f.cuotas_previas) || 0)
      if (payload.plazo_meses) cuotasPrevias = Math.min(cuotasPrevias, payload.plazo_meses)
      // Si solo indicas las cuotas pagadas, el importe es cuota × cuotas
      const abonoIndicado = parseFloat(String(f.abono_previo || '').replace(',', '.')) || 0
      const abonoBase = abonoIndicado > 0 ? abonoIndicado : (cuotasPrevias > 0 ? (payload.cuota || 0) * cuotasPrevias : 0)
      const abono = parseFloat(Math.min(abonoBase, payload.pendiente || 0).toFixed(2))
      if (abono > 0) {
        payload.pendiente = parseFloat(((payload.pendiente || 0) - abono).toFixed(2))
        payload.pagadas = cuotasPrevias
        if (payload.pendiente <= 0) payload.estado = 'pagada'
      }
      const { data: nueva, error: err, omitidas } = await guardarTolerante(
        pl => supabase.from('deudas').insert([pl]).select('id').single(),
        { ...payload, orden: deudas.length }, columnasOpcionales(payload))
      if (err) { setError(mensajeError(err)); setSaving(false); return false }
      avisarOmitidas(omitidas)
      if (abono > 0 && nueva?.id) {
        const { error: errAbono } = await registrarAbonoPrevio(
          { ...payload, id: nueva.id, created_at: new Date().toISOString() }, abono, cuotasPrevias, fechaHoy())
        if (errAbono) toast('La deuda se creó, pero no se pudo guardar el abono previo: ' + errAbono.message)
      }
    }

    toast(editandoId ? 'Deuda actualizada' : 'Deuda registrada', 'success')
    setSaving(false)
    await cargar()
    return true
  }

  async function marcarPagada(deuda) {
    if (saving) return
    const now = new Date()
    const mes = now.getMonth() + 1
    const año = now.getFullYear()
    const movsD = movimientos[deuda.id] || []
    // Cuota que toca (recalculada si pagaste de más en una deuda sin intereses)
    const monto = Math.min(cuotaVigente(deuda, movsD) || deuda.pendiente || 0, deuda.pendiente || Infinity)
    if (!monto) return

    // 🟡 FIX: guard de doble pago — verificamos en el hook, no solo en la UI
    // Tarjetas con corte: el pago cubre la letra pendiente (p.ej. pagar el 29 nov cubre la del 3 dic)
    const objetivo = deuda.dia_corte ? mesQueCubrePago(deuda, movsD, fechaHoy()) : { mes, año }
    const yaPageEste = letraCubierta(deuda, movsD, objetivo.mes, objetivo.año)
    if (yaPageEste) {
      toast('Ya existe un pago registrado para este mes', 'warning')
      return
    }

    setSaving(true)
    const hoy = fechaHoy()
    const nuevoPendiente = Math.max(0, (deuda.pendiente || 0) - monto)
    const nuevosPagados = (deuda.pagadas || 0) + 1
    const nuevoEstado = nuevoPendiente <= 0 ? 'pagada' : 'activa'

    const { data: dmData, error: dmError } = await supabase.rpc('registrar_deuda_movimiento', {
      p_deuda_id: deuda.id, p_tipo: 'pago',
      p_descripcion: `Cuota mensual: ${deuda.nombre}`,
      p_monto: monto, p_fecha: hoy, p_mes: objetivo.mes, p_año: objetivo.año,
    })
    if (dmError) { setError(dmError.message); setSaving(false); return }

    // 🔴 FIX: normalizamos data de RPC (puede ser objeto o array)
    const dmId = (Array.isArray(dmData) ? dmData[0]?.id : dmData?.id) || null

    const tipoMov = deuda.tipo === 'medeben' ? 'ingreso' : 'egreso'
    const { data: movData, error: movError } = await supabase.from('movimientos').insert([{
      tipo: tipoMov, categoria: 'deuda',
      descripcion: deuda.tipo === 'medeben'
        ? `Cobro deuda: ${deuda.nombre}`
        : `Pago cuota: ${deuda.nombre}`,
      monto, fecha: hoy, quien: deuda.quien || 'Ambos',
      deuda_id: deuda.id,
      deuda_movimiento_id: dmId,
    }]).select()

    if (movError) {
      if (dmId) await supabase.from('deuda_movimientos').delete().eq('id', dmId)
      setError(movError.message); setSaving(false); return
    }

    const { error: deudaError } = await supabase.from('deudas').update({
      pendiente: nuevoPendiente, pagadas: nuevosPagados, estado: nuevoEstado
    }).eq('id', deuda.id)

    if (deudaError) {
      if (movData?.[0]?.id) await supabase.from('movimientos').delete().eq('id', movData[0].id)
      if (dmId) await supabase.from('deuda_movimientos').delete().eq('id', dmId)
      setError(deudaError.message); setSaving(false); return
    }

    setDeudas(prev => prev.map(d => d.id === deuda.id
      ? { ...d, pendiente: nuevoPendiente, pagadas: nuevosPagados, estado: nuevoEstado } : d))
    setMovimientos(prev => ({
      ...prev,
      [deuda.id]: [...(prev[deuda.id] || []), {
        // 🔴 FIX: usamos dmId normalizado
        id: dmId, tipo: 'pago', monto, fecha: hoy, mes: objetivo.mes, año: objetivo.año,
        descripcion: `Cuota mensual: ${deuda.nombre}`,
        deuda_id: deuda.id,
      }]
    }))
    toast(nuevoEstado === 'pagada' ? `¡${deuda.nombre} saldada! 🎉` : 'Pago registrado', 'success')
    setSaving(false)
  }

  async function agregarMovimiento({ deudaId, formMov }) {
    if (saving) return false
    const now = new Date()
    const mes = now.getMonth() + 1
    const año = now.getFullYear()
    setSaving(true)
    const monto = parseFloat(formMov.monto)
    const deuda = deudas.find(d => d.id === deudaId)
    const esPrevio = formMov.tipo === 'pago' && !!formMov.previo

    // Mes que cubre el pago: el de la fecha; si ese mes ya está pagado, es un
    // pago adelantado y cubre el siguiente mes libre.
    let mesMov = mes, añoMov = año
    if (formMov.fecha) {
      const [fy, fm] = formMov.fecha.split('-').map(Number)
      mesMov = fm; añoMov = fy
    }
    if (formMov.tipo === 'pago' && !esPrevio && deuda) {
      const t = mesQueCubrePago(deuda, movimientos[deudaId] || [], formMov.fecha)
      mesMov = t.mes; añoMov = t.año
    }

    let data, error
    if (esPrevio && deuda) {
      // Abono previo: repartido en las cuotas que cubre, marcadas en sus meses (sin gasto)
      const n = Math.max(0, parseInt(formMov.cuotasCubre) || 0)
      const r = await registrarAbonoPrevio(
        { ...deuda }, monto, deuda.plazo_meses ? Math.min(n, deuda.plazo_meses) : n,
        formMov.fecha || fechaHoy(), formMov.descripcion, movimientos[deudaId] || [])
      error = r.error; data = r.movs
    } else {
      const r = await supabase.rpc('registrar_deuda_movimiento', {
        p_deuda_id: deudaId, p_tipo: formMov.tipo,
        p_descripcion: formMov.descripcion, p_monto: monto,
        p_fecha: formMov.fecha, p_mes: mesMov, p_año: añoMov,
      })
      error = r.error; data = r.data
    }
    if (error) { setError(error.message); setSaving(false); return false }

    if (!error && deuda) {
      // 🔴 FIX: normalizamos data — la RPC puede devolver objeto o array
      const nuevos = Array.isArray(data) ? data.filter(Boolean) : [data]
      const movNuevo = nuevos[0]
      const movId = movNuevo?.id || null

      setMovimientos(prev => ({ ...prev, [deudaId]: [...(prev[deudaId] || []), ...nuevos] }))

      let nuevoPendiente = deuda.pendiente || 0
      let nuevosPagados = deuda.pagadas || 0

      if (formMov.tipo === 'pago') {
        nuevoPendiente = Math.max(0, nuevoPendiente - monto)
        nuevosPagados += esPrevio ? Math.max(0, parseInt(formMov.cuotasCubre) || 0) : 1
        if (deuda.plazo_meses) nuevosPagados = Math.min(nuevosPagados, deuda.plazo_meses)

        // El abono previo NO se registra como gasto (no sale de tus ingresos actuales)
        if (!esPrevio) {
        const tipoMov = deuda.tipo === 'medeben' ? 'ingreso' : 'egreso'
        await supabase.from('movimientos').insert([{
          tipo: tipoMov, categoria: 'deuda',
          descripcion: deuda.tipo === 'medeben'
            ? `Cobro deuda: ${deuda.nombre}`
            : `Pago cuota: ${deuda.nombre}`,
          monto, fecha: formMov.fecha, quien: deuda.quien || 'Ambos',
          deuda_id: deuda.id,
          // 🔴 FIX: usamos movId normalizado
          deuda_movimiento_id: movId,
        }])
        }

        const { error: updateError } = await supabase.from('deudas').update({
          pendiente: nuevoPendiente,
          pagadas: nuevosPagados,
          estado: nuevoPendiente <= 0 ? 'pagada' : 'activa',
        }).eq('id', deudaId)
        if (updateError) { setError(updateError.message); setSaving(false); return false }

      } else {
        nuevoPendiente = nuevoPendiente + monto
        const nuevoMonto = (deuda.monto || 0) + monto
        await supabase.from('deudas').update({
          pendiente: nuevoPendiente,
          monto: nuevoMonto,
          estado: 'activa',
        }).eq('id', deudaId)
        setDeudas(prev => prev.map(d => d.id === deudaId
          ? { ...d, pendiente: nuevoPendiente, monto: nuevoMonto, estado: 'activa' } : d))
        setSaving(false)
        return true
      }

      setDeudas(prev => prev.map(d => d.id === deudaId
        ? { ...d, pendiente: nuevoPendiente, pagadas: nuevosPagados, estado: nuevoPendiente <= 0 ? 'pagada' : 'activa' } : d))
      toast(esPrevio ? 'Abono previo registrado' : 'Pago registrado', 'success')
    }
    setSaving(false)
    return true
  }

  async function editarMovimiento({ editandoMov, formMov }) {
    if (saving) return false
    setSaving(true)

    const montoNuevo = parseFloat(formMov.monto)
    const deuda = deudas.find(d => d.id === editandoMov.deuda_id)
    if (!deuda) { setSaving(false); return false }

    const cambios = { descripcion: formMov.descripcion, monto: montoNuevo, fecha: formMov.fecha }
    // Si cambias la fecha de un pago, pasa a contar en el mes de la fecha nueva
    // (antes seguía contando en el mes antiguo). Los abonos previos no se mueven.
    if (editandoMov.tipo === 'pago' && editandoMov.mes && !esAbonoPrevio(editandoMov)
      && formMov.fecha && formMov.fecha !== editandoMov.fecha) {
      const otros = (movimientos[deuda.id] || []).filter(m => m.id !== editandoMov.id)
      const t = mesQueCubrePago(deuda, otros, formMov.fecha)
      cambios.mes = t.mes
      cambios.año = t.año
    }
    const { error } = await supabase.from('deuda_movimientos').update(cambios).eq('id', editandoMov.id)
    if (error) { setError(error.message); setSaving(false); return false }

    {
      const { data: todosMovs } = await supabase
        .from('deuda_movimientos')
        .select('tipo, monto')
        .eq('deuda_id', deuda.id)

      const totalPagado = (todosMovs || []).filter(m => m.tipo === 'pago').reduce((s, m) => s + (m.monto || 0), 0)
      const totalCargos = (todosMovs || []).filter(m => m.tipo === 'cargo').reduce((s, m) => s + (m.monto || 0), 0)
      const nuevoMonto = baseTotalDeuda(deuda) + totalCargos
      const nuevoPendiente = Math.max(0, nuevoMonto - totalPagado)
      const nuevoEstado = nuevoPendiente <= 0 ? 'pagada' : 'activa'

      if (editandoMov.tipo === 'pago') {
        const { data: movGeneral } = await supabase
          .from('movimientos').select('id')
          .eq('deuda_movimiento_id', editandoMov.id).limit(1)
        if (movGeneral?.[0]?.id) {
          await supabase.from('movimientos').update({
            monto: montoNuevo, descripcion: formMov.descripcion, fecha: formMov.fecha,
          }).eq('id', movGeneral[0].id)
        }
      }

      await supabase.from('deudas').update({
        pendiente: nuevoPendiente, monto: nuevoMonto, estado: nuevoEstado,
      }).eq('id', deuda.id)

      await cargar()
    }

    toast('Movimiento actualizado', 'success')
    setSaving(false)
    return true
  }

  // 🔴 FIX: lógica de ramas cargo/pago reescrita — eliminado delete duplicado
  // Antes: el delete de deuda_movimientos ocurría dentro del else (cargo) Y también
  // después del else (pago), pero el código era confuso y propenso a errores.
  // Ahora: cada rama maneja su propio delete de forma explícita y clara.
  async function eliminarMovimiento(mov, showConfirm) {
    showConfirm('¿Eliminar este movimiento y revertir el pendiente?', async () => {
      const deuda = deudas.find(d => d.id === mov.deuda_id)
      if (!deuda) return

      // ── Rama CARGO ───────────────────────────────────────────────────────
      if (mov.tipo === 'cargo') {
        const nuevoPendiente = Math.max(0, (deuda.pendiente || 0) - mov.monto)
        const nuevoMonto = Math.max(deuda.capital || 0, (deuda.monto || 0) - mov.monto)

        const { error } = await supabase.from('deuda_movimientos').delete().eq('id', mov.id)
        if (error) { setError(error.message); return }

        const nuevoEstado = nuevoPendiente <= 0 ? 'pagada' : 'activa'
        await supabase.from('deudas').update({
          pendiente: nuevoPendiente, monto: nuevoMonto, estado: nuevoEstado
        }).eq('id', mov.deuda_id)

        toast('Movimiento eliminado', 'success')
        await cargar()
        return
      }

      // ── Rama PAGO ────────────────────────────────────────────────────────
      let nuevoPendiente = deuda.pendiente || 0
      let nuevosPagados = deuda.pagadas || 0

      nuevoPendiente = Math.min(
        deuda.monto || (nuevoPendiente + mov.monto),
        nuevoPendiente + mov.monto
      )
      // Los abonos previos sin mes no cuentan como letra mensual
      if (mov.mes) nuevosPagados = Math.max(0, nuevosPagados - 1)
      const previo = esAbonoPrevio(mov)

      // Buscar y eliminar el movimiento general vinculado
      const { data: movGeneralData } = await supabase
        .from('movimientos').select('id')
        .eq('deuda_movimiento_id', mov.id).limit(1)

      if (movGeneralData?.[0]?.id) {
        await supabase.from('movimientos').delete().eq('id', movGeneralData[0].id)
      } else if (mov.mes && !previo) {
        // Fallback (pagos antiguos sin vínculo): buscar UN gasto que coincida y borrarlo por id.
        // ⚠️ Antes se hacía delete().limit(1), pero el límite no aplica al borrar y podía
        // eliminar TODOS los gastos de esa deuda con el mismo importe.
        // Los abonos previos (sin mes) nunca crearon gasto, así que no se busca nada.
        let q = supabase.from('movimientos').select('id')
          .eq('categoria', 'deuda')
          .eq('monto', mov.monto)
          .eq('deuda_id', mov.deuda_id)
          .is('deuda_movimiento_id', null)
        if (mov.fecha) q = q.eq('fecha', mov.fecha)
        const { data: candidatos } = await q.limit(1)
        if (candidatos?.[0]?.id) {
          await supabase.from('movimientos').delete().eq('id', candidatos[0].id)
        }
      }

      const { error } = await supabase.from('deuda_movimientos').delete().eq('id', mov.id)
      if (error) { setError(error.message); return }

      const nuevoEstado = nuevoPendiente <= 0 ? 'pagada' : 'activa'
      await supabase.from('deudas').update({
        pendiente: nuevoPendiente, pagadas: nuevosPagados, estado: nuevoEstado
      }).eq('id', mov.deuda_id)

      toast('Movimiento eliminado', 'success')
      await cargar()
    })
  }

  async function eliminarDeuda(id, { cardActiva, setCardActiva, expandido, setExpandido, tablaVisible, setTablaVisible, showConfirm }) {
    showConfirm('¿Eliminar esta deuda? Los pagos que ya hiciste se mantienen en tus gastos.', async () => {
      setSaving(true)
      try {
        // Los gastos reales (cuotas pagadas) NO se borran: es dinero que salió de verdad
        // y borrarlos descuadraría los meses anteriores. Solo se desvinculan de la deuda.
        const { error: err0 } = await supabase.from('movimientos')
          .update({ deuda_id: null, deuda_movimiento_id: null }).eq('deuda_id', id)
        if (err0) throw new Error('Error al desvincular los pagos: ' + err0.message)
        const { error: err1 } = await supabase.from('deuda_movimientos').delete().eq('deuda_id', id)
        if (err1) throw new Error('Error al borrar movimientos de deuda: ' + err1.message)
        const { error: err2 } = await supabase.from('deudas').delete().eq('id', id)
        if (err2) throw new Error('Error al borrar la deuda: ' + err2.message)
        if (cardActiva === id) setCardActiva(null)
        if (expandido === id) setExpandido(null)
        if (tablaVisible === id) setTablaVisible(null)
        toast('Deuda eliminada', 'success')
        await cargar()
      } catch (err) {
        toast(err.message)
      } finally { setSaving(false) }
    })
  }

  async function reordenarDeudas({ active, over }) {
    if (!over || active.id === over.id) return
    const oldIndex = deudas.findIndex(d => d.id === active.id)
    const newIndex = deudas.findIndex(d => d.id === over.id)
    const reordered = arrayMove(deudas, oldIndex, newIndex)
    setDeudas(reordered)
    const updates = reordered
      .map((d, i) => ({ id: d.id, orden: i }))
      .filter((u, i) => u.id !== deudas[i]?.id)
    await Promise.all(updates.map(u => supabase.from('deudas').update({ orden: u.orden }).eq('id', u.id)))
  }

  return {
    deudas,
    setDeudas,
    movimientos,
    misTarjetas,
    loading,
    saving,
    error,
    setError,
    cargar,
    guardarDeuda,
    marcarPagada,
    agregarMovimiento,
    editarMovimiento,
    eliminarMovimiento,
    eliminarDeuda,
    reordenarDeudas,
  }
}