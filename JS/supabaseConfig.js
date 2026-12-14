/* ============================================================
   CONFIGURACIÓN SUPABASE (compartida por todas las páginas)
   Reemplaza estos valores con los tuyos en:
   supabase.com → tu proyecto → Settings → API
   ============================================================ */
const SUPABASE_URL = 'https://lrrcpyqphnxyzirfgyzq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_gyC4JtldOz-2yitHUIIFUg_kgqVly4U';

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_KEY);
