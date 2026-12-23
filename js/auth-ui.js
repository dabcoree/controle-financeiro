/* Telas de autenticação: login, cadastro (com aprovação pendente do admin), recuperação de
   senha e troca de senha. O "gate" bloqueia o acesso até: (1) login válido e (2) aprovação. */
const AuthUI = (() => {

  function screenShell(title, subtitle, formEl) {
    const overlay = Utils.el('div', { class: 'auth-screen' });
    const card = Utils.el('div', { class: 'auth-card' });
    const logo = Utils.el('div', { class: 'auth-logo' });
    logo.appendChild(Utils.el('div', { class: 'logo-mark' }, '$'));
    card.appendChild(logo);
    card.appendChild(Utils.el('h2', { class: 'auth-title' }, title));
    card.appendChild(Utils.el('div', { class: 'auth-subtitle' }, subtitle));
    card.appendChild(formEl);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    return overlay;
  }

  function field(label, type, placeholder) {
    const wrap = Utils.el('div', { class: 'form-field' });
    wrap.appendChild(Utils.el('label', {}, label));
    const input = Utils.el('input', { type, placeholder: placeholder || '', autocomplete: type === 'password' ? 'current-password' : 'email' });
    wrap.appendChild(input);
    return { wrap, input };
  }

  // ---------------- Fluxo principal ----------------
  let liberado = false, ouvindo = false;
  async function novaSenha() {
    document.querySelector('.auth-screen')?.remove();
    await new Promise((resolve) => renderSetNewPassword(resolve));
    Auth.definirRecuperacao(false);
  }

  async function gate() {
    if (!ouvindo) sb.auth.onAuthStateChange((event) => {
      if (event !== 'PASSWORD_RECOVERY') return;
      Auth.definirRecuperacao(true);
      if (liberado) novaSenha(); // com o app já aberto; antes disso, quem mostra é o laço abaixo
    });
    ouvindo = true;

    while (true) {
      if (!Auth.isLoggedIn()) {
        Auth.definirRecuperacao(false); // link vencido ou sessão encerrada
        await new Promise((resolve) => renderLogin(resolve));
      }
      if (Auth.emRecuperacao()) await novaSenha();
      const profile = await Auth.loadProfile();
      if (!profile) {
        await Auth.logOut();
        continue;
      }
      if (!profile.approved) {
        const action = await new Promise((resolve) => renderPending(resolve));
        if (action === 'logout') { await Auth.logOut(); }
        continue;
      }
      if (Auth.emRecuperacao()) continue;
      document.querySelector('.auth-screen')?.remove();
      liberado = true;
      return true;
    }
  }

  // ---------------- Login ----------------
  function renderLogin(resolve) {
    const form = Utils.el('div', { class: 'form-grid cols-1' });
    const fEmail = field('E-mail', 'email');
    const fPass = field('Senha', 'password');
    form.appendChild(fEmail.wrap); form.appendChild(fPass.wrap);

    const errorBox = Utils.el('div', { class: 'auth-error', style: 'display:none' });
    form.appendChild(errorBox);
    if (linkDeEmailVencido) {
      errorBox.textContent = 'Este link venceu ou já foi usado. Peça outro em "Esqueci minha senha".';
      errorBox.style.display = '';
      linkDeEmailVencido = false;
    }

    const btnEntrar = Utils.el('button', { class: 'btn btn-primary btn-block' }, 'Entrar');
    form.appendChild(btnEntrar);

    const links = Utils.el('div', { class: 'flex-between', style: 'margin-top:4px' });
    const forgotLink = Utils.el('div', { class: 'auth-forgot' }, 'Esqueci minha senha');
    const signupLink = Utils.el('div', { class: 'auth-forgot' }, 'Criar conta');
    links.appendChild(forgotLink); links.appendChild(signupLink);
    form.appendChild(links);

    const overlay = screenShell('Finance Control', 'Entre com seu e-mail e senha.', form);
    fEmail.input.focus();

    async function tryLogin() {
      errorBox.style.display = 'none';
      if (!fEmail.input.value.trim() || !fPass.input.value) {
        errorBox.textContent = 'Informe e-mail e senha.';
        errorBox.style.display = 'block';
        return;
      }
      btnEntrar.disabled = true; btnEntrar.textContent = 'Verificando...';
      const result = await Auth.logIn({ email: fEmail.input.value, password: fPass.input.value });
      btnEntrar.disabled = false; btnEntrar.textContent = 'Entrar';
      if (result.ok) {
        overlay.remove();
        resolve(true);
      } else {
        errorBox.textContent = result.error;
        errorBox.style.display = 'block';
      }
    }
    btnEntrar.addEventListener('click', tryLogin);
    fPass.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryLogin(); });
    fEmail.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') fPass.input.focus(); });

    forgotLink.addEventListener('click', () => { overlay.remove(); renderForgot(resolve); });
    signupLink.addEventListener('click', () => { overlay.remove(); renderSignup(resolve); });
  }

  // ---------------- Cadastro ----------------
  function renderSignup(resolve) {
    const form = Utils.el('div', { class: 'form-grid cols-1' });
    const fNome = field('Nome', 'text', 'Seu nome');
    const fEmail = field('E-mail', 'email');
    const fPass = field('Senha', 'password', 'Mínimo 6 caracteres');
    const fPass2 = field('Confirmar senha', 'password');
    [fNome, fEmail, fPass, fPass2].forEach(f => form.appendChild(f.wrap));

    form.appendChild(Utils.el('div', { class: 'auth-warning' },
      'Depois de criar a conta e confirmar seu e-mail, o acesso fica pendente até o administrador aprovar.'));

    const errorBox = Utils.el('div', { class: 'auth-error', style: 'display:none' });
    form.appendChild(errorBox);

    const btnCriar = Utils.el('button', { class: 'btn btn-primary btn-block' }, 'Criar conta');
    form.appendChild(btnCriar);

    const backLink = Utils.el('div', { class: 'auth-forgot' }, 'Já tenho conta — entrar');
    form.appendChild(backLink);

    const overlay = screenShell('Criar conta', 'Solicite acesso à plataforma.', form);
    fNome.input.focus();

    function showErr(msg) { errorBox.textContent = msg; errorBox.style.display = 'block'; }

    btnCriar.addEventListener('click', async () => {
      errorBox.style.display = 'none';
      const nome = fNome.input.value.trim();
      const email = fEmail.input.value.trim();
      const pass = fPass.input.value;
      const pass2 = fPass2.input.value;
      if (!nome) { showErr('Informe seu nome.'); return; }
      if (!email) { showErr('Informe seu e-mail.'); return; }
      if (pass.length < 6) { showErr('A senha deve ter pelo menos 6 caracteres.'); return; }
      if (pass !== pass2) { showErr('As senhas não coincidem.'); return; }
      btnCriar.disabled = true; btnCriar.textContent = 'Criando...';
      const result = await Auth.signUp({ nome, email, password: pass });
      btnCriar.disabled = false; btnCriar.textContent = 'Criar conta';
      if (!result.ok) { showErr(result.error); return; }
      overlay.remove();
      if (result.needsEmailConfirm) {
        renderCheckEmail(resolve, email);
      } else {
        resolve(true); // signup já entrou com sessão ativa; o loop do gate() vai cair na tela de pendente
      }
    });

    backLink.addEventListener('click', () => { overlay.remove(); renderLogin(resolve); });
  }

  function renderCheckEmail(resolve, email) {
    const form = Utils.el('div', { class: 'form-grid cols-1' });
    form.appendChild(Utils.el('div', { class: 'auth-warning' },
      `Enviamos um link de confirmação para ${Utils.escapeHtml(email)}. Clique nele para confirmar seu e-mail e depois volte para entrar.`));
    const btnVoltar = Utils.el('button', { class: 'btn btn-primary btn-block' }, 'Voltar para o login');
    form.appendChild(btnVoltar);
    const overlay = screenShell('Confirme seu e-mail', '', form);
    btnVoltar.addEventListener('click', () => { overlay.remove(); renderLogin(resolve); });
  }

  // ---------------- Aguardando aprovação ----------------
  function renderPending(resolve) {
    const form = Utils.el('div', { class: 'form-grid cols-1' });
    form.appendChild(Utils.el('div', { class: 'auth-warning' },
      'Sua conta foi criada, mas ainda está aguardando aprovação do administrador. Assim que for liberada, você poderá entrar normalmente.'));
    const btnRow = Utils.el('div', { class: 'flex-gap', style: 'margin-top:6px' });
    const btnVerificar = Utils.el('button', { class: 'btn btn-primary' }, 'Verificar novamente');
    const btnSair = Utils.el('button', { class: 'btn btn-ghost' }, 'Sair');
    btnRow.appendChild(btnVerificar); btnRow.appendChild(btnSair);
    form.appendChild(btnRow);

    const overlay = screenShell('Aguardando aprovação', `Conectado como ${Auth.getEmail() || ''}`, form);
    btnVerificar.addEventListener('click', () => { overlay.remove(); resolve('retry'); });
    btnSair.addEventListener('click', () => { overlay.remove(); resolve('logout'); });
  }

  // ---------------- Esqueci minha senha ----------------
  function renderForgot(resolve) {
    const form = Utils.el('div', { class: 'form-grid cols-1' });
    form.appendChild(Utils.el('div', { class: 'auth-subtitle', style: 'margin-bottom:4px' },
      'Informe o e-mail cadastrado — vamos enviar um link para você criar uma nova senha.'));
    const fEmail = field('E-mail', 'email');
    form.appendChild(fEmail.wrap);

    const errorBox = Utils.el('div', { class: 'auth-error', style: 'display:none' });
    form.appendChild(errorBox);
    const okBox = Utils.el('div', { class: 'auth-warning', style: 'display:none' });
    form.appendChild(okBox);

    const btnRow = Utils.el('div', { class: 'flex-gap', style: 'margin-top:6px' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Voltar');
    const btnEnviar = Utils.el('button', { class: 'btn btn-primary' }, 'Enviar link');
    btnRow.appendChild(btnCancel); btnRow.appendChild(btnEnviar);
    form.appendChild(btnRow);

    const overlay = screenShell('Esqueci minha senha', '', form);
    btnCancel.addEventListener('click', () => { overlay.remove(); renderLogin(resolve); });
    btnEnviar.addEventListener('click', async () => {
      errorBox.style.display = 'none'; okBox.style.display = 'none';
      if (!fEmail.input.value.trim()) { errorBox.textContent = 'Informe o e-mail.'; errorBox.style.display = 'block'; return; }
      btnEnviar.disabled = true; btnEnviar.textContent = 'Enviando...';
      try {
        await Auth.sendPasswordReset(fEmail.input.value);
        okBox.textContent = 'Se esse e-mail estiver cadastrado, você vai receber um link para redefinir a senha.';
        okBox.style.display = 'block';
      } catch (e) {
        errorBox.textContent = 'Não foi possível enviar o e-mail agora. Tente novamente.';
        errorBox.style.display = 'block';
      } finally {
        btnEnviar.disabled = false; btnEnviar.textContent = 'Enviar link';
      }
    });
  }

  function renderSetNewPassword(resolve) {
    const form = Utils.el('div', { class: 'form-grid cols-1' });
    form.appendChild(Utils.el('div', { class: 'auth-subtitle', style: 'margin-bottom:4px' }, 'Defina sua nova senha para continuar.'));
    const fPass = field('Nova senha', 'password', 'Mínimo 6 caracteres');
    const fPass2 = field('Confirmar nova senha', 'password');
    form.appendChild(fPass.wrap); form.appendChild(fPass2.wrap);

    const errorBox = Utils.el('div', { class: 'auth-error', style: 'display:none' });
    form.appendChild(errorBox);

    const btnSalvar = Utils.el('button', { class: 'btn btn-primary btn-block' }, 'Salvar nova senha');
    form.appendChild(btnSalvar);

    const overlay = screenShell('Nova senha', '', form);
    btnSalvar.addEventListener('click', async () => {
      errorBox.style.display = 'none';
      if (fPass.input.value.length < 6) { errorBox.textContent = 'A senha deve ter pelo menos 6 caracteres.'; errorBox.style.display = 'block'; return; }
      if (fPass.input.value !== fPass2.input.value) { errorBox.textContent = 'As senhas não coincidem.'; errorBox.style.display = 'block'; return; }
      btnSalvar.disabled = true; btnSalvar.textContent = 'Salvando...';
      try {
        await Auth.updatePassword(fPass.input.value);
        overlay.remove();
        resolve(true);
      } catch (e) {
        errorBox.textContent = 'Não foi possível salvar a nova senha.';
        errorBox.style.display = 'block';
        btnSalvar.disabled = false; btnSalvar.textContent = 'Salvar nova senha';
      }
    });
  }

  // ---------------- Trocar senha (usado em Configurações) ----------------
  function openChangePasswordModal() {
    const body = Utils.el('div');
    const grid = Utils.el('div', { class: 'form-grid cols-1' });
    const fNew = field('Nova senha', 'password');
    const fNew2 = field('Confirmar nova senha', 'password');
    grid.appendChild(fNew.wrap); grid.appendChild(fNew2.wrap);
    body.appendChild(grid);

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Trocar senha');
    btnSave.addEventListener('click', async () => {
      if (fNew.input.value.length < 6) { Utils.toast('A nova senha deve ter pelo menos 6 caracteres.', 'error'); return; }
      if (fNew.input.value !== fNew2.input.value) { Utils.toast('As senhas não coincidem.', 'error'); return; }
      btnSave.disabled = true; btnSave.textContent = 'Alterando...';
      try {
        await Auth.updatePassword(fNew.input.value);
        Utils.toast('Senha alterada com sucesso.', 'success');
        App.Modal.close();
      } catch (e) {
        Utils.toast('Não foi possível trocar a senha.', 'error');
      } finally {
        btnSave.disabled = false; btnSave.textContent = 'Trocar senha';
      }
    });
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: 'Trocar senha', body, footer, size: 'modal-sm' });
  }

  return { gate, openChangePasswordModal };
})();
