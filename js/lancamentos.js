/* Módulo de Lançamentos: listagem, filtros, formulário inteligente, parcelamentos, transferências */
const Lancamentos = (() => {
  const FORMAS = [
    { v: 'dinheiro', l: 'Dinheiro' }, { v: 'debito', l: 'Cartão de débito' }, { v: 'credito', l: 'Cartão de crédito' },
    { v: 'pix', l: 'Pix' }, { v: 'transferencia', l: 'Transferência bancária' }, { v: 'boleto', l: 'Boleto' },
  ];

  let filters = { search: '', periodo: 'todos', start: null, end: null, competencia: null, tipo: '', categoriaId: '', contaId: '', cartaoId: '', status: '', ordenar: 'salario_venc' };

  function viewId(tipoFixo) { return tipoFixo === 'receita' ? 'view-receitas' : tipoFixo === 'despesa' ? 'view-despesas' : 'view-lancamentos'; }
  // As três telas usam esta mesma lista: procura sempre dentro da tela certa.
  function holderDe(tipoFixo) { return document.querySelector(`#${viewId(tipoFixo)} .lanc-table-holder`); }

  // ---------------- Listagem ----------------
  function render({ tipoFixo } = {}) {
    const container = document.getElementById(viewId(tipoFixo));
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, tipoFixo === 'receita' ? 'Receitas' : tipoFixo === 'despesa' ? 'Despesas' : 'Lançamentos'),
      Utils.el('div', { class: 'page-desc' }, 'Gerencie todas as suas movimentações financeiras')
    ]));
    const actions = Utils.el('div', { class: 'page-actions' });
    if (!tipoFixo) {
      const btnTransf = Utils.el('button', { class: 'btn btn-secondary' }, []);
      btnTransf.innerHTML = Icons.swap + ' <span>Transferência entre contas</span>';
      btnTransf.addEventListener('click', () => openForm(null, { tipo: 'transferencia' }));
      actions.appendChild(btnTransf);
    }
    const btnNovo = Utils.el('button', { class: 'btn btn-primary' }, []);
    btnNovo.innerHTML = Icons.plus + ' <span>Novo lançamento</span>';
    btnNovo.addEventListener('click', () => openForm(null, tipoFixo ? { tipo: tipoFixo } : {}));
    actions.appendChild(btnNovo);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(buildFilterBar(container, tipoFixo));
    const tableHolder = Utils.el('div', { class: 'lanc-table-holder' });
    container.appendChild(tableHolder);
    renderTable(tableHolder, tipoFixo);
  }

  function buildFilterBar(container, tipoFixo) {
    const card = Utils.el('div', { class: 'card', style: 'margin-bottom:16px' });
    const bar = Utils.el('div', { class: 'filter-bar' });

    const search = Utils.el('input', { type: 'text', placeholder: 'Pesquisar descrição, categoria, observação...', style: 'min-width:240px', value: filters.search });
    search.addEventListener('input', Utils.debounce((e) => { filters.search = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); }, 250));
    bar.appendChild(search);

    if (!tipoFixo) {
      const selTipo = Utils.el('select', {}, [
        Utils.el('option', { value: '' }, 'Todos os tipos'),
        Utils.el('option', { value: 'receita' }, 'Receita'),
        Utils.el('option', { value: 'despesa' }, 'Despesa'),
        Utils.el('option', { value: 'transferencia' }, 'Transferência'),
      ]);
      selTipo.value = filters.tipo;
      selTipo.addEventListener('change', (e) => { filters.tipo = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); });
      bar.appendChild(selTipo);
    }

    const selCat = Utils.el('select', {}, [Utils.el('option', { value: '' }, 'Todas as categorias'),
      ...Repo.categoriasAll().map(c => Utils.el('option', { value: c.id }, c.nome))]);
    selCat.value = filters.categoriaId;
    selCat.addEventListener('change', (e) => { filters.categoriaId = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); });
    bar.appendChild(selCat);

    const selConta = Utils.el('select', {}, [Utils.el('option', { value: '' }, 'Todas as contas'),
      ...Repo.contasAll().map(c => Utils.el('option', { value: c.id }, c.nome))]);
    selConta.value = filters.contaId;
    selConta.addEventListener('change', (e) => { filters.contaId = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); });
    bar.appendChild(selConta);

    const selCartao = Utils.el('select', {}, [Utils.el('option', { value: '' }, 'Todos os cartões'),
      ...Repo.cartoesAll().map(c => Utils.el('option', { value: c.id }, c.nome))]);
    selCartao.value = filters.cartaoId;
    selCartao.addEventListener('change', (e) => { filters.cartaoId = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); });
    bar.appendChild(selCartao);

    const selStatus = Utils.el('select', {}, [
      Utils.el('option', { value: '' }, 'Todos os status'),
      Utils.el('option', { value: 'pago' }, 'Pago'),
      Utils.el('option', { value: 'pendente' }, 'Pendente'),
    ]);
    selStatus.value = filters.status;
    selStatus.addEventListener('change', (e) => { filters.status = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); });
    bar.appendChild(selStatus);

    const selOrd = Utils.el('select', {}, [
      Utils.el('option', { value: 'salario_venc' }, 'Salários primeiro, depois por vencimento'),
      Utils.el('option', { value: 'data_desc' }, 'Data (mais recente)'),
      Utils.el('option', { value: 'data_asc' }, 'Data (mais antiga)'),
      Utils.el('option', { value: 'valor_desc' }, 'Maior valor'),
      Utils.el('option', { value: 'valor_asc' }, 'Menor valor'),
    ]);
    selOrd.value = filters.ordenar;
    selOrd.addEventListener('change', (e) => { filters.ordenar = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); });
    bar.appendChild(selOrd);

    card.appendChild(bar);

    card.appendChild(buildMonthNav(container, tipoFixo));
    card.appendChild(Utils.el('div', { class: 'divider-label' }, 'ou use um atalho'));

    const pillDefs = [
      { k: 'todos', l: 'Todos' }, { k: 'hoje', l: 'Hoje' }, { k: 'semana', l: 'Esta semana' }, { k: 'mes', l: 'Este mês' },
      { k: 'mes_anterior', l: 'Mês anterior' }, { k: '3meses', l: 'Últimos 3 meses' }, { k: '6meses', l: 'Últimos 6 meses' },
      { k: 'ano', l: 'Este ano' }, { k: 'personalizado', l: 'Personalizado' },
    ];
    const pills = Utils.el('div', { class: 'filter-pills' });
    pillDefs.forEach(p => {
      const btn = Utils.el('button', { class: `filter-pill ${filters.periodo === p.k && !filters.competencia ? 'active' : ''}` }, p.l);
      btn.addEventListener('click', () => {
        filters.periodo = p.k;
        filters.competencia = null;
        if (p.k !== 'personalizado' && p.k !== 'todos') {
          const range = Utils.dateRangeFor(p.k);
          filters.start = range.start; filters.end = range.end;
        } else if (p.k === 'todos') { filters.start = null; filters.end = null; }
        refreshFilterBar(container, tipoFixo);
      });
      pills.appendChild(btn);
    });
    card.appendChild(pills);

    const customWrap = Utils.el('div', { id: 'custom-range-wrap', style: 'margin-top:10px' });
    card.appendChild(customWrap);
    renderCustomRangeInto(customWrap, container, tipoFixo);

    return card;
  }

  function monthCompetenciaLabel(comp) {
    const [y, m] = comp.split('-').map(Number);
    return `${Utils.monthName(m - 1)} de ${y}`;
  }

  function buildMonthNav(container, tipoFixo) {
    const row = Utils.el('div', { class: 'month-nav-row' });
    const isActive = !!filters.competencia;
    const activeMonth = filters.competencia || Utils.currentCompetencia();
    const nav = Utils.el('div', { class: `month-nav ${isActive ? 'active' : ''}` });

    const btnPrev = Utils.el('button', { type: 'button', 'aria-label': 'Mês anterior' }, '‹');
    const label = Utils.el('span', { class: 'month-nav-label' }, isActive ? monthCompetenciaLabel(activeMonth) : 'Navegar por mês');
    const btnNext = Utils.el('button', { type: 'button', 'aria-label': 'Próximo mês' }, '›');

    function goTo(comp) {
      filters.competencia = comp;
      filters.start = null; filters.end = null;
      refreshFilterBar(container, tipoFixo);
    }
    btnPrev.addEventListener('click', () => goTo(Utils.addMonthsToCompetencia(activeMonth, -1)));
    btnNext.addEventListener('click', () => goTo(Utils.addMonthsToCompetencia(activeMonth, 1)));

    nav.appendChild(btnPrev); nav.appendChild(label); nav.appendChild(btnNext);
    row.appendChild(nav);

    const btnToday = Utils.el('button', { type: 'button', class: 'today-link' }, 'Voltar para o mês atual');
    btnToday.style.visibility = (filters.competencia && filters.competencia !== Utils.currentCompetencia()) ? 'visible' : 'hidden';
    btnToday.addEventListener('click', () => goTo(Utils.currentCompetencia()));
    row.appendChild(btnToday);

    return row;
  }

  function renderCustomRangeInto(wrap, container, tipoFixo) {
    wrap.innerHTML = '';
    if (filters.periodo !== 'personalizado') return;
    const row = Utils.el('div', { class: 'flex-gap' });
    const start = Utils.el('input', { type: 'date', value: filters.start || '' });
    const end = Utils.el('input', { type: 'date', value: filters.end || '' });
    start.addEventListener('change', (e) => { filters.start = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); });
    end.addEventListener('change', (e) => { filters.end = e.target.value; renderTable(holderDe(tipoFixo), tipoFixo); });
    row.appendChild(Utils.el('span', { class: 'text-sm text-muted' }, 'De'));
    row.appendChild(start);
    row.appendChild(Utils.el('span', { class: 'text-sm text-muted' }, 'até'));
    row.appendChild(end);
    wrap.appendChild(row);
  }

  function refreshFilterBar(container, tipoFixo) {
    const oldCard = container.children[1];
    const newCard = buildFilterBar(container, tipoFixo);
    container.replaceChild(newCard, oldCard);
    renderTable(holderDe(tipoFixo), tipoFixo);
  }

  function isSalario(l) {
    if (l.tipo !== 'receita') return false;
    const cat = Repo.categoriaById(l.categoriaId);
    return !!(cat && cat.nome.trim().toLowerCase() === 'salário');
  }

  function statusBadge(status) {
    return status === 'pago'
      ? Utils.el('span', { class: 'badge badge-success' }, [Utils.el('span', { class: 'badge-dot' }), 'Pago'])
      : Utils.el('span', { class: 'badge badge-warning' }, [Utils.el('span', { class: 'badge-dot' }), 'Pendente']);
  }

  function tipoBadge(tipo) {
    if (tipo === 'receita') return Utils.el('span', { class: 'badge badge-success' }, 'Receita');
    if (tipo === 'despesa') return Utils.el('span', { class: 'badge badge-danger' }, 'Despesa');
    return Utils.el('span', { class: 'badge badge-info' }, 'Transferência');
  }

  function renderTable(holder, tipoFixo) {
    if (!holder) return;
    holder.innerHTML = '';
    const effectiveTipo = tipoFixo || filters.tipo;
    let lista = Repo.filtrar({
      start: filters.competencia ? undefined : filters.start,
      end: filters.competencia ? undefined : filters.end,
      competencia: filters.competencia || undefined,
      tipo: effectiveTipo || undefined,
      categoriaId: filters.categoriaId || undefined,
      contaId: filters.contaId || undefined,
      cartaoId: filters.cartaoId || undefined,
      status: filters.status || undefined,
      search: filters.search || undefined,
    });

    lista.sort((a, b) => {
      if (filters.ordenar === 'salario_venc') {
        const salA = isSalario(a) ? 0 : 1;
        const salB = isSalario(b) ? 0 : 1;
        if (salA !== salB) return salA - salB;
        if (a.data !== b.data) return a.data.localeCompare(b.data);
        return Number(b.valor) - Number(a.valor);
      }
      if (filters.ordenar === 'data_desc') return b.data.localeCompare(a.data) || b.criadoEm?.localeCompare(a.criadoEm || '');
      if (filters.ordenar === 'data_asc') return a.data.localeCompare(b.data);
      if (filters.ordenar === 'valor_desc') return Number(b.valor) - Number(a.valor);
      if (filters.ordenar === 'valor_asc') return Number(a.valor) - Number(b.valor);
      return 0;
    });

    const card = Utils.el('div', { class: 'card' });
    const summary = Utils.el('div', { class: 'text-sm text-muted', style: 'margin-bottom:12px' },
      `${lista.length} lançamento(s) encontrado(s) · Total: ${Utils.formatMoney(lista.reduce((s, l) => s + (l.tipo === 'despesa' ? -Number(l.valor) : l.tipo === 'receita' ? Number(l.valor) : 0), 0))}`);
    card.appendChild(summary);

    if (lista.length === 0) {
      card.appendChild(emptyState());
      holder.appendChild(card);
      return;
    }

    const wrap = Utils.el('div', { class: 'table-wrap' });
    const table = Utils.el('table', { class: 'data-table' });
    table.appendChild(Utils.el('thead', {}, [Utils.el('tr', {}, [
      Utils.el('th', {}, 'Data'), Utils.el('th', {}, 'Descrição'), Utils.el('th', {}, 'Categoria'),
      Utils.el('th', {}, 'Conta / Cartão'), Utils.el('th', {}, 'Status'), Utils.el('th', { style: 'text-align:right' }, 'Valor'),
      Utils.el('th', {}, '')
    ])]));
    const tbody = Utils.el('tbody');
    lista.forEach(l => tbody.appendChild(renderRow(l, holder, tipoFixo)));
    table.appendChild(tbody);
    wrap.appendChild(table);
    card.appendChild(wrap);
    holder.appendChild(card);
  }

  function renderRow(l, holder, tipoFixo) {
    const cat = Repo.categoriaById(l.categoriaId);
    const sub = Repo.subcategoriaById(l.categoriaId, l.subcategoriaId);
    const conta = Repo.contaById(l.contaId);
    const cartao = Repo.cartaoById(l.cartaoId);
    const contaDestino = Repo.contaById(l.contaDestinoId);

    const tr = Utils.el('tr');
    tr.appendChild(Utils.el('td', {}, Utils.formatDateBR(l.data)));

    const descCell = Utils.el('td');
    descCell.appendChild(Utils.el('div', { class: 'cell-desc' }, l.descricao));
    const subParts = [];
    if (l.parcelamentoId) subParts.push(`Parcela ${l.parcelaAtual}/${l.parcelaTotal}`);
    if (l.fixoVariavel === 'fixo') subParts.push('Fixo');
    if (subParts.length) descCell.appendChild(Utils.el('div', { class: 'cell-sub' }, subParts.join(' · ')));
    tr.appendChild(descCell);

    const catCell = Utils.el('td');
    if (l.tipo === 'transferencia') {
      catCell.appendChild(Utils.el('span', { class: 'text-faint' }, '—'));
    } else {
      catCell.appendChild(Utils.el('div', {}, cat ? cat.nome : '—'));
      if (sub) catCell.appendChild(Utils.el('div', { class: 'cell-sub' }, sub.nome));
    }
    tr.appendChild(catCell);

    const contaCell = Utils.el('td');
    if (l.tipo === 'transferencia') {
      contaCell.appendChild(Utils.el('div', { class: 'flex-gap text-sm' }, `${conta?.nome || '—'} → ${(contaDestino || cartao)?.nome || '—'}`));
    } else if (cartao) {
      contaCell.appendChild(Utils.el('div', { class: 'chip' }, [Utils.el('span', { class: 'chip-dot', style: `background:${cartao.cor}` }), cartao.nome]));
    } else {
      contaCell.appendChild(Utils.el('div', {}, conta ? conta.nome : '—'));
    }
    tr.appendChild(contaCell);

    const statusCell = Utils.el('td');
    statusCell.appendChild(l.tipo === 'transferencia' ? Utils.el('span', { class: 'badge badge-info' }, l.data > Utils.todayISO() ? 'Agendada' : 'Concluída') : statusBadge(l.status));
    tr.appendChild(statusCell);

    const sinal = l.tipo === 'despesa' ? '-' : l.tipo === 'receita' ? '+' : '';
    tr.appendChild(Utils.el('td', { style: 'text-align:right' }, Utils.el('span', { class: `amount ${l.tipo}` }, `${sinal} ${Utils.formatMoney(l.valor)}`)));

    const actionsCell = Utils.el('td');
    const actions = Utils.el('div', { class: 'row-actions' });
    const btnEdit = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Editar' }, []); btnEdit.innerHTML = Icons.edit;
    btnEdit.addEventListener('click', () => openForm(l));
    const btnDup = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Duplicar' }, []); btnDup.innerHTML = Icons.copy;
    btnDup.addEventListener('click', () => duplicar(l));
    const btnDel = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Excluir' }, []); btnDel.innerHTML = Icons.trash;
    btnDel.addEventListener('click', () => excluir(l, holder, tipoFixo));
    actions.appendChild(btnEdit);
    if (!Repo.ehPagamentoFatura(l)) actions.appendChild(btnDup);
    actions.appendChild(btnDel);
    actionsCell.appendChild(actions);
    tr.appendChild(actionsCell);

    return tr;
  }

  function emptyState() {
    const div = Utils.el('div', { class: 'table-empty' });
    div.innerHTML = Icons.inbox;
    div.appendChild(Utils.el('div', {}, 'Nenhum lançamento encontrado com os filtros atuais.'));
    return div;
  }

  async function duplicar(l) {
    const copia = { ...l, id: Utils.uid('lanc'), data: Utils.todayISO(), competencia: Utils.currentCompetencia(), status: 'pendente', parcelamentoId: null, parcelaAtual: null, parcelaTotal: null, criadoEm: new Date().toISOString() };
    openForm(copia, {}, true);
  }

  async function excluir(l, holder, tipoFixo) {
    let msg = `Deseja realmente excluir o lançamento "${l.descricao}"?`;
    if (l.parcelamentoId) msg += ' Apenas esta parcela será excluída, as demais permanecem.';
    if (Repo.ehPagamentoFatura(l)) msg += ' A fatura volta a ficar em aberto e o valor volta para a conta.';
    const ok = await Utils.confirmDialog(msg, 'Excluir lançamento');
    if (!ok) return;
    if (!await Utils.executar(() => Repo.excluirLancamento(l.id))) return;
    Utils.toast('Lançamento excluído com sucesso.', 'success');
    App.refreshCurrentView();
  }

  // ---------------- Formulário inteligente ----------------
  function openForm(lancamento = null, presets = {}, isDuplicate = false) {
    if (lancamento && Repo.ehPagamentoFatura(lancamento)) { Cartoes.openPagamento(Repo.cartaoById(lancamento.cartaoId), lancamento); return; }
    const isEdit = !!lancamento && !isDuplicate;
    const novoId = Utils.uid('lanc'); // um por formulário: tentar salvar de novo não duplica
    const l = lancamento ? { ...lancamento } : {
      tipo: presets.tipo || 'despesa', descricao: '', valor: '', data: Utils.todayISO(),
      competencia: Utils.currentCompetencia(), categoriaId: '', subcategoriaId: '', contaId: '', contaDestinoId: '',
      formaPagamento: 'debito', cartaoId: '', status: 'pago', fixoVariavel: 'variavel', observacao: ''
    };
    if (presets.tipo && !isEdit) l.tipo = presets.tipo;

    const body = Utils.el('div');

    if (l.parcelamentoId && isEdit) {
      const parcelas = Repo.parcelasDoGrupo(l.parcelamentoId);
      const total = l.parcelaValorTotalCompra || parcelas.reduce((s, p) => s + Number(p.valor), 0);
      const pago = parcelas.filter(p => p.status === 'pago').reduce((s, p) => s + Number(p.valor), 0);
      const info = Utils.el('div', { class: 'card', style: 'background:var(--bg-subtle);border:none;padding:14px;margin-bottom:16px' });
      info.appendChild(Utils.el('div', { class: 'text-sm', style: 'font-weight:700;margin-bottom:6px' }, `Compra parcelada — Parcela ${l.parcelaAtual}/${l.parcelaTotal}`));
      info.appendChild(Utils.el('div', { class: 'flex-gap text-sm text-muted' }, `Total: ${Utils.formatMoney(total)} · Pago: ${Utils.formatMoney(pago)} · Restante: ${Utils.formatMoney(total - pago)}`));
      body.appendChild(info);
    }

    const form = Utils.el('form', { id: 'lanc-form' });
    const grid = Utils.el('div', { class: 'form-grid' });
    let isParcelado = false;

    // Tipo
    const fTipo = fieldWrap('span-2', 'Tipo');
    const segTipo = Utils.el('div', { class: 'segmented' });
    ['receita', 'despesa', 'transferencia'].forEach(t => {
      const b = Utils.el('button', { type: 'button', class: t === l.tipo ? 'active' : '' }, t === 'receita' ? 'Receita' : t === 'despesa' ? 'Despesa' : 'Transferência');
      b.addEventListener('click', () => { l.tipo = t; l.categoriaId = ''; l.subcategoriaId = ''; syncVisibility(); segTipo.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      segTipo.appendChild(b);
    });
    fTipo.appendChild(segTipo);
    grid.appendChild(fTipo);

    // Descrição
    const fDesc = fieldWrap('span-2', 'Descrição');
    const inDesc = Utils.el('input', { type: 'text', placeholder: 'Ex: Supermercado, Salário, Netflix...', value: l.descricao || '' });
    fDesc.appendChild(inDesc); fDesc.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe uma descrição.'));
    grid.appendChild(fDesc);

    // Valor / Data
    const fValor = fieldWrap('', l.parcelamentoId || null ? 'Valor da parcela' : 'Valor');
    const inValor = Utils.el('input', { type: 'text', inputmode: 'decimal', placeholder: '0,00', value: l.valor !== '' ? String(l.valor).replace('.', ',') : '' });
    fValor.appendChild(inValor); fValor.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe um valor válido.'));
    grid.appendChild(fValor);

    const fData = fieldWrap('', 'Data');
    const inData = Utils.el('input', { type: 'date', value: l.data });
    inData.addEventListener('change', () => { updateCompetenciaAuto(); });
    fData.appendChild(inData); fData.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe uma data válida.'));
    grid.appendChild(fData);

    // Competência / Status
    const fComp = fieldWrap('', 'Competência');
    const inComp = Utils.el('input', { type: 'month', value: l.competencia });
    fComp.appendChild(inComp); fComp.appendChild(Utils.el('div', { class: 'hint' }, 'Mês em que o lançamento é contabilizado'));
    grid.appendChild(fComp);

    const fStatus = fieldWrap('', 'Status');
    const segStatus = Utils.el('div', { class: 'segmented' });
    ['pago', 'pendente'].forEach(s => {
      const b = Utils.el('button', { type: 'button', class: s === l.status ? 'active' : '' }, s === 'pago' ? 'Pago' : 'Pendente');
      b.addEventListener('click', () => { l.status = s; segStatus.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      segStatus.appendChild(b);
    });
    fStatus.appendChild(segStatus);
    const statusCartao = Utils.el('div', { class: 'hint' }, 'Entra na fatura. O saldo só muda quando você usar "Pagar fatura", em Cartões.');
    fStatus.appendChild(statusCartao);
    grid.appendChild(fStatus);

    // Categoria / Subcategoria
    const fCat = fieldWrap('', 'Categoria');
    const selCat = Utils.el('select');
    fCat.appendChild(selCat); fCat.appendChild(Utils.el('div', { class: 'error-msg' }, 'Selecione uma categoria.'));
    grid.appendChild(fCat);

    const fSub = fieldWrap('', 'Subcategoria');
    const selSub = Utils.el('select');
    fSub.appendChild(selSub);
    grid.appendChild(fSub);

    function refreshCategorias() {
      const tipoCat = l.tipo === 'transferencia' ? null : l.tipo;
      selCat.innerHTML = '';
      selCat.appendChild(Utils.el('option', { value: '' }, 'Selecione...'));
      Repo.categorias().filter(c => c.tipo === tipoCat).forEach(c => selCat.appendChild(Utils.el('option', { value: c.id }, c.nome)));
      selCat.value = l.categoriaId || '';
      refreshSubcategorias();
    }
    function refreshSubcategorias() {
      selSub.innerHTML = '';
      selSub.appendChild(Utils.el('option', { value: '' }, 'Nenhuma'));
      const cat = Repo.categoriaById(selCat.value);
      (cat?.subcategorias || []).filter(s => s.status !== 'inativo').forEach(s => selSub.appendChild(Utils.el('option', { value: s.id }, s.nome)));
      selSub.value = l.subcategoriaId || '';
    }
    selCat.addEventListener('change', () => { l.categoriaId = selCat.value; l.subcategoriaId = ''; refreshSubcategorias(); });
    selSub.addEventListener('change', () => { l.subcategoriaId = selSub.value; });

    // Conta / Conta destino / Forma pagamento
    const fConta = fieldWrap('', 'Conta');
    const selConta = Utils.el('select');
    selConta.appendChild(Utils.el('option', { value: '' }, 'Selecione...'));
    Repo.contas().forEach(c => selConta.appendChild(Utils.el('option', { value: c.id }, c.nome)));
    selConta.value = l.contaId || '';
    selConta.addEventListener('change', () => { l.contaId = selConta.value; });
    fConta.appendChild(selConta); fConta.appendChild(Utils.el('div', { class: 'error-msg' }, 'Selecione uma conta.'));
    grid.appendChild(fConta);

    const fContaDestino = fieldWrap('', 'Conta de destino');
    const selContaDestino = Utils.el('select');
    selContaDestino.appendChild(Utils.el('option', { value: '' }, 'Selecione...'));
    Repo.contas().forEach(c => selContaDestino.appendChild(Utils.el('option', { value: c.id }, c.nome)));
    selContaDestino.value = l.contaDestinoId || '';
    selContaDestino.addEventListener('change', () => { l.contaDestinoId = selContaDestino.value; });
    fContaDestino.appendChild(selContaDestino); fContaDestino.appendChild(Utils.el('div', { class: 'error-msg' }, 'Selecione a conta de destino.'));
    grid.appendChild(fContaDestino);

    const fForma = fieldWrap('', 'Forma de pagamento');
    const selForma = Utils.el('select');
    FORMAS.forEach(f => selForma.appendChild(Utils.el('option', { value: f.v }, f.l)));
    selForma.value = l.formaPagamento || 'debito';
    selForma.addEventListener('change', () => { l.formaPagamento = selForma.value; syncVisibility(); });
    fForma.appendChild(selForma);
    grid.appendChild(fForma);

    // Cartão
    const fCartao = fieldWrap('', 'Cartão de crédito');
    const selCartao = Utils.el('select');
    selCartao.appendChild(Utils.el('option', { value: '' }, 'Selecione...'));
    Repo.cartoes().forEach(c => selCartao.appendChild(Utils.el('option', { value: c.id }, c.nome)));
    selCartao.value = l.cartaoId || '';
    selCartao.addEventListener('change', () => { l.cartaoId = selCartao.value; updateCompetenciaAuto(); });
    fCartao.appendChild(selCartao); fCartao.appendChild(Utils.el('div', { class: 'error-msg' }, 'Selecione o cartão utilizado.'));
    grid.appendChild(fCartao);

    // Fixo/Variável
    const fFixo = fieldWrap('', 'Natureza');
    const segFixo = Utils.el('div', { class: 'segmented' });
    ['variavel', 'fixo'].forEach(f => {
      const b = Utils.el('button', { type: 'button', class: f === (l.fixoVariavel || 'variavel') ? 'active' : '' }, f === 'fixo' ? 'Fixo' : 'Variável');
      b.addEventListener('click', () => { l.fixoVariavel = f; segFixo.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      segFixo.appendChild(b);
    });
    fFixo.appendChild(segFixo);
    grid.appendChild(fFixo);

    // Parcelamento
    const fParcCheck = fieldWrap('', 'Compra parcelada?');
    const parcRow = Utils.el('label', { class: 'flex-gap', style: 'cursor:pointer;margin-top:6px' });
    const swWrap = Utils.el('label', { class: 'switch' });
    const swInput = Utils.el('input', { type: 'checkbox' });
    swInput.checked = !!isParcelado;
    swWrap.appendChild(swInput); swWrap.appendChild(Utils.el('span', { class: 'slider' }));
    parcRow.appendChild(swWrap);
    parcRow.appendChild(Utils.el('span', { class: 'text-sm' }, 'Sim, dividir em parcelas'));
    fParcCheck.appendChild(parcRow);
    grid.appendChild(fParcCheck);

    const fParcNum = fieldWrap('', 'Número de parcelas');
    const inParcNum = Utils.el('input', { type: 'number', min: '2', max: '60', value: l.parcelaTotal && !isEdit ? l.parcelaTotal : '12' });
    fParcNum.appendChild(inParcNum);
    fParcNum.appendChild(Utils.el('div', { class: 'hint' }, 'O valor informado acima será considerado o valor TOTAL da compra'));
    grid.appendChild(fParcNum);

    // Observação
    const fObs = fieldWrap('span-2', 'Observação');
    const inObs = Utils.el('textarea', { placeholder: 'Observações adicionais (opcional)' }, l.observacao || '');
    fObs.appendChild(inObs);
    grid.appendChild(fObs);

    form.appendChild(grid);
    body.appendChild(form);

    swInput.addEventListener('change', () => { isParcelado = swInput.checked; syncVisibility(); });

    function fieldWrap(spanClass, label) {
      const wrap = Utils.el('div', { class: `form-field ${spanClass}` });
      wrap.appendChild(Utils.el('label', {}, label));
      return wrap;
    }

    function updateCompetenciaAuto() {
      const dataVal = inData.value;
      if (!dataVal) return;
      if (selForma.value === 'credito' && selCartao.value) {
        const cartao = Repo.cartaoById(selCartao.value);
        if (cartao) { inComp.value = Repo.competenciaFaturaParaData(cartao, dataVal); return; }
      }
      inComp.value = Utils.competenciaFromISO(dataVal);
    }

    function syncVisibility() {
      const tipo = l.tipo;
      fCat.style.display = tipo === 'transferencia' ? 'none' : '';
      fSub.style.display = tipo === 'transferencia' ? 'none' : '';
      fConta.querySelector('label').textContent = tipo === 'transferencia' ? 'Conta de origem' : 'Conta';
      fContaDestino.style.display = tipo === 'transferencia' ? '' : 'none';
      fForma.style.display = tipo === 'transferencia' ? 'none' : '';
      const isCredito = tipo !== 'transferencia' && selForma.value === 'credito';
      fCartao.style.display = isCredito ? '' : 'none';
      segStatus.style.display = (isCredito && tipo === 'despesa') ? 'none' : '';
      statusCartao.style.display = (isCredito && tipo === 'despesa') ? '' : 'none';
      fConta.style.display = isCredito ? 'none' : '';
      fFixo.style.display = tipo === 'transferencia' ? 'none' : '';
      const podeParcelar = tipo === 'despesa' && !l.parcelamentoId;
      fParcCheck.style.display = podeParcelar ? '' : 'none';
      fParcNum.style.display = (podeParcelar && isParcelado) ? '' : 'none';
      fValor.querySelector('label').textContent = (podeParcelar && isParcelado) ? 'Valor total da compra' : (l.parcelamentoId ? 'Valor da parcela' : 'Valor');
      segTipo.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', ['receita', 'despesa', 'transferencia'][i] === tipo));
    }

    refreshCategorias();
    syncVisibility();

    // Footer
    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { type: 'button', class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { type: 'button', class: 'btn btn-primary' }, isEdit ? 'Salvar alterações' : 'Salvar lançamento');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      const ok = await salvar({
        novoId, isEdit, original: isEdit ? lancamento : null, isParcelado, fields: {
          tipo: l.tipo, inDesc, inValor, inData, inComp, selCat, selSub, selConta, selContaDestino, selForma, selCartao, segStatus, l, inParcNum, inObs
        }, fieldWraps: { fDesc, fValor, fData, fCat, fConta, fContaDestino, fCartao }
      });
      if (ok) { App.Modal.close(); App.refreshCurrentView(); }
      return ok;
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);

    App.Modal.open({ title: isEdit ? 'Editar lançamento' : 'Novo lançamento', body, footer, size: 'modal-lg' });
  }

  function clearError(wrap) { wrap.classList.remove('has-error'); }
  function setError(wrap) { wrap.classList.add('has-error'); }

  async function salvar({ novoId, isEdit, original, isParcelado, fields, fieldWraps }) {
    const { tipo, inDesc, inValor, inData, inComp, selCat, selSub, selConta, selContaDestino, selForma, selCartao, segStatus, l, inParcNum, inObs } = fields;
    let valid = true;
    Object.values(fieldWraps).forEach(clearError);

    const descricao = inDesc.value.trim();
    if (!descricao) { setError(fieldWraps.fDesc); valid = false; }

    const valor = Utils.parseMoneyInput(inValor.value);
    if (!valor || valor <= 0) { setError(fieldWraps.fValor); valid = false; }

    const data = inData.value;
    if (!data) { setError(fieldWraps.fData); valid = false; }

    if (tipo !== 'transferencia' && !selCat.value) { setError(fieldWraps.fCat); valid = false; }

    const isCredito = tipo !== 'transferencia' && selForma.value === 'credito';
    if (isCredito && !selCartao.value) { setError(fieldWraps.fCartao); valid = false; }
    if (!isCredito && tipo !== 'transferencia' && !selConta.value) { setError(fieldWraps.fConta); valid = false; }
    if (tipo === 'transferencia') {
      if (!selConta.value) { setError(fieldWraps.fConta); valid = false; }
      if (!selContaDestino.value) { setError(fieldWraps.fContaDestino); valid = false; }
      if (selConta.value && selConta.value === selContaDestino.value) { setError(fieldWraps.fContaDestino); valid = false; Utils.toast('A conta de destino deve ser diferente da conta de origem.', 'error'); }
    }

    if (!valid) { Utils.toast('Verifique os campos destacados.', 'error'); return false; }

    if (!isEdit && tipo === 'despesa' && !isCredito && /fatura/i.test(descricao) && Repo.cartoesAll().some(c => Repo.faturasEmAberto(c.id).length)) {
      const seguir = await Utils.confirmDialog('Se este é o pagamento da fatura do cartão, use "Pagar fatura", em Cartões. Salvo aqui como despesa, o gasto conta duas vezes. Salvar mesmo assim?', 'Pagamento de fatura?');
      if (!seguir) return false;
    }

    // Compra no cartão fica pendente até a fatura ser paga.
    const statusCompra = isEdit && original.tipo === 'despesa' && original.formaPagamento === 'credito' ? original.status : 'pendente';
    const status = isCredito && tipo === 'despesa' ? statusCompra
      : segStatus.querySelector('button.active')?.textContent === 'Pago' ? 'pago' : 'pendente';
    const competencia = inComp.value || Utils.competenciaFromISO(data);
    const observacao = inObs.value.trim();

    if (!isEdit && tipo === 'despesa' && isParcelado) {
      const parcelasTotal = parseInt(inParcNum.value, 10) || 2;
      const novasParcelas = Repo.gerarParcelas({
        descricao, valorTotal: valor, parcelasTotal, dataCompra: data,
        categoriaId: selCat.value, subcategoriaId: selSub.value || null,
        contaId: isCredito ? null : selConta.value, formaPagamento: selForma.value,
        cartaoId: isCredito ? selCartao.value : null, observacao, fixoVariavel: l.fixoVariavel, grupoId: novoId
      });
      await Repo.salvarLancamentos(novasParcelas);
      Utils.toast(`${parcelasTotal} parcelas criadas com sucesso.`, 'success');
      return true;
    }

    const registro = {
      id: (isEdit && original) ? original.id : novoId,
      tipo, descricao, valor, data, competencia,
      categoriaId: tipo === 'transferencia' ? null : (selCat.value || null),
      subcategoriaId: tipo === 'transferencia' ? null : (selSub.value || null),
      contaId: isCredito ? null : (selConta.value || null),
      contaDestinoId: tipo === 'transferencia' ? (selContaDestino.value || null) : null,
      formaPagamento: tipo === 'transferencia' ? 'transferencia' : selForma.value,
      cartaoId: isCredito ? (selCartao.value || null) : null,
      status: tipo === 'transferencia' ? 'pago' : status,
      fixoVariavel: tipo === 'transferencia' ? null : l.fixoVariavel,
      observacao,
      parcelamentoId: (isEdit && original) ? original.parcelamentoId || null : null,
      parcelaAtual: (isEdit && original) ? original.parcelaAtual || null : null,
      parcelaTotal: (isEdit && original) ? original.parcelaTotal || null : null,
      parcelaValorTotalCompra: (isEdit && original) ? original.parcelaValorTotalCompra || null : null,
      criadoEm: (isEdit && original) ? original.criadoEm : new Date().toISOString(),
    };
    await Repo.salvarLancamentos([registro]);
    Utils.toast(isEdit ? 'Lançamento atualizado com sucesso.' : 'Lançamento salvo com sucesso.', 'success');
    return true;
  }

  return { render, openForm };
})();
