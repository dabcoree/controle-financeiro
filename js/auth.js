/* Autenticação via Supabase Auth. Qualquer pessoa pode se cadastrar (e-mail/senha), mas o
   acesso só é liberado depois que o admin aprova (tabela `profiles`, coluna `approved`).
   Sessão fica salva pelo próprio supabase-js (localStorage), então recarregar a página não
   pede login de novo enquanto a sessão for válida. */
const Auth = (() => {
  let currentSession = null;
  let currentProfile = null;
  let ouvindo = false;

  async function init() {
    const { data, error } = await sb.auth.getSession();
    // Sem conexão para renovar o acesso não é o mesmo que estar deslogado.
    if (error && !data.session && (error.name === 'AuthRetryableFetchError' || /fetch|network/i.test(error.message))) throw error;
    currentSession = data.session || null;
    if (!ouvindo) sb.auth.onAuthStateChange((_event, session) => { currentSession = session; });
    ouvindo = true;
    return currentSession;
  }

  // Enquanto houver recuperação pendente, o app só mostra a tela de nova senha.
  function emRecuperacao() { return sessionStorage.getItem('cf_recuperacao') === '1'; }
  function definirRecuperacao(ativa) {
    if (ativa) sessionStorage.setItem('cf_recuperacao', '1'); else sessionStorage.removeItem('cf_recuperacao');
  }

  function isLoggedIn() { return !!currentSession; }

  async function signUp({ nome, email, password }) {
    const { data, error } = await sb.auth.signUp({
      email: (email || '').trim(),
      password,
      options: { data: { nome: (nome || '').trim() } }
    });
    if (error) {
      const msg = /already registered|user already exists/i.test(error.message)
        ? 'Já existe uma conta com este e-mail.'
        : error.message;
      return { ok: false, error: msg };
    }
    const needsEmailConfirm = !data.session;
    if (data.session) currentSession = data.session;
    return { ok: true, needsEmailConfirm };
  }

  async function logIn({ email, password }) {
    const { data, error } = await sb.auth.signInWithPassword({ email: (email || '').trim(), password });
    if (error) {
      const msg = /invalid login credentials/i.test(error.message)
        ? 'E-mail ou senha incorretos.'
        : /email not confirmed/i.test(error.message)
          ? 'Confirme seu e-mail antes de entrar (verifique sua caixa de entrada).'
          : error.message;
      return { ok: false, error: msg };
    }
    currentSession = data.session;
    return { ok: true };
  }

  async function logOut() {
    await sb.auth.signOut();
    definirRecuperacao(false);
    currentSession = null;
    currentProfile = null;
  }

  async function sendPasswordReset(email) {
    const { error } = await sb.auth.resetPasswordForEmail((email || '').trim(), {
      redirectTo: window.location.origin + window.location.pathname
    });
    if (error) throw error;
    return true;
  }

  async function updatePassword(newPassword) {
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return true;
  }

  // ---------------- Perfil / aprovação ----------------
  async function loadProfile() {
    if (!currentSession) { currentProfile = null; return null; }
    const { data, error } = await sb.from('profiles').select('*').eq('id', currentSession.user.id).maybeSingle();
    if (error) throw error; // falha de leitura: quem chamou avisa e tenta de novo, sem deslogar
    currentProfile = data;
    return data;
  }
  function getProfile() { return currentProfile; }
  function isApproved() { return !!(currentProfile && currentProfile.approved); }
  function isAdmin() { return !!(currentProfile && currentProfile.role === 'admin'); }

  // ---------------- Administração (aprovar/gerenciar usuários) ----------------
  async function listPendingUsers() {
    const { data, error } = await sb.from('profiles').select('*').eq('approved', false).order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }
  async function listApprovedUsers() {
    const { data, error } = await sb.from('profiles').select('*').eq('approved', true).order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }
  async function approveUser(userId) {
    const { error } = await sb.from('profiles').update({ approved: true }).eq('id', userId);
    if (error) throw error;
  }
  async function revokeUser(userId) {
    const { error } = await sb.from('profiles').update({ approved: false }).eq('id', userId);
    if (error) throw error;
  }

  // Ações que exigem a chave mestra (rodam numa Edge Function, nunca no navegador)
  async function callAdminFunction(payload) {
    if (!currentSession) throw new Error('Sessão inválida.');
    const resp = await fetch(`${SUPABASE_CONFIG.url}/functions/v1/admin-user-actions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(body.error || 'Não foi possível concluir a ação.');
    return body;
  }
  async function adminResetPassword(userId, newPassword) {
    return callAdminFunction({ action: 'reset_password', userId, newPassword });
  }
  async function adminDeleteUser(userId) {
    return callAdminFunction({ action: 'delete_user', userId });
  }

  function getCurrentUser() { return currentSession ? currentSession.user : null; }
  function getUsername() {
    const u = getCurrentUser();
    if (!u) return null;
    return (u.user_metadata && u.user_metadata.nome) || (currentProfile && currentProfile.nome) || u.email;
  }
  function getEmail() {
    const u = getCurrentUser();
    return u ? u.email : null;
  }

  return {
    init, isLoggedIn, emRecuperacao, definirRecuperacao, signUp, logIn, logOut, sendPasswordReset, updatePassword,
    loadProfile, getProfile, isApproved, isAdmin,
    listPendingUsers, listApprovedUsers, approveUser, revokeUser, adminResetPassword, adminDeleteUser,
    getCurrentUser, getUsername, getEmail
  };
})();
