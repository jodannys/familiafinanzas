-- Propietario de la tarjeta en "Mis Tarjetas": nombre del miembro del hogar (como deudas.quien / movimientos.quien)
-- 'Ambos' = tarjeta compartida. Las compras hechas con la tarjeta heredan este propietario.
ALTER TABLE public.perfiles_tarjetas
  ADD COLUMN IF NOT EXISTS quien text;
