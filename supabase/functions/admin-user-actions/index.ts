// Edge Function: ações administrativas sobre usuários (trocar senha / excluir).
// A service_role key fica só aqui (no servidor), nunca no código do site.
// Deploy: supabase functions deploy admin-user-actions (ou via MCP/dashboard).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Não autenticado.' }, 401);
    // getUser() sem argumento depende de sessão local (não existe em servidor) — por isso
    // o token precisa ser passado explicitamente aqui.
    const jwt = authHeader.replace(/^Bearer\s+/i, '');

    const callerClient = createClient(SUPABASE_URL, ANON_KEY);
    const { data: userData, error: userErr } = await callerClient.auth.getUser(jwt);
    if (userErr || !userData?.user) {
      return json({ error: 'Sessão inválida ou expirada. Saia e entre novamente.' }, 401);
    }
    const caller = userData.user;

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    const { data: profile } = await admin.from('profiles').select('role').eq('id', caller.id).maybeSingle();
    if (!profile || profile.role !== 'admin') {
      return json({ error: 'Apenas administradores podem fazer isso.' }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const { action, userId, newPassword } = body as { action?: string; userId?: string; newPassword?: string };

    if (action === 'reset_password') {
      if (!userId || !newPassword || newPassword.length < 6) {
        return json({ error: 'Informe o usuário e uma senha com pelo menos 6 caracteres.' }, 400);
      }
      const { error } = await admin.auth.admin.updateUserById(userId, { password: newPassword });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === 'delete_user') {
      if (!userId) return json({ error: 'Informe o usuário.' }, 400);
      if (userId === caller.id) return json({ error: 'Você não pode excluir a própria conta de admin.' }, 400);
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    return json({ error: 'Ação desconhecida.' }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
