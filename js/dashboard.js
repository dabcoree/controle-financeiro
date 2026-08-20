/* Dashboard executivo: KPIs e gráficos */
const Dashboard = (() => {
  let mesSelecionado = Utils.currentCompetencia();
  const charts = {};

  function destroyCharts() {
    Object.values(charts).forEach(c => c && c.destroy());
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function kpiCard({ icon, label, value, sub, colorVar, trend }) {
    const card = Utils.el('div', { class: 'kpi-card' });
    const top = Utils.el('div', { class: 'kpi-top' }, [
      Utils.el('div', { class: 'kpi-icon', style: `background:var(--${colorVar}-soft);color:var(--${colorVar})` })
    ]);
    top.querySelector('.kpi-icon').innerHTML = Icons[icon] || Icons.wallet;
    card.appendChild(top);
    card.appendChild(Utils.el('div', { class: 'kpi-label' }, label));
    card.appendChild(Utils.el('div', { class: 'kpi-value' }, Utils.formatMoney(value)));
    if (sub) card.appendChild(Utils.el('div', { class: 'kpi-sub' }, sub));
    if (trend) {
      const t = Utils.el('div', { class: `kpi-trend ${trend.dir}` });
      t.innerHTML = (trend.dir === 'up' ? Icons.arrowUp : Icons.arrowDown) + `<span>${trend.text}</span>`;
      card.appendChild(t);
    }
    return card;
  }

  function computeKPIs(mes) {
    const lancMes = Repo.lancamentos().filter(l => l.competencia === mes);
    const receitasMes = lancMes.filter(l => l.tipo === 'receita' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0);
    const despesasMes = lancMes.filter(l => l.tipo === 'despesa' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0);
    const receitasPrevistas = lancMes.filter(l => l.tipo === 'receita').reduce((s, l) => s + Number(l.valor), 0);
    const despesasPrevistas = lancMes.filter(l => l.tipo === 'despesa').reduce((s, l) => s + Number(l.valor), 0);
    const despesasEmAberto = lancMes.filter(l => l.tipo === 'despesa' && l.status === 'pendente').reduce((s, l) => s + Number(l.valor), 0);
    const saldoAtual = Repo.saldoTotalContas();
    const saldoPrevisto = receitasPrevistas - despesasPrevistas;
    const faturaCartoes = Repo.cartoes().reduce((s, c) => s + Repo.faturaCartao(c.id, mes), 0);
    const investimentosTotal = Repo.investimentos().reduce((s, i) => s + Number(i.valorAtual), 0);
    const economiaMes = receitasMes - despesasMes;
    return { receitasMes, despesasMes, receitasPrevistas, despesasPrevistas, despesasEmAberto, saldoAtual, saldoPrevisto, faturaCartoes, investimentosTotal, economiaMes };
  }

  function renderKPIs(container, mes) {
    const k = computeKPIs(mes);
    const mesAnterior = Utils.addMonthsToCompetencia(mes, -1);
    const kAnt = computeKPIs(mesAnterior);
    const grid = Utils.el('div', { class: 'kpi-grid' });

    const trendDespesas = kAnt.despesasMes > 0 ? ((k.despesasMes - kAnt.despesasMes) / kAnt.despesasMes) * 100 : null;

    grid.appendChild(kpiCard({ icon: 'wallet', label: 'Saldo atual', value: k.saldoAtual, colorVar: 'primary', sub: 'Soma de todas as contas ativas' }));
    grid.appendChild(kpiCard({ icon: 'receita', label: 'Receitas do mês', value: k.receitasMes, colorVar: 'success', sub: `Previsto: ${Utils.formatMoney(k.receitasPrevistas)}` }));
    grid.appendChild(kpiCard({
      icon: 'despesa', label: 'Despesas do mês', value: k.despesasMes, colorVar: 'danger',
      sub: `Previsto: ${Utils.formatMoney(k.despesasPrevistas)}`,
      trend: trendDespesas !== null ? { dir: trendDespesas >= 0 ? 'up' : 'down', text: `${Math.abs(trendDespesas).toFixed(0)}% vs. mês anterior` } : null
    }));
    grid.appendChild(kpiCard({ icon: 'planejamento', label: 'Saldo previsto', value: k.saldoPrevisto, colorVar: k.saldoPrevisto >= 0 ? 'success' : 'danger', sub: 'Receitas previstas − despesas previstas' }));
    grid.appendChild(kpiCard({ icon: 'clock', label: 'Despesas em aberto', value: k.despesasEmAberto, colorVar: 'warning', sub: 'Ainda não pagas neste mês' }));
    grid.appendChild(kpiCard({ icon: 'cartao', label: 'Fatura dos cartões', value: k.faturaCartoes, colorVar: 'info', sub: `${Repo.cartoes().length} cartão(ões) ativo(s)` }));
    grid.appendChild(kpiCard({ icon: 'investimentos', label: 'Investimentos', value: k.investimentosTotal, colorVar: 'primary', sub: `${Repo.investimentos().length} aplicação(ões)` }));
    grid.appendChild(kpiCard({ icon: 'piggy', label: 'Economia do mês', value: k.economiaMes, colorVar: k.economiaMes >= 0 ? 'success' : 'danger', sub: 'Receitas pagas − despesas pagas' }));
    container.appendChild(grid);
  }

  function ultimosMeses(n, mesRef) {
    const arr = [];
    for (let i = n - 1; i >= 0; i--) arr.push(Utils.addMonthsToCompetencia(mesRef, -i));
    return arr;
  }

  function renderCharts(container, mes) {
    const chartsGrid = Utils.el('div', { class: 'charts-grid' });

    // Evolução financeira
    const c1 = Utils.el('div', { class: 'card' });
    c1.appendChild(Utils.el('div', { class: 'card-header' }, [Utils.el('div', { class: 'card-title' }, ['Evolução financeira', Utils.el('span', { class: 'card-title-sub' }, 'Receitas x despesas x saldo (últimos 6 meses)')])]));
    const wrap1 = Utils.el('div', { class: 'chart-wrap' });
    const canvas1 = Utils.el('canvas');
    wrap1.appendChild(canvas1); c1.appendChild(wrap1);
    chartsGrid.appendChild(c1);

    // Despesas por categoria
    const c2 = Utils.el('div', { class: 'card' });
    c2.appendChild(Utils.el('div', { class: 'card-header' }, [Utils.el('div', { class: 'card-title' }, ['Despesas por categoria', Utils.el('span', { class: 'card-title-sub' }, Utils.competenciaLabel(mes))])]));
    const wrap2 = Utils.el('div', { class: 'chart-wrap' });
    const canvas2 = Utils.el('canvas');
    wrap2.appendChild(canvas2); c2.appendChild(wrap2);
    chartsGrid.appendChild(c2);

    container.appendChild(chartsGrid);

    const chartsGrid3 = Utils.el('div', { class: 'charts-grid-3' });

    const c3 = Utils.el('div', { class: 'card' });
    c3.appendChild(Utils.el('div', { class: 'card-header' }, [Utils.el('div', { class: 'card-title' }, ['Orçado x Realizado', Utils.el('span', { class: 'card-title-sub' }, Utils.competenciaLabel(mes))])]));
    const wrap3 = Utils.el('div', { class: 'chart-wrap chart-sm' });
    const canvas3 = Utils.el('canvas');
    wrap3.appendChild(canvas3); c3.appendChild(wrap3);
    chartsGrid3.appendChild(c3);

    const c4 = Utils.el('div', { class: 'card' });
    c4.appendChild(Utils.el('div', { class: 'card-header' }, [Utils.el('div', { class: 'card-title' }, ['Evolução das despesas', Utils.el('span', { class: 'card-title-sub' }, 'Tendência dos últimos 6 meses')])]));
    const wrap4 = Utils.el('div', { class: 'chart-wrap chart-sm' });
    const canvas4 = Utils.el('canvas');
    wrap4.appendChild(canvas4); c4.appendChild(wrap4);
    chartsGrid3.appendChild(c4);

    container.appendChild(chartsGrid3);

    const c5 = Utils.el('div', { class: 'card' });
    c5.appendChild(Utils.el('div', { class: 'card-header' }, [Utils.el('div', { class: 'card-title' }, ['Gastos por cartão', Utils.el('span', { class: 'card-title-sub' }, Utils.competenciaLabel(mes))])]));
    const wrap5 = Utils.el('div', { class: 'chart-wrap chart-sm' });
    const canvas5 = Utils.el('canvas');
    wrap5.appendChild(canvas5); c5.appendChild(wrap5);
    container.appendChild(c5);

    destroyCharts();

    const textColor = cssVar('--text-muted');
    const gridColor = cssVar('--border');
    Chart.defaults.color = textColor;
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;

    // Chart 1: evolução
    const meses6 = ultimosMeses(6, mes);
    const receitasArr = meses6.map(m => Repo.lancamentos().filter(l => l.competencia === m && l.tipo === 'receita' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0));
    const despesasArr = meses6.map(m => Repo.lancamentos().filter(l => l.competencia === m && l.tipo === 'despesa' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0));
    const saldoArr = meses6.map((m, i) => receitasArr[i] - despesasArr[i]);
    charts.evolucao = new Chart(canvas1, {
      type: 'line',
      data: {
        labels: meses6.map(Utils.competenciaLabel),
        datasets: [
          { label: 'Receitas', data: receitasArr, borderColor: cssVar('--receita'), backgroundColor: cssVar('--receita') + '22', tension: .35, fill: true },
          { label: 'Despesas', data: despesasArr, borderColor: cssVar('--despesa'), backgroundColor: cssVar('--despesa') + '22', tension: .35, fill: true },
          { label: 'Saldo', data: saldoArr, borderColor: cssVar('--primary'), backgroundColor: 'transparent', borderDash: [5, 4], tension: .35 },
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } },
        scales: { x: { grid: { display: false } }, y: { grid: { color: gridColor }, ticks: { callback: (v) => 'R$ ' + v } } }
      }
    });

    // Chart 2: despesas por categoria
    const despesasPago = Repo.lancamentos().filter(l => l.competencia === mes && l.tipo === 'despesa' && l.status === 'pago');
    const porCat = Repo.totalPorCategoria(despesasPago, 'despesa');
    const catLabels = Object.keys(porCat);
    const palette = ['#4f5bff', '#f97316', '#16a34a', '#e11d48', '#0891b2', '#d97706', '#7c3aed', '#db2777', '#059669', '#64748b'];
    if (catLabels.length === 0) {
      wrap2.innerHTML = '';
      wrap2.appendChild(emptyMini('Sem despesas registradas neste mês'));
    } else {
      charts.categoria = new Chart(canvas2, {
        type: 'doughnut',
        data: { labels: catLabels, datasets: [{ data: Object.values(porCat), backgroundColor: palette, borderWidth: 2, borderColor: cssVar('--bg-elevated') }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'right', labels: { boxWidth: 10, usePointStyle: true, font: { size: 11 } } } } }
      });
    }

    // Chart 3: orçado x realizado
    const orcs = Repo.orcamentoPorCategoria(mes);
    if (orcs.length === 0) {
      wrap3.innerHTML = '';
      wrap3.appendChild(emptyMini('Nenhum orçamento definido para este mês'));
    } else {
      const labels = orcs.map(o => Repo.categoriaById(o.categoriaId)?.nome || '—');
      const previstos = orcs.map(o => Number(o.valorPrevisto));
      const realizados = orcs.map(o => Repo.realizadoPorCategoria(mes, o.categoriaId));
      charts.orcado = new Chart(canvas3, {
        type: 'bar',
        data: { labels, datasets: [
          { label: 'Previsto', data: previstos, backgroundColor: cssVar('--primary') + '55', borderRadius: 6 },
          { label: 'Realizado', data: realizados, backgroundColor: cssVar('--primary'), borderRadius: 6 },
        ]},
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 8 } } }, scales: { x: { grid: { display: false } }, y: { grid: { color: gridColor } } } }
      });
    }

    // Chart 4: evolução das despesas
    charts.evolDespesas = new Chart(canvas4, {
      type: 'bar',
      data: { labels: meses6.map(Utils.competenciaLabel), datasets: [{ label: 'Despesas', data: despesasArr, backgroundColor: cssVar('--despesa') + 'aa', borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { grid: { color: gridColor } } } }
    });

    // Chart 5: gastos por cartão
    const cartoesAtivos = Repo.cartoes();
    if (cartoesAtivos.length === 0) {
      wrap5.innerHTML = '';
      wrap5.appendChild(emptyMini('Nenhum cartão cadastrado'));
    } else {
      const labelsC = cartoesAtivos.map(c => c.nome);
      const valoresC = cartoesAtivos.map(c => Repo.faturaCartao(c.id, mes));
      const coresC = cartoesAtivos.map(c => c.cor || cssVar('--primary'));
      charts.cartoes = new Chart(canvas5, {
        type: 'bar',
        data: { labels: labelsC, datasets: [{ label: 'Gasto', data: valoresC, backgroundColor: coresC, borderRadius: 6 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { color: gridColor } }, y: { grid: { display: false } } } }
      });
    }
  }

  function emptyMini(text) {
    return Utils.el('div', { style: 'height:100%;display:flex;align-items:center;justify-content:center;color:var(--text-faint);font-size:12.5px;text-align:center;padding:0 20px' }, text);
  }

  function render() {
    const container = document.getElementById('view-dashboard');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Resumo executivo'),
      Utils.el('div', { class: 'page-desc' }, 'Sua vida financeira em um único lugar')
    ]));
    const actions = Utils.el('div', { class: 'page-actions' });
    const monthInput = Utils.el('input', { type: 'month', value: mesSelecionado });
    monthInput.addEventListener('change', (e) => { mesSelecionado = e.target.value || Utils.currentCompetencia(); render(); });
    actions.appendChild(monthInput);
    header.appendChild(actions);
    container.appendChild(header);

    renderKPIs(container, mesSelecionado);
    renderCharts(container, mesSelecionado);
  }

  return { render, get mesSelecionado() { return mesSelecionado; } };
})();
