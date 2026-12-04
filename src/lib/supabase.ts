
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://odydkgcnkumapwjuhvmg.supabase.co'

const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_1xt5CnWkw1y9zNbtN98dXg_hmeKyNYP'

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
)
