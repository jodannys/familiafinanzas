import { supabase } from '@/lib/supabase'
import { mesQueCubrePago } from '@/lib/utils'

/**
 * Tras registrar un pago de deuda con la RPC `registrar_movimiento` (que usa el mes de la fecha),
 * corrige el mes/año de la letra que cubre:
 *  - pagos adelantados → siguiente mes sin pagar
 *  - tarjetas con corte → la letra pendiente (pagar el 29 nov cubre la del 3 dic)
 * Si algo falla no bloquea: el pago ya quedó registrado.
 */
export async function ajustarMesLetra(deudaId, dmId, fecha) {
  if (!deudaId || !dmId) return
  try {
    const [{ data: deuda }, { data: movs }] = await Promise.all([
      supabase.from('deudas').select('*').eq('id', deudaId).single(),
      supabase.from('deuda_movimientos').select('id, tipo, mes, año, monto').eq('deuda_id', deudaId).eq('tipo', 'pago'),
    ])
    if (!deuda) return
    const otros = (movs || []).filter(m => m.id !== dmId)
    const actual = (movs || []).find(m => m.id === dmId)
    const { mes, año } = mesQueCubrePago(deuda, otros, fecha)
    if (actual && (actual.mes !== mes || actual.año !== año)) {
      await supabase.from('deuda_movimientos').update({ mes, año }).eq('id', dmId)
    }
  } catch (e) {
    console.warn('[ajustarMesLetra]', e)
  }
}
