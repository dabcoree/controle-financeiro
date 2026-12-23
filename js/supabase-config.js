/* Configuração de conexão com o Supabase.
   A "anon key" é pública por definição (protege via RLS no banco, não por sigilo desta chave) —
   pode ficar no código-fonte normalmente. NUNCA coloque aqui a service_role/secret key. */
const SUPABASE_CONFIG = {
  url: 'https://gsthdcgeipzzweupdluu.supabase.co',
  anonKey: 'sb_publishable_2hKK1ZxuItq894a2MK9LHA_nhHuQo52',
};

// O link de recuperação de senha chega no endereço e o supabase-js o limpa ao iniciar: guarda antes.
if (/[#&]type=recovery/.test(location.hash)) sessionStorage.setItem('cf_recuperacao', '1');
// Link vencido ou já usado chega como erro no endereço: guarda para explicar e limpa, sem encerrar a sessão aberta.
let linkDeEmailVencido = /[#&]error(_code)?=/.test(location.hash);
if (linkDeEmailVencido) history.replaceState(null, '', location.pathname + location.search);

const sb = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
