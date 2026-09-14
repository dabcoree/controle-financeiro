/* Módulo de Relatórios: filtros avançados + exportação CSV/Excel */
const Relatorios = (() => {
  let tipoRelatorio = 'receitas';
  const rangeInicial = Utils.dateRangeFor('mes');
  let filters = { periodo: 'mes', start: rangeInicial.start, end: rangeInicial.end, competencia: null, categoriaId: '', contaId: '', cartaoId: '', status: '' };

  const TIPOS_RELATORIO = [
    { v: 'receitas', l: 'Receitas' }, { v: 'despesas', l: 'Despesas' }, { v: 'saldo', l: 'Saldo' },
    { v: 'despesas_categoria', l: 'Despesas por categoria' }, { v: 'despesas_cartao', l: 'Despesas por cartão' },
    { v: 'despesas_fixas', l: 'Despesas fixas' }, { v: 'despesas_variaveis', l: 'Despesas variáveis' },
    { v: 'parcelamentos', l: 'Parcelamentos' }, { v: 'evolucao_mensal', l: 'Evolução mensal' },
  ];

  function render() {
    const container = document.getElementById('view-relatorios');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Relatórios'),
      Utils.el('div', { class: 'page-desc' }, 'Explore seus dados com filtros avançados e exporte quando precisar')
    ]));
    container.appendChild(header);

    const tabs = Utils.el('div', { class: 'filter-pills', style: 'margin-bottom:16px' });
    TIPOS_RELATORIO.forEach(t => {
      const btn = Utils.el('button', { class: `filter-pill ${tipoRelatorio === t.v ? 'active' : ''}` }, t.l);
      btn.addEventListener('click', () => { tipoRelatorio = t.v; render(); });
      tabs.appendChild(btn);
    });
    container.appendChild(tabs);

    container.appendChild(buildFilterCard(container));

    const resultHolder = Utils.el('div', { id: 'relatorio-result' });
    container.appendChild(resultHolder);
    renderResult(resultHolder);
  }

  function buildFilterCard(container) {
    const card = Utils.el('div', { class: 'card', style: 'margin-bottom:16px' });
    const bar = Utils.el('div', { class: 'filter-bar' });

    if (!['despesas_categoria', 'despesas_cartao', 'evolucao_mensal', 'saldo'].includes(tipoRelatorio)) {
      const selCat = Utils.el('select', {}, [Utils.el('option', { value: '' }, 'Todas as categorias'),
        ...Repo.categoriasAll().map(c => Utils.el('option', { value: c.id }, c.nome))]);
      selCat.value = filters.categoriaId;
      selCat.addEventListener('change', (e) => { filters.categoriaId = e.target.value; renderResult(document.getElementById('relatorio-result')); });
      bar.appendChild(selCat);
    }

    const selConta = Utils.el('select', {}, [Utils.el('option', { value: '' }, 'Todas as contas'),
      ...Repo.contasAll().map(c => Utils.el('option', { value: c.id }, c.nome))]);
    selConta.value = filters.contaId;
    selConta.addEventListener('change', (e) => { filters.contaId = e.target.value; renderResult(document.getElementById('relatorio-result')); });
    bar.appendChild(selConta);

    const selCartao = Utils.el('select', {}, [Utils.el('option', { value: '' }, 'Todos os cartões'),
      ...Repo.cartoesAll().map(c => Utils.el('option', { value: c.id }, c.nome))]);
    selCartao.value = filters.cartaoId;
    selCartao.addEventListener('change', (e) => { filters.cartaoId = e.target.value; renderResult(document.getElementById('relatorio-result')); });
    bar.appendChild(selCartao);

    const selStatus = Utils.el('select', {}, [
      Utils.el('option', { value: '' }, 'Todos os status'),
      Utils.el('option', { value: 'pago' }, 'Pago'),
      Utils.el('option', { value: 'pendente' }, 'Pendente'),
    ]);
    selStatus.value = filters.status;
    selStatus.addEventListener('change', (e) => { filters.status = e.target.value; renderResult(document.getElementById('relatorio-result')); });
    bar.appendChild(selStatus);

    const btnExport = Utils.el('button', { class: 'btn btn-secondary', style: 'margin-left:auto' }, []);
    btnExport.innerHTML = Icons.download + ' <span>Exportar CSV (Excel)</span>';
    btnExport.addEventListener('click', () => exportarCSV());
    bar.appendChild(btnExport);
    card.appendChild(bar);

    if (tipoRelatorio !== 'evolucao_mensal') {
      card.appendChild(buildMonthNav(container, card));
      card.appendChild(Utils.el('div', { class: 'divider-label' }, 'ou use um atalho'));
    }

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
        if (p.k !== 'personalizado' && p.k !== 'todos') { const r = Utils.dateRangeFor(p.k); filters.start = r.start; filters.end = r.end; }
        else if (p.k === 'todos') { filters.start = null; filters.end = null; }
        const newCard = buildFilterCard(container);
        container.replaceChild(newCard, card);
        renderResult(document.getElementById('relatorio-result'));
      });
      pills.appendChild(btn);
    });
    card.appendChild(pills);

    if (filters.periodo === 'personalizado') {
      const row = Utils.el('div', { class: 'flex-gap', style: 'margin-top:10px' });
      const start = Utils.el('input', { type: 'date', value: filters.start || '' });
      const end = Utils.el('input', { type: 'date', value: filters.end || '' });
      start.addEventListener('change', (e) => { filters.start = e.target.value; renderResult(document.getElementById('relatorio-result')); });
      end.addEventListener('change', (e) => { filters.end = e.target.value; renderResult(document.getElementById('relatorio-result')); });
      row.appendChild(Utils.el('span', { class: 'text-sm text-muted' }, 'De')); row.appendChild(start);
      row.appendChild(Utils.el('span', { class: 'text-sm text-muted' }, 'até')); row.appendChild(end);
      card.appendChild(row);
    }

    return card;
  }

  function monthCompetenciaLabel(comp) {
    const [y, m] = comp.split('-').map(Number);
    return `${Utils.monthName(m - 1)} de ${y}`;
  }

  function buildMonthNav(container, oldCard) {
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
      const newCard = buildFilterCard(container);
      container.replaceChild(newCard, oldCard);
      renderResult(document.getElementById('relatorio-result'));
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

  function baseLista() {
    return Repo.filtrar({
      start: filters.competencia ? undefined : filters.start,
      end: filters.competencia ? undefined : filters.end,
      competencia: filters.competencia || undefined,
      categoriaId: filters.categoriaId || undefined, contaId: filters.contaId || undefined,
      cartaoId: filters.cartaoId || undefined, status: filters.status || undefined,
    });
  }

  function renderResult(holder) {
    if (!holder) return;
    holder.innerHTML = '';
    const card = Utils.el('div', { class: 'card' });

    if (tipoRelatorio === 'receitas' || tipoRelatorio === 'despesas' || tipoRelatorio === 'despesas_fixas' || tipoRelatorio === 'despesas_variaveis' || tipoRelatorio === 'parcelamentos') {
      let lista = baseLista();
      if (tipoRelatorio === 'receitas') lista = lista.filter(l => l.tipo === 'receita');
      if (tipoRelatorio === 'despesas') lista = lista.filter(l => l.tipo === 'despesa');
      if (tipoRelatorio === 'despesas_fixas') lista = lista.filter(l => l.tipo === 'despesa' && l.fixoVariavel === 'fixo');
      if (tipoRelatorio === 'despesas_variaveis') lista = lista.filter(l => l.tipo === 'despesa' && l.fixoVariavel === 'variavel');
      if (tipoRelatorio === 'parcelamentos') lista = lista.filter(l => !!l.parcelamentoId);
      lista.sort((a, b) => b.data.localeCompare(a.data));
      const total = lista.reduce((s, l) => s + (l.tipo === 'despesa' ? Number(l.valor) : l.tipo === 'receita' ? Number(l.valor) : 0), 0);
      card.appendChild(Utils.el('div', { class: 'text-sm text-muted', style: 'margin-bottom:12px' }, `${lista.length} registro(s) · Total: ${Utils.formatMoney(total)}`));
      card.appendChild(tabelaLancamentos(lista));
      lastData = { type: 'lancamentos', lista };
    } else if (tipoRelatorio === 'saldo') {
      const lista = baseLista();
      const receitas = lista.filter(l => l.tipo === 'receita' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0);
      const despesas = lista.filter(l => l.tipo === 'despesa' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0);
      const kpi = Utils.el('div', { class: 'grid-3' });
      kpi.appendChild(statBox('Receitas (pagas)', receitas, 'success'));
      kpi.appendChild(statBox('Despesas (pagas)', despesas, 'danger'));
      kpi.appendChild(statBox('Saldo do período', receitas - despesas, receitas - despesas >= 0 ? 'success' : 'danger'));
      card.appendChild(kpi);
      lastData = { type: 'saldo', rows: [{ Receitas: receitas, Despesas: despesas, Saldo: receitas - despesas }] };
    } else if (tipoRelatorio === 'despesas_categoria') {
      const lista = baseLista().filter(l => l.tipo === 'despesa' && l.status === 'pago');
      const porCat = Repo.totalPorCategoria(lista, 'despesa');
      const totalGeral = Object.values(porCat).reduce((a, b) => a + b, 0);
      const entries = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
      const table = Utils.el('table', { class: 'data-table' });
      table.appendChild(Utils.el('thead', {}, Utils.el('tr', {}, [Utils.el('th', {}, 'Categoria'), Utils.el('th', { style: 'text-align:right' }, 'Valor'), Utils.el('th', { style: 'text-align:right' }, '% do total')])));
      const tbody = Utils.el('tbody');
      entries.forEach(([nome, valor]) => tbody.appendChild(Utils.el('tr', {}, [Utils.el('td', {}, nome), Utils.el('td', { style: 'text-align:right' }, Utils.formatMoney(valor)), Utils.el('td', { style: 'text-align:right' }, `${totalGeral ? (valor / totalGeral * 100).toFixed(1) : 0}%`)])));
      table.appendChild(tbody);
      card.appendChild(entries.length ? Utils.el('div', { class: 'table-wrap' }, table) : semDados());
      lastData = { type: 'categoria', rows: entries.map(([nome, valor]) => ({ Categoria: nome, Valor: valor })) };
    } else if (tipoRelatorio === 'despesas_cartao') {
      const lista = baseLista().filter(l => l.tipo === 'despesa' && l.cartaoId);
      const porCartao = {};
      lista.forEach(l => { const c = Repo.cartaoById(l.cartaoId); const nome = c ? c.nome : 'Cartão removido'; porCartao[nome] = (porCartao[nome] || 0) + Number(l.valor); });
      const entries = Object.entries(porCartao).sort((a, b) => b[1] - a[1]);
      const table = Utils.el('table', { class: 'data-table' });
      table.appendChild(Utils.el('thead', {}, Utils.el('tr', {}, [Utils.el('th', {}, 'Cartão'), Utils.el('th', { style: 'text-align:right' }, 'Valor')])));
      const tbody = Utils.el('tbody');
      entries.forEach(([nome, valor]) => tbody.appendChild(Utils.el('tr', {}, [Utils.el('td', {}, nome), Utils.el('td', { style: 'text-align:right' }, Utils.formatMoney(valor))])));
      table.appendChild(tbody);
      card.appendChild(entries.length ? Utils.el('div', { class: 'table-wrap' }, table) : semDados());
      lastData = { type: 'cartao', rows: entries.map(([nome, valor]) => ({ Cartão: nome, Valor: valor })) };
    } else if (tipoRelatorio === 'evolucao_mensal') {
      const comp0 = Utils.currentCompetencia();
      const meses = []; for (let i = 11; i >= 0; i--) meses.push(Utils.addMonthsToCompetencia(comp0, -i));
      const table = Utils.el('table', { class: 'data-table' });
      table.appendChild(Utils.el('thead', {}, Utils.el('tr', {}, [Utils.el('th', {}, 'Mês'), Utils.el('th', { style: 'text-align:right' }, 'Receitas'), Utils.el('th', { style: 'text-align:right' }, 'Despesas'), Utils.el('th', { style: 'text-align:right' }, 'Saldo')])));
      const tbody = Utils.el('tbody');
      const rows = [];
      meses.forEach(m => {
        const r = Repo.lancamentos().filter(l => l.competencia === m && l.tipo === 'receita' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0);
        const d = Repo.lancamentos().filter(l => l.competencia === m && l.tipo === 'despesa' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0);
        tbody.appendChild(Utils.el('tr', {}, [Utils.el('td', {}, Utils.competenciaLabel(m)), Utils.el('td', { style: 'text-align:right' }, Utils.formatMoney(r)), Utils.el('td', { style: 'text-align:right' }, Utils.formatMoney(d)), Utils.el('td', { style: 'text-align:right;font-weight:700' }, Utils.formatMoney(r - d))]));
        rows.push({ Mes: Utils.competenciaLabel(m), Receitas: r, Despesas: d, Saldo: r - d });
      });
      table.appendChild(tbody);
      card.appendChild(Utils.el('div', { class: 'table-wrap' }, table));
      lastData = { type: 'evolucao', rows };
    }

    holder.appendChild(card);
  }

  let lastData = null;

  function statBox(label, value, colorVar) {
    const div = Utils.el('div', { style: 'background:var(--bg-subtle);border-radius:12px;padding:16px' });
    div.appendChild(Utils.el('div', { class: 'text-sm text-muted' }, label));
    div.appendChild(Utils.el('div', { style: `font-size:20px;font-weight:800;color:var(--${colorVar})` }, Utils.formatMoney(value)));
    return div;
  }

  function semDados() {
    const div = Utils.el('div', { class: 'table-empty' });
    div.innerHTML = Icons.inbox;
    div.appendChild(Utils.el('div', {}, 'Nenhum dado encontrado para os filtros selecionados.'));
    return div;
  }

  function tabelaLancamentos(lista) {
    if (!lista.length) return semDados();
    const wrap = Utils.el('div', { class: 'table-wrap' });
    const table = Utils.el('table', { class: 'data-table' });
    table.appendChild(Utils.el('thead', {}, Utils.el('tr', {}, [
      Utils.el('th', {}, 'Data'), Utils.el('th', {}, 'Descrição'), Utils.el('th', {}, 'Categoria'), Utils.el('th', {}, 'Status'), Utils.el('th', { style: 'text-align:right' }, 'Valor')
    ])));
    const tbody = Utils.el('tbody');
    lista.forEach(l => {
      const cat = Repo.categoriaById(l.categoriaId);
      const sinal = l.tipo === 'despesa' ? '-' : l.tipo === 'receita' ? '+' : '';
      tbody.appendChild(Utils.el('tr', {}, [
        Utils.el('td', {}, Utils.formatDateBR(l.data)), Utils.el('td', {}, l.descricao), Utils.el('td', {}, cat ? cat.nome : '—'),
        Utils.el('td', {}, l.status === 'pago' ? 'Pago' : 'Pendente'),
        Utils.el('td', { style: 'text-align:right' }, Utils.el('span', { class: `amount ${l.tipo}` }, `${sinal} ${Utils.formatMoney(l.valor)}`))
      ]));
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function exportarCSV() {
    let rows = [];
    if (!lastData) { Utils.toast('Nenhum dado para exportar.', 'warning'); return; }
    if (lastData.type === 'lancamentos') {
      rows = lastData.lista.map(l => ({
        Data: Utils.formatDateBR(l.data), Descricao: l.descricao, Tipo: l.tipo, Categoria: Repo.categoriaById(l.categoriaId)?.nome || '',
        Conta: Repo.contaById(l.contaId)?.nome || '', Cartao: Repo.cartaoById(l.cartaoId)?.nome || '', Status: l.status,
        Valor: Number(l.valor).toFixed(2).replace('.', ',')
      }));
    } else if (lastData.rows) {
      rows = lastData.rows.map(r => {
        const out = {};
        Object.entries(r).forEach(([k, v]) => { out[k] = typeof v === 'number' ? v.toFixed(2).replace('.', ',') : v; });
        return out;
      });
    }
    if (!rows.length) { Utils.toast('Nenhum dado para exportar.', 'warning'); return; }
    const headers = Object.keys(rows[0]);
    const csvLines = [headers.join(';')];
    rows.forEach(r => csvLines.push(headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(';')));
    const csvContent = '﻿' + csvLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `relatorio_${tipoRelatorio}_${Utils.todayISO()}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    Utils.toast('Relatório exportado com sucesso.', 'success');
  }

  return { render };
})();
