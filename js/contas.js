/* Módulo de Contas bancárias */
const Contas = (() => {
  const TIPOS = [
    { v: 'corrente', l: 'Conta corrente' }, { v: 'poupanca', l: 'Poupança' }, { v: 'carteira', l: 'Carteira' },
    { v: 'dinheiro', l: 'Dinheiro' }, { v: 'digital', l: 'Conta digital' }, { v: 'investimento', l: 'Investimentos' },
  ];

  function render() {
    const container = document.getElementById('view-contas');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Contas'),
      Utils.el('div', { class: 'page-desc' }, 'Saldos atualizados automaticamente conforme seus lançamentos')
    ]));
    const actions = Utils.el('div', { class: 'page-actions' });
    const btnTransf = Utils.el('button', { class: 'btn btn-secondary' }, []);
    btnTransf.innerHTML = Icons.swap + ' <span>Transferência entre contas</span>';
    btnTransf.addEventListener('click', () => Lancamentos.openForm(null, { tipo: 'transferencia' }));
    const btnNovo = Utils.el('button', { class: 'btn btn-primary' }, []);
    btnNovo.innerHTML = Icons.plus + ' <span>Nova conta</span>';
    btnNovo.addEventListener('click', () => openForm());
    actions.appendChild(btnTransf); actions.appendChild(btnNovo);
    header.appendChild(actions);
    container.appendChild(header);

    const contas = Repo.contasAll();
    const totalAtivo = Repo.contas().reduce((s, c) => s + Repo.saldoConta(c.id), 0);
    const kpi = Utils.el('div', { class: 'kpi-grid', style: 'grid-template-columns:repeat(3,1fr)' });
    kpi.appendChild(kpiMini('Saldo total (contas ativas)', totalAtivo, 'primary', 'wallet'));
    kpi.appendChild(kpiMini('Contas ativas', contas.filter(c => c.status !== 'inativo').length, 'success', 'conta', true));
    kpi.appendChild(kpiMini('Contas cadastradas', contas.length, 'info', 'conta', true));
    container.appendChild(kpi);

    if (!contas.length) {
      const empty = Utils.el('div', { class: 'card' });
      const es = Utils.el('div', { class: 'empty-state' });
      es.innerHTML = Icons.conta;
      es.appendChild(Utils.el('h4', {}, 'Nenhuma conta cadastrada'));
      es.appendChild(Utils.el('p', {}, 'Cadastre suas contas bancárias, carteiras e contas digitais para começar a controlar seu saldo.'));
      empty.appendChild(es);
      container.appendChild(empty);
      return;
    }

    const grid = Utils.el('div', { class: 'grid-3' });
    contas.forEach(c => grid.appendChild(contaCard(c)));
    container.appendChild(grid);
  }

  function kpiMini(label, value, colorVar, icon, isCount) {
    const card = Utils.el('div', { class: 'kpi-card' });
    const top = Utils.el('div', { class: 'kpi-top' }, [Utils.el('div', { class: 'kpi-icon', style: `background:var(--${colorVar}-soft);color:var(--${colorVar})` })]);
    top.querySelector('.kpi-icon').innerHTML = Icons[icon] || Icons.wallet;
    card.appendChild(top);
    card.appendChild(Utils.el('div', { class: 'kpi-label' }, label));
    card.appendChild(Utils.el('div', { class: 'kpi-value' }, isCount ? String(value) : Utils.formatMoney(value)));
    return card;
  }

  function tipoLabel(v) { return (TIPOS.find(t => t.v === v) || {}).l || v; }

  function contaCard(c) {
    const saldo = Repo.saldoConta(c.id);
    const wrap = Utils.el('div', { class: 'card' });
    const top = Utils.el('div', { class: 'flex-between', style: 'margin-bottom:10px' });
    top.appendChild(Utils.el('div', { class: 'flex-gap' }, [
      Utils.el('div', { style: `width:38px;height:38px;border-radius:10px;background:${c.cor || '#4f5bff'}22;display:flex;align-items:center;justify-content:center;color:${c.cor || '#4f5bff'}` }, [(() => { const s = document.createElement('span'); s.innerHTML = Icons.conta; return s; })()]),
      Utils.el('div', {}, [
        Utils.el('div', { style: 'font-weight:700;font-size:14px' }, c.nome),
        Utils.el('div', { class: 'text-faint text-sm' }, `${tipoLabel(c.tipo)} · ${c.instituicao || '-'}`)
      ])
    ]));
    top.appendChild(c.status === 'inativo' ? Utils.el('span', { class: 'badge badge-neutral' }, 'Inativa') : Utils.el('span', { class: 'badge badge-success' }, 'Ativa'));
    wrap.appendChild(top);

    wrap.appendChild(Utils.el('div', { class: 'text-sm text-muted' }, 'Saldo atual'));
    wrap.appendChild(Utils.el('div', { style: `font-size:22px;font-weight:800;color:${saldo < 0 ? 'var(--danger)' : 'var(--text)'}` }, Utils.formatMoney(saldo)));
    wrap.appendChild(Utils.el('div', { class: 'text-faint text-sm', style: 'margin-top:4px' }, `Saldo inicial: ${Utils.formatMoney(c.saldoInicial)}`));

    const actions = Utils.el('div', { class: 'flex-gap', style: 'margin-top:14px' });
    const btnEdit = Utils.el('button', { class: 'btn btn-secondary btn-sm' }, 'Editar'); btnEdit.addEventListener('click', () => openForm(c));
    const btnDel = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Excluir' }, []); btnDel.innerHTML = Icons.trash; btnDel.addEventListener('click', () => excluir(c));
    actions.appendChild(btnEdit); actions.appendChild(btnDel);
    wrap.appendChild(actions);
    return wrap;
  }

  function openForm(conta = null) {
    const isEdit = !!conta;
    const novoId = Utils.uid('conta');
    const c = conta ? { ...conta } : { nome: '', instituicao: '', tipo: 'corrente', saldoInicial: '', status: 'ativo', cor: '#4f5bff' };

    const body = Utils.el('div');
    const grid = Utils.el('div', { class: 'form-grid' });

    const fNome = ff('span-2', 'Nome da conta');
    const inNome = Utils.el('input', { type: 'text', value: c.nome, placeholder: 'Ex: Conta Corrente Itaú' });
    fNome.appendChild(inNome); fNome.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe o nome da conta.'));
    grid.appendChild(fNome);

    const fInst = ff('', 'Instituição');
    const inInst = Utils.el('input', { type: 'text', value: c.instituicao, placeholder: 'Ex: Itaú, Nubank...' });
    fInst.appendChild(inInst);
    grid.appendChild(fInst);

    const fTipo = ff('', 'Tipo de conta');
    const selTipo = Utils.el('select');
    TIPOS.forEach(t => selTipo.appendChild(Utils.el('option', { value: t.v }, t.l)));
    selTipo.value = c.tipo;
    fTipo.appendChild(selTipo);
    grid.appendChild(fTipo);

    const fSaldo = ff('', isEdit ? 'Saldo inicial' : 'Saldo inicial');
    const inSaldo = Utils.el('input', { type: 'text', inputmode: 'decimal', value: c.saldoInicial !== '' ? String(c.saldoInicial).replace('.', ',') : '', placeholder: '0,00' });
    fSaldo.appendChild(inSaldo);
    fSaldo.appendChild(Utils.el('div', { class: 'hint' }, 'Saldo da conta antes de qualquer lançamento registrado no sistema'));
    grid.appendChild(fSaldo);

    const fStatus = ff('', 'Status');
    const segStatus = Utils.el('div', { class: 'segmented' });
    ['ativo', 'inativo'].forEach(s => {
      const b = Utils.el('button', { type: 'button', class: s === c.status ? 'active' : '' }, s === 'ativo' ? 'Ativo' : 'Inativo');
      b.addEventListener('click', () => { c.status = s; segStatus.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      segStatus.appendChild(b);
    });
    fStatus.appendChild(segStatus);
    grid.appendChild(fStatus);

    body.appendChild(grid);

    function ff(spanClass, label) {
      const wrap = Utils.el('div', { class: `form-field ${spanClass}` });
      wrap.appendChild(Utils.el('label', {}, label));
      return wrap;
    }

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Salvar conta');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      fNome.classList.remove('has-error');
      if (!inNome.value.trim()) { fNome.classList.add('has-error'); Utils.toast('Informe o nome da conta.', 'error'); return false; }
      const registro = {
        id: isEdit ? conta.id : novoId,
        nome: inNome.value.trim(), instituicao: inInst.value.trim(), tipo: selTipo.value,
        saldoInicial: Utils.parseMoneyInput(inSaldo.value || '0'), status: c.status, cor: c.cor || '#4f5bff'
      };
      await Repo.add('contas', registro);
      Utils.toast(isEdit ? 'Conta atualizada com sucesso.' : 'Conta cadastrada com sucesso.', 'success');
      App.Modal.close();
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: isEdit ? 'Editar conta' : 'Nova conta', body, footer });
  }

  async function excluir(c) {
    const emUso = Repo.lancamentos().some(l => l.contaId === c.id || l.contaDestinoId === c.id);
    const msg = emUso
      ? `A conta "${c.nome}" possui lançamentos vinculados. Excluí-la não apaga os lançamentos, mas eles ficarão sem conta associada. Deseja continuar?`
      : `Deseja realmente excluir a conta "${c.nome}"?`;
    const ok = await Utils.confirmDialog(msg, 'Excluir conta');
    if (!ok) return;
    if (!await Utils.executar(() => Repo.del('contas', c.id))) return;
    Utils.toast('Conta excluída com sucesso.', 'success');
    App.refreshCurrentView();
  }

  return { render, openForm };
})();
