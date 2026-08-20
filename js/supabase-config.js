/* Configuração de conexão com o Supabase.
   A "anon key" é pública por definição (protege via RLS no banco, não por sigilo desta chave) —
   pode ficar no código-fonte normalmente. NUNCA coloque aqui a service_role/secret key. */
const SUPABASE_CONFIG = {
  url: 'https://gsthdcgeipzzweupdluu.supabase.co',
  anonKey: 'sb_publishable_2hKK1ZxuItq894a2MK9LHA_nhHuQo52',
};

const sb = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
