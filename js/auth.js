/* Autenticação via Supabase Auth. O cadastro público fica desativado no projeto — só o
   admin cria acessos (pelo painel do Supabase). Sessão fica salva pelo próprio supabase-js
   (localStorage), então recarregar a página não pede login de novo enquanto a sessão for válida. */
const Auth = (() => {
  let currentSession = null;

  async function init() {
    const { data } = await sb.auth.getSession();
    currentSession = data.session || null;
    sb.auth.onAuthStateChange((_event, session) => { currentSession = session; });
    return currentSession;
  }

  function isLoggedIn() { return !!currentSession; }

  async function logIn({ email, password }) {
    const { data, error } = await sb.auth.signInWithPassword({ email: (email || '').trim(), password });
    if (error) {
      const msg = /invalid login credentials/i.test(error.message)
        ? 'E-mail ou senha incorretos.'
        : error.message;
      return { ok: false, error: msg };
    }
    currentSession = data.session;
    return { ok: true };
  }

  async function logOut() {
    await sb.auth.signOut();
    currentSession = null;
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

  function getCurrentUser() { return currentSession ? currentSession.user : null; }
  function getUsername() {
    const u = getCurrentUser();
    if (!u) return null;
    return (u.user_metadata && u.user_metadata.nome) || u.email;
  }
  function getEmail() {
    const u = getCurrentUser();
    return u ? u.email : null;
  }

  return { init, isLoggedIn, logIn, logOut, sendPasswordReset, updatePassword, getCurrentUser, getUsername, getEmail };
})();
