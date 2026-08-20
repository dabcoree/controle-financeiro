/* Painel de administração: aprovar/gerenciar acessos de usuários. Só visível para o admin. */
const Admin = (() => {

  async function render() {
    const container = document.getElementById('view-usuarios');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Usuários'),
      Utils.el('div', { class: 'page-desc' }, 'Aprove ou gerencie o acesso de quem se cadastrar na plataforma')
    ]));
    container.appendChild(header);

    let pendentes = [], aprovados = [];
    try {
      [pendentes, aprovados] = await Promise.all([Auth.listPendingUsers(), Auth.listApprovedUsers()]);
    } catch (e) {
      container.appendChild(Utils.el('div', { class: 'card' }, 'Não foi possível carregar os usuários.'));
      return;
    }

    // Pendentes
    const cardPend = Utils.el('div', { class: 'card', style: 'margin-bottom:16px' });
    cardPend.appendChild(Utils.el('div', { class: 'card-header' }, [Utils.el('div', { class: 'card-title' }, [
      `Aguardando aprovação`, Utils.el('span', { class: 'card-title-sub' }, `${pendentes.length} solicitação(ões)`)
    ])]));
    if (!pendentes.length) {
      cardPend.appendChild(Utils.el('div', { class: 'text-sm text-faint' }, 'Nenhuma solicitação pendente no momento.'));
    } else {
      const list = Utils.el('div', { class: 'stack-16' });
      pendentes.forEach(p => list.appendChild(userRow(p, true)));
      cardPend.appendChild(list);
    }
    container.appendChild(cardPend);

    // Aprovados
    const cardAprov = Utils.el('div', { class: 'card' });
    cardAprov.appendChild(Utils.el('div', { class: 'card-header' }, [Utils.el('div', { class: 'card-title' }, [
      `Com acesso liberado`, Utils.el('span', { class: 'card-title-sub' }, `${aprovados.length} usuário(s)`)
    ])]));
    const list2 = Utils.el('div', { class: 'stack-16' });
    aprovados.forEach(p => list2.appendChild(userRow(p, false)));
    cardAprov.appendChild(list2);
    container.appendChild(cardAprov);
  }

  function userRow(p, pendente) {
    const row = Utils.el('div', { style: 'padding:12px 14px;border-radius:12px;background:var(--bg-subtle);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap' });
    const info = Utils.el('div', {}, [
      Utils.el('div', { style: 'font-weight:700;font-size:13.5px' }, [
        p.nome || p.email,
        p.role === 'admin' ? Utils.el('span', { class: 'badge badge-info', style: 'margin-left:8px' }, 'Admin') : null
      ]),
      Utils.el('div', { class: 'text-faint text-sm' }, p.email)
    ]);
    row.appendChild(info);

    const actions = Utils.el('div', { class: 'flex-gap' });
    if (pendente) {
      const btnAprovar = Utils.el('button', { class: 'btn btn-primary btn-sm' }, 'Aprovar');
      btnAprovar.addEventListener('click', async () => {
        btnAprovar.disabled = true; btnAprovar.textContent = 'Aprovando...';
        try {
          await Auth.approveUser(p.id);
          Utils.toast(`Acesso liberado para ${p.nome || p.email}.`, 'success');
          render();
        } catch (e) {
          Utils.toast('Não foi possível aprovar este usuário.', 'error');
          btnAprovar.disabled = false; btnAprovar.textContent = 'Aprovar';
        }
      });
      actions.appendChild(btnAprovar);
    } else if (p.role !== 'admin') {
      const btnRevogar = Utils.el('button', { class: 'btn btn-outline-danger btn-sm' }, 'Revogar acesso');
      btnRevogar.addEventListener('click', async () => {
        const ok = await Utils.confirmDialog(`Revogar o acesso de ${p.nome || p.email}? A pessoa não conseguirá mais entrar até ser aprovada de novo.`, 'Revogar acesso');
        if (!ok) return;
        try {
          await Auth.revokeUser(p.id);
          Utils.toast('Acesso revogado.', 'success');
          render();
        } catch (e) {
          Utils.toast('Não foi possível revogar o acesso.', 'error');
        }
      });
      actions.appendChild(btnRevogar);
    }
    row.appendChild(actions);
    return row;
  }

  return { render };
})();
