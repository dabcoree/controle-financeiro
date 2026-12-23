/* Módulo de Investimentos */
const Investimentos = (() => {
  const TIPOS = [
    { v: 'reserva', l: 'Reserva' }, { v: 'renda_fixa', l: 'Renda fixa' }, { v: 'fundos', l: 'Fundos' },
    { v: 'acoes', l: 'Ações' }, { v: 'outros', l: 'Outros' },
  ];

  function render() {
    const container = document.getElementById('view-investimentos');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Investimentos'),
      Utils.el('div', { class: 'page-desc' }, 'Acompanhamento simples da sua carteira de investimentos')
    ]));
    const btnNovo = Utils.el('button', { class: 'btn btn-primary' }, []);
    btnNovo.innerHTML = Icons.plus + ' <span>Novo investimento</span>';
    btnNovo.addEventListener('click', () => openForm());
    header.appendChild(btnNovo);
    container.appendChild(header);

    const invs = Repo.investimentos();
    const totalInvestido = invs.reduce((s, i) => s + Number(i.valorInvestido), 0);
    const totalAtual = invs.reduce((s, i) => s + Number(i.valorAtual), 0);
    const resultado = totalAtual - totalInvestido;
    const rentabilidadeMedia = totalInvestido > 0 ? (resultado / totalInvestido) * 100 : 0;

    const kpi = Utils.el('div', { class: 'kpi-grid' });
    kpi.appendChild(kpiMini('Total investido', totalInvestido, 'primary', 'investimentos'));
    kpi.appendChild(kpiMini('Valor atual', totalAtual, 'info', 'wallet'));
    kpi.appendChild(kpiMini('Resultado', resultado, resultado >= 0 ? 'success' : 'danger', resultado >= 0 ? 'receita' : 'despesa'));
    kpi.appendChild(kpiMini(null, rentabilidadeMedia, rentabilidadeMedia >= 0 ? 'success' : 'danger', 'planejamento', 'Rentabilidade média', true));
    container.appendChild(kpi);

    if (!invs.length) {
      const empty = Utils.el('div', { class: 'card' });
      const es = Utils.el('div', { class: 'empty-state' });
      es.innerHTML = Icons.investimentos;
      es.appendChild(Utils.el('h4', {}, 'Nenhum investimento cadastrado'));
      es.appendChild(Utils.el('p', {}, 'Registre seus investimentos para acompanhar valor investido, valor atual e rentabilidade.'));
      empty.appendChild(es);
      container.appendChild(empty);
      return;
    }

    const card = Utils.el('div', { class: 'card' });
    const wrap = Utils.el('div', { class: 'table-wrap' });
    const table = Utils.el('table', { class: 'data-table' });
    table.appendChild(Utils.el('thead', {}, Utils.el('tr', {}, [
      Utils.el('th', {}, 'Nome'), Utils.el('th', {}, 'Tipo'), Utils.el('th', {}, 'Instituição'), Utils.el('th', {}, 'Data'),
      Utils.el('th', { style: 'text-align:right' }, 'Investido'), Utils.el('th', { style: 'text-align:right' }, 'Atual'),
      Utils.el('th', { style: 'text-align:right' }, 'Resultado'), Utils.el('th', {}, '')
    ])));
    const tbody = Utils.el('tbody');
    invs.forEach(i => tbody.appendChild(invRow(i)));
    table.appendChild(tbody);
    wrap.appendChild(table);
    card.appendChild(wrap);
    container.appendChild(card);
  }

  function tipoLabel(v) { return (TIPOS.find(t => t.v === v) || {}).l || v; }

  function invRow(i) {
    const resultado = Number(i.valorAtual) - Number(i.valorInvestido);
    const pct = Number(i.valorInvestido) > 0 ? (resultado / Number(i.valorInvestido)) * 100 : 0;
    const tr = Utils.el('tr');
    tr.appendChild(Utils.el('td', { style: 'font-weight:700' }, i.nome));
    tr.appendChild(Utils.el('td', {}, Utils.el('span', { class: 'badge badge-outline' }, tipoLabel(i.tipo))));
    tr.appendChild(Utils.el('td', {}, i.instituicao || '-'));
    tr.appendChild(Utils.el('td', {}, Utils.formatDateBR(i.data)));
    tr.appendChild(Utils.el('td', { style: 'text-align:right' }, Utils.formatMoney(i.valorInvestido)));
    tr.appendChild(Utils.el('td', { style: 'text-align:right;font-weight:700' }, Utils.formatMoney(i.valorAtual)));
    tr.appendChild(Utils.el('td', { style: 'text-align:right' }, Utils.el('span', { class: `amount ${resultado >= 0 ? 'receita' : 'despesa'}` }, `${resultado >= 0 ? '+' : ''}${Utils.formatMoney(resultado)} (${pct.toFixed(1)}%)`)));
    const actionsCell = Utils.el('td');
    const actions = Utils.el('div', { class: 'row-actions' });
    const btnEdit = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Editar' }, []); btnEdit.innerHTML = Icons.edit;
    btnEdit.addEventListener('click', () => openForm(i));
    const btnDel = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Excluir' }, []); btnDel.innerHTML = Icons.trash;
    btnDel.addEventListener('click', () => excluir(i));
    actions.appendChild(btnEdit); actions.appendChild(btnDel);
    actionsCell.appendChild(actions);
    tr.appendChild(actionsCell);
    return tr;
  }

  function kpiMini(label, value, colorVar, icon, altLabel, isPct) {
    const card = Utils.el('div', { class: 'kpi-card' });
    const top = Utils.el('div', { class: 'kpi-top' }, [Utils.el('div', { class: 'kpi-icon', style: `background:var(--${colorVar}-soft);color:var(--${colorVar})` })]);
    top.querySelector('.kpi-icon').innerHTML = Icons[icon] || Icons.wallet;
    card.appendChild(top);
    card.appendChild(Utils.el('div', { class: 'kpi-label' }, altLabel || label));
    card.appendChild(Utils.el('div', { class: 'kpi-value' }, isPct ? `${value.toFixed(1)}%` : Utils.formatMoney(value)));
    return card;
  }

  function ff(spanClass, label) {
    const wrap = Utils.el('div', { class: `form-field ${spanClass}` });
    wrap.appendChild(Utils.el('label', {}, label));
    return wrap;
  }

  function openForm(inv = null) {
    const isEdit = !!inv;
    const novoId = Utils.uid('inv');
    const i = inv ? { ...inv } : { nome: '', tipo: 'renda_fixa', instituicao: '', valorInvestido: '', valorAtual: '', data: Utils.todayISO() };

    const body = Utils.el('div');
    const grid = Utils.el('div', { class: 'form-grid' });

    const fNome = ff('span-2', 'Nome do investimento');
    const inNome = Utils.el('input', { type: 'text', value: i.nome, placeholder: 'Ex: Tesouro Selic 2029' });
    fNome.appendChild(inNome); fNome.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe o nome.'));
    grid.appendChild(fNome);

    const fTipo = ff('', 'Tipo');
    const selTipo = Utils.el('select');
    TIPOS.forEach(t => selTipo.appendChild(Utils.el('option', { value: t.v }, t.l)));
    selTipo.value = i.tipo;
    fTipo.appendChild(selTipo);
    grid.appendChild(fTipo);

    const fInst = ff('', 'Instituição');
    const inInst = Utils.el('input', { type: 'text', value: i.instituicao, placeholder: 'Ex: XP, Nubank...' });
    fInst.appendChild(inInst);
    grid.appendChild(fInst);

    const fData = ff('', 'Data da aplicação');
    const inData = Utils.el('input', { type: 'date', value: i.data });
    fData.appendChild(inData);
    grid.appendChild(fData);

    const fInvestido = ff('', 'Valor investido');
    const inInvestido = Utils.el('input', { type: 'text', inputmode: 'decimal', value: i.valorInvestido !== '' ? String(i.valorInvestido).replace('.', ',') : '', placeholder: '0,00' });
    fInvestido.appendChild(inInvestido); fInvestido.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe um valor válido.'));
    grid.appendChild(fInvestido);

    const fAtual = ff('', 'Valor atual');
    const inAtual = Utils.el('input', { type: 'text', inputmode: 'decimal', value: i.valorAtual !== '' ? String(i.valorAtual).replace('.', ',') : '', placeholder: '0,00' });
    fAtual.appendChild(inAtual); fAtual.appendChild(Utils.el('div', { class: 'hint' }, 'Deixe igual ao valor investido se ainda não sabe a rentabilidade'));
    grid.appendChild(fAtual);

    body.appendChild(grid);

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Salvar investimento');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      let valid = true;
      [fNome, fInvestido].forEach(f => f.classList.remove('has-error'));
      if (!inNome.value.trim()) { fNome.classList.add('has-error'); valid = false; }
      const investido = Utils.parseMoneyInput(inInvestido.value);
      if (!investido || investido <= 0) { fInvestido.classList.add('has-error'); valid = false; }
      if (!valid) { Utils.toast('Verifique os campos destacados.', 'error'); return false; }

      const atual = Utils.parseMoneyInput(inAtual.value) || investido;
      const rentabilidade = investido > 0 ? ((atual - investido) / investido) * 100 : 0;
      const registro = {
        id: isEdit ? inv.id : novoId, nome: inNome.value.trim(), tipo: selTipo.value, instituicao: inInst.value.trim(),
        valorInvestido: investido, valorAtual: atual, data: inData.value || Utils.todayISO(), rentabilidade
      };
      await Repo.add('investimentos', registro);
      Utils.toast(isEdit ? 'Investimento atualizado com sucesso.' : 'Investimento cadastrado com sucesso.', 'success');
      App.Modal.close();
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: isEdit ? 'Editar investimento' : 'Novo investimento', body, footer });
  }

  async function excluir(i) {
    const ok = await Utils.confirmDialog(`Deseja realmente excluir o investimento "${i.nome}"?`, 'Excluir investimento');
    if (!ok) return;
    if (!await Utils.executar(() => Repo.del('investimentos', i.id))) return;
    Utils.toast('Investimento excluído com sucesso.', 'success');
    App.refreshCurrentView();
  }

  return { render, openForm };
})();
