-- Tarjetas: periodo de corte y forma de pago configurable por tarjeta
--   modalidad_pago: 'total'      → pagas todo el extracto (sin intereses)
--                   'cuota_fija' → pagas una cantidad fija al mes (revolving)
--                   'porcentaje' → pagas un % del saldo (con mínimo)
--   tin_aplazado:   TIN anual (%) que cobra la tarjeta sobre lo que no pagas
ALTER TABLE public.perfiles_tarjetas
  ADD COLUMN IF NOT EXISTS modalidad_pago text NOT NULL DEFAULT 'total',
  ADD COLUMN IF NOT EXISTS cuota_fija numeric NULL,
  ADD COLUMN IF NOT EXISTS porcentaje_pago numeric NULL,
  ADD COLUMN IF NOT EXISTS pago_minimo numeric NULL,
  ADD COLUMN IF NOT EXISTS tin_aplazado numeric NULL,
  ADD COLUMN IF NOT EXISTS tae_aplazado numeric NULL;

-- Las compras con tarjeta guardan el día de corte para calcular cuándo se pagan
ALTER TABLE public.deudas
  ADD COLUMN IF NOT EXISTS dia_corte integer NULL;

-- Copia el día de corte de cada tarjeta a sus compras ya registradas.
-- Excepción: compras antiguas creadas desde Gastos cuando el pago es posterior al corte
-- en el mismo mes (ej. corte 15 / pago 25): ahí fecha_primer_pago ya es la fecha de pago
-- y añadir el corte la movería un mes.
UPDATE public.deudas d
   SET dia_corte = t.dia_corte
  FROM public.perfiles_tarjetas t
 WHERE d.perfil_tarjeta_id = t.id
   AND d.dia_corte IS NULL
   AND t.dia_corte IS NOT NULL
   AND NOT (
     t.dia_pago > t.dia_corte
     AND d.fecha_primer_pago IS NOT NULL
     AND EXTRACT(DAY FROM d.fecha_primer_pago)::int = t.dia_pago
   );
