-- Tarjetas de débito en "Mis Tarjetas"
--   tipo_tarjeta: 'credito' (por defecto) | 'debito'
-- Las de débito no tienen límite, corte ni intereses: el dinero sale directo de la cuenta.
ALTER TABLE public.perfiles_tarjetas
  ADD COLUMN IF NOT EXISTS tipo_tarjeta text NOT NULL DEFAULT 'credito';
