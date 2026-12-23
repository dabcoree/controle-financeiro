/* Módulo de Backup e Configurações gerais */
const Backup = (() => {

  function renderConfiguracoes() {
    const container = document.getElementById('view-configuracoes');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Configurações'),
      Utils.el('div', { class: 'page-desc' }, 'Aparência, backup e dados de demonstração')
    ]));
    container.appendChild(header);

    const card = Utils.el('div', { class: 'card' });

    // Conta e segurança
    const secConta = Utils.el('div', { class: 'settings-section' });
    secConta.appendChild(Utils.el('h4', { style: 'font-size:13.5px;margin-bottom:12px' }, 'Conta e segurança'));

    const rowUser = Utils.el('div', { class: 'settings-row' });
    rowUser.appendChild(Utils.el('div', {}, [
      Utils.el('div', { class: 'settings-label' }, 'Usuário'),
      Utils.el('div', { class: 'settings-desc' }, Auth.getUsername() || '-'),
      Utils.el('div', { class: 'settings-desc' }, Auth.getEmail() || '')
    ]));
    secConta.appendChild(rowUser);

    const rowPass = Utils.el('div', { class: 'settings-row' });
    rowPass.appendChild(Utils.el('div', {}, [
      Utils.el('div', { class: 'settings-label' }, 'Senha'),
      Utils.el('div', { class: 'settings-desc' }, 'Seus dados ficam protegidos no banco, visíveis só para a sua conta.')
    ]));
    const btnTrocarSenha = Utils.el('button', { class: 'btn btn-secondary' }, 'Trocar senha');
    btnTrocarSenha.addEventListener('click', () => AuthUI.openChangePasswordModal());
    rowPass.appendChild(btnTrocarSenha);
    secConta.appendChild(rowPass);

    const rowSair = Utils.el('div', { class: 'settings-row' });
    rowSair.appendChild(Utils.el('div', {}, [
      Utils.el('div', { class: 'settings-label' }, 'Sair'),
      Utils.el('div', { class: 'settings-desc' }, 'Bloqueia a plataforma até você fazer login novamente')
    ]));
    const btnSair = Utils.el('button', { class: 'btn btn-outline-danger' }, 'Sair');
    btnSair.addEventListener('click', async () => {
      const ok = await Utils.confirmDialog('Deseja sair? Você precisará fazer login novamente para acessar seus dados.', 'Sair');
      if (!ok) return;
      await Auth.logOut();
      location.reload();
    });
    rowSair.appendChild(btnSair);
    secConta.appendChild(rowSair);
    card.appendChild(secConta);

    // Aparência
    const secTema = Utils.el('div', { class: 'settings-section' });
    secTema.appendChild(Utils.el('h4', { style: 'font-size:13.5px;margin-bottom:12px' }, 'Aparência'));
    const rowTema = Utils.el('div', { class: 'settings-row' });
    rowTema.appendChild(Utils.el('div', {}, [Utils.el('div', { class: 'settings-label' }, 'Tema'), Utils.el('div', { class: 'settings-desc' }, 'Escolha entre claro, escuro ou automático (conforme o sistema)')]));
    const segTema = Utils.el('div', { class: 'segmented', style: 'width:280px' });
    const temaAtual = localStorage.getItem('cf_theme') || 'auto';
    [['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Automático']].forEach(([v, l]) => {
      const b = Utils.el('button', { type: 'button', class: v === temaAtual ? 'active' : '' }, l);
      b.addEventListener('click', () => {
        localStorage.setItem('cf_theme', v);
        if (v === 'auto') document.documentElement.removeAttribute('data-theme');
        else document.documentElement.setAttribute('data-theme', v);
        segTema.querySelectorAll('button').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        const evt = new Event('themechange');
        document.dispatchEvent(evt);
        const isDark = v === 'dark' || (v === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.getElementById('theme-toggle').innerHTML = isDark ? Icons.sun : Icons.moon;
        Utils.toast('Tema atualizado.', 'success');
      });
      segTema.appendChild(b);
    });
    rowTema.appendChild(segTema);
    secTema.appendChild(rowTema);
    card.appendChild(secTema);

    // Backup
    const secBackup = Utils.el('div', { class: 'settings-section' });
    secBackup.appendChild(Utils.el('h4', { style: 'font-size:13.5px;margin-bottom:12px' }, 'Backup dos dados'));
    secBackup.appendChild(Utils.el('div', { class: 'auth-warning', style: 'margin-bottom:8px' },
      'Atenção: o arquivo de backup exportado NÃO fica criptografado (para que possa ser lido/restaurado normalmente). Guarde-o em local seguro.'));
    const rowExport = Utils.el('div', { class: 'settings-row' });
    rowExport.appendChild(Utils.el('div', {}, [Utils.el('div', { class: 'settings-label' }, 'Exportar backup'), Utils.el('div', { class: 'settings-desc' }, 'Gera um arquivo .json com todos os seus dados para guardar em local seguro')]));
    const btnExport = Utils.el('button', { class: 'btn btn-secondary' }, []);
    btnExport.innerHTML = Icons.download + ' <span>Exportar Backup</span>';
    btnExport.addEventListener('click', () => Utils.executar(exportarBackup));
    rowExport.appendChild(btnExport);
    secBackup.appendChild(rowExport);

    const rowImport = Utils.el('div', { class: 'settings-row' });
    rowImport.appendChild(Utils.el('div', {}, [Utils.el('div', { class: 'settings-label' }, 'Restaurar backup'), Utils.el('div', { class: 'settings-desc' }, 'Importa um arquivo .json exportado anteriormente. Isso substituirá todos os dados atuais.')]));
    const btnImport = Utils.el('button', { class: 'btn btn-secondary' }, []);
    btnImport.innerHTML = Icons.upload + ' <span>Restaurar Backup</span>';
    const fileInput = Utils.el('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
    fileInput.addEventListener('change', (e) => { if (e.target.files[0]) importarBackup(e.target.files[0]); e.target.value = ''; });
    btnImport.addEventListener('click', () => fileInput.click());
    rowImport.appendChild(btnImport);
    rowImport.appendChild(fileInput);
    secBackup.appendChild(rowImport);
    card.appendChild(secBackup);

    // Dados
    const secDados = Utils.el('div', { class: 'settings-section' });
    secDados.appendChild(Utils.el('h4', { style: 'font-size:13.5px;margin-bottom:12px' }, 'Dados'));
    const rowLimpar = Utils.el('div', { class: 'settings-row' });
    rowLimpar.appendChild(Utils.el('div', {}, [Utils.el('div', { class: 'settings-label' }, 'Apagar todos os meus dados'), Utils.el('div', { class: 'settings-desc' }, 'Remove permanentemente todos os seus lançamentos, contas, cartões e categorias')]));
    const btnLimpar = Utils.el('button', { class: 'btn btn-outline-danger' }, []);
    btnLimpar.innerHTML = Icons.trash + ' <span>Apagar todos os meus dados</span>';
    btnLimpar.addEventListener('click', limparDemo);
    rowLimpar.appendChild(btnLimpar);
    secDados.appendChild(rowLimpar);
    card.appendChild(secDados);

    // Sobre / armazenamento
    const secSobre = Utils.el('div', { class: 'settings-section', style: 'border-bottom:none;padding-bottom:0;margin-bottom:0' });
    secSobre.appendChild(Utils.el('h4', { style: 'font-size:13.5px;margin-bottom:12px' }, 'Armazenamento e privacidade'));
    const totalLanc = Repo.lancamentos().length;
    const info = Utils.el('div', { class: 'text-sm text-muted', style: 'line-height:1.8' });
    info.innerHTML = `
      Modo de armazenamento: <b>Banco de dados na nuvem (Supabase)</b><br>
      Total de lançamentos cadastrados: <b>${totalLanc}</b><br>
      Seus dados ficam guardados com segurança e só a sua conta consegue acessá-los — cada usuário só enxerga os próprios lançamentos.
    `;
    secSobre.appendChild(info);
    secSobre.appendChild(Utils.el('div', { class: 'text-faint text-sm', style: 'margin-top:14px' }, 'Finance Control — Desenvolvido por David Barreto, com apoio da Claude (Anthropic).'));
    card.appendChild(secSobre);

    container.appendChild(card);
  }

  async function exportarBackup() {
    const data = await Storage.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dataStr = Utils.todayISO();
    a.href = url; a.download = `backup_financeiro_${dataStr}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    Utils.toast('Backup exportado com sucesso.', 'success');
  }

  function importarBackup(file) {
    const reader = new FileReader();
    reader.onload = async (e) => {
      let data;
      try {
        data = JSON.parse(e.target.result);
      } catch {
        Utils.toast('Arquivo de backup inválido. Verifique se o arquivo é um JSON exportado por este sistema.', 'error');
        return;
      }
      if (!data || !Storage.STORES.some(s => Array.isArray(data[s]))) {
        Utils.toast('Arquivo de backup inválido. Verifique se o arquivo é um JSON exportado por este sistema.', 'error');
        return;
      }
      const ok = await Utils.confirmDialog(`O arquivo tem ${(data.lancamentos || []).length} lançamentos e hoje você tem ${Repo.lancamentos().length}. Restaurar substitui TODOS os dados atuais pelos do arquivo. Antes, vamos baixar uma cópia do que existe hoje. Deseja continuar?`, 'Restaurar backup');
      if (!ok) return;
      const feito = await Utils.executar(async () => {
        await exportarBackup();
        await Storage.importAll(data);
        await Repo.loadAll();
      });
      if (!feito) {
        Utils.toast('A restauração não terminou. Repita com o mesmo arquivo. A cópia que acabou de ser baixada guarda o que você tinha antes.', 'warning');
        return;
      }
      Utils.toast('Backup restaurado com sucesso.', 'success');
      App.refreshCurrentView();
    };
    reader.onerror = () => Utils.toast('Não foi possível ler o arquivo selecionado.', 'error');
    reader.readAsText(file);
  }

  async function limparDemo() {
    const ok = await Utils.confirmDialog('Isso removerá PERMANENTEMENTE todos os seus dados (lançamentos, contas, cartões, categorias, metas, orçamentos e investimentos). Esta ação não pode ser desfeita. Deseja continuar?', 'Apagar todos os meus dados');
    if (!ok) return;
    if (!await Utils.executar(async () => { await Storage.wipeAll(); await Repo.loadAll(); })) return;
    Utils.toast('Todos os seus dados foram removidos.', 'success');
    App.refreshCurrentView();
  }

  return { renderConfiguracoes };
})();
