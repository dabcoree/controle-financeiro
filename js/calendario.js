/* Módulo de Calendário financeiro */
const Calendario = (() => {
  let refDate = new Date();

  function render() {
    const container = document.getElementById('view-calendario');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Calendário financeiro'),
      Utils.el('div', { class: 'page-desc' }, 'Visualize receitas, despesas e vencimentos por dia')
    ]));
    const nav = Utils.el('div', { class: 'flex-gap' });
    const btnPrev = Utils.el('button', { class: 'btn btn-secondary btn-sm' }, '‹');
    btnPrev.addEventListener('click', () => { refDate = new Date(refDate.getFullYear(), refDate.getMonth() - 1, 1); render(); });
    const label = Utils.el('div', { style: 'font-weight:800;font-size:14px;min-width:150px;text-align:center' }, `${Utils.monthName(refDate.getMonth())} de ${refDate.getFullYear()}`);
    const btnNext = Utils.el('button', { class: 'btn btn-secondary btn-sm' }, '›');
    btnNext.addEventListener('click', () => { refDate = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 1); render(); });
    const btnHoje = Utils.el('button', { class: 'btn btn-ghost btn-sm' }, 'Hoje');
    btnHoje.addEventListener('click', () => { refDate = new Date(); render(); });
    nav.appendChild(btnPrev); nav.appendChild(label); nav.appendChild(btnNext); nav.appendChild(btnHoje);
    header.appendChild(nav);
    container.appendChild(header);

    const card = Utils.el('div', { class: 'card' });
    const grid = Utils.el('div', { class: 'calendar-grid' });
    ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].forEach(d => grid.appendChild(Utils.el('div', { class: 'calendar-dow' }, d)));

    const year = refDate.getFullYear(), month = refDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayISO = Utils.todayISO();

    const cellsStart = new Date(year, month, 1 - startOffset);
    for (let i = 0; i < 42; i++) {
      const d = new Date(cellsStart.getFullYear(), cellsStart.getMonth(), cellsStart.getDate() + i);
      const iso = Utils.dateToISO(d);
      const otherMonth = d.getMonth() !== month;
      if (i >= 35 && otherMonth) continue; // evita linha extra desnecessária
      const dayLancs = Repo.lancamentos().filter(l => l.data === iso);
      const receitasDia = dayLancs.filter(l => l.tipo === 'receita').reduce((s, l) => s + Number(l.valor), 0);
      const despesasDia = dayLancs.filter(l => l.tipo === 'despesa').reduce((s, l) => s + Number(l.valor), 0);

      const cell = Utils.el('div', { class: `calendar-day ${otherMonth ? 'other-month' : ''} ${iso === todayISO ? 'today' : ''}` });
      cell.appendChild(Utils.el('div', { class: 'day-num' }, String(d.getDate())));
      const amounts = Utils.el('div', { class: 'day-amounts' });
      if (receitasDia > 0) amounts.appendChild(Utils.el('div', { class: 'day-amount r' }, `+${Utils.formatMoney(receitasDia)}`));
      if (despesasDia > 0) amounts.appendChild(Utils.el('div', { class: 'day-amount d' }, `-${Utils.formatMoney(despesasDia)}`));
      cell.appendChild(amounts);
      cell.addEventListener('click', () => openDayModal(iso, dayLancs));
      grid.appendChild(cell);
    }
    card.appendChild(grid);
    container.appendChild(card);
  }

  function openDayModal(iso, lancs) {
    const body = Utils.el('div');
    if (!lancs.length) {
      body.appendChild(Utils.el('p', { class: 'text-sm text-muted' }, 'Nenhum lançamento nesta data.'));
    } else {
      lancs.sort((a, b) => Number(b.valor) - Number(a.valor));
      lancs.forEach(l => {
        const cat = Repo.categoriaById(l.categoriaId);
        const row = Utils.el('div', { class: 'flex-between', style: 'padding:10px 0;border-bottom:1px solid var(--border);cursor:pointer' });
        row.appendChild(Utils.el('div', {}, [
          Utils.el('div', { style: 'font-weight:700;font-size:13px' }, l.descricao),
          Utils.el('div', { class: 'text-faint text-sm' }, cat ? cat.nome : (l.tipo === 'transferencia' ? 'Transferência' : '—'))
        ]));
        const sinal = l.tipo === 'despesa' ? '-' : l.tipo === 'receita' ? '+' : '';
        row.appendChild(Utils.el('span', { class: `amount ${l.tipo}` }, `${sinal} ${Utils.formatMoney(l.valor)}`));
        row.addEventListener('click', () => { App.Modal.close(); setTimeout(() => Lancamentos.openForm(l), 60); });
        body.appendChild(row);
      });
    }
    const btnNovo = Utils.el('button', { class: 'btn btn-primary btn-block', style: 'margin-top:16px' }, []);
    btnNovo.innerHTML = Icons.plus + ' <span>Novo lançamento nesta data</span>';
    btnNovo.addEventListener('click', () => { App.Modal.close(); setTimeout(() => { Lancamentos.openForm(null); const dataInput = document.querySelector('#lanc-form input[type="date"]'); if (dataInput) { dataInput.value = iso; dataInput.dispatchEvent(new Event('change')); } }, 60); });
    body.appendChild(btnNovo);

    const footer = Utils.el('button', { class: 'btn btn-ghost' }, 'Fechar');
    footer.addEventListener('click', () => App.Modal.close());
    App.Modal.open({ title: Utils.formatDateBR(iso), body, footer });
  }

  return { render };
})();
