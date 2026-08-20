/* Módulo de Insights: análises automáticas sobre os dados cadastrados */
const Insights = (() => {

  function render() {
    const container = document.getElementById('view-insights');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Insights'),
      Utils.el('div', { class: 'page-desc' }, 'Análises automáticas geradas a partir dos seus dados reais')
    ]));
    container.appendChild(header);

    const insights = gerarInsights();
    const card = Utils.el('div', { class: 'card' });
    if (!insights.length) {
      const es = Utils.el('div', { class: 'empty-state' });
      es.innerHTML = Icons.insights;
      es.appendChild(Utils.el('h4', {}, 'Dados insuficientes para gerar insights'));
      es.appendChild(Utils.el('p', {}, 'Cadastre mais lançamentos para que possamos identificar padrões nos seus gastos.'));
      card.appendChild(es);
    } else {
      const list = Utils.el('div', { class: 'stack-16' });
      insights.forEach(i => {
        const item = Utils.el('div', { class: 'insight-item' });
        const icon = Utils.el('div', { class: 'insight-icon', style: i.color ? `background:var(--${i.color}-soft);color:var(--${i.color})` : '' });
        icon.innerHTML = Icons[i.icon] || Icons.insights;
        item.appendChild(icon);
        const text = Utils.el('div', { class: 'insight-text' });
        text.innerHTML = i.html;
        item.appendChild(text);
        list.appendChild(item);
      });
      card.appendChild(list);
    }
    container.appendChild(card);
  }

  function fmt(v) { return Utils.formatMoney(v); }

  function gerarInsights() {
    const insights = [];
    const compAtual = Utils.currentCompetencia();
    const compAnterior = Utils.addMonthsToCompetencia(compAtual, -1);

    const despesasMesAtual = Repo.lancamentos().filter(l => l.competencia === compAtual && l.tipo === 'despesa' && l.status === 'pago');
    const despesasMesAnterior = Repo.lancamentos().filter(l => l.competencia === compAnterior && l.tipo === 'despesa' && l.status === 'pago');

    if (!despesasMesAtual.length) {
      return insights;
    }

    // Categoria que mais consumiu dinheiro
    const porCat = Repo.totalPorCategoria(despesasMesAtual, 'despesa');
    const totalDespesas = Object.values(porCat).reduce((a, b) => a + b, 0);
    const catOrdenadas = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
    if (catOrdenadas.length) {
      const [nomeCat, valorCat] = catOrdenadas[0];
      const pct = totalDespesas ? (valorCat / totalDespesas) * 100 : 0;
      insights.push({ icon: 'categoria', color: 'primary', html: `<b>${Utils.escapeHtml(nomeCat)}</b> é sua maior categoria de gastos este mês, representando <b>${pct.toFixed(0)}%</b> das suas despesas (${fmt(valorCat)}).` });
    }

    // Comparação com mês anterior (geral)
    const totalAnterior = despesasMesAnterior.reduce((s, l) => s + Number(l.valor), 0);
    if (totalAnterior > 0) {
      const variacao = ((totalDespesas - totalAnterior) / totalAnterior) * 100;
      const dir = variacao >= 0 ? 'aumentaram' : 'diminuíram';
      insights.push({ icon: variacao >= 0 ? 'arrowUp' : 'arrowDown', color: variacao >= 0 ? 'danger' : 'success', html: `Seus gastos totais <b>${dir} ${Math.abs(variacao).toFixed(0)}%</b> em relação ao mês anterior (${fmt(totalAnterior)} → ${fmt(totalDespesas)}).` });
    }

    // Comparação por categoria (maior variação)
    const porCatAnterior = Repo.totalPorCategoria(despesasMesAnterior, 'despesa');
    let maiorAumento = null;
    Object.entries(porCat).forEach(([nome, valor]) => {
      const anterior = porCatAnterior[nome] || 0;
      if (anterior > 0) {
        const variacao = ((valor - anterior) / anterior) * 100;
        if (!maiorAumento || Math.abs(variacao) > Math.abs(maiorAumento.variacao)) maiorAumento = { nome, variacao };
      }
    });
    if (maiorAumento && Math.abs(maiorAumento.variacao) >= 5) {
      const dir = maiorAumento.variacao >= 0 ? 'aumentaram' : 'diminuíram';
      insights.push({ icon: maiorAumento.variacao >= 0 ? 'arrowUp' : 'arrowDown', color: maiorAumento.variacao >= 0 ? 'danger' : 'success', html: `Seus gastos com <b>${Utils.escapeHtml(maiorAumento.nome)}</b> ${dir} <b>${Math.abs(maiorAumento.variacao).toFixed(0)}%</b> em relação ao mês anterior.` });
    }

    // Maior despesa do mês
    const maiorDespesa = [...despesasMesAtual].sort((a, b) => Number(b.valor) - Number(a.valor))[0];
    if (maiorDespesa) {
      insights.push({ icon: 'despesa', color: 'warning', html: `Sua maior despesa este mês foi <b>${Utils.escapeHtml(maiorDespesa.descricao)}</b>, no valor de <b>${fmt(maiorDespesa.valor)}</b> (${Utils.formatDateBR(maiorDespesa.data)}).` });
    }

    // Despesas recorrentes (fixas)
    const fixas = despesasMesAtual.filter(l => l.fixoVariavel === 'fixo');
    if (fixas.length) {
      const totalFixas = fixas.reduce((s, l) => s + Number(l.valor), 0);
      const pctFixas = totalDespesas ? (totalFixas / totalDespesas) * 100 : 0;
      insights.push({ icon: 'clock', color: 'info', html: `Você tem <b>${fixas.length} despesa(s) fixa(s)</b> este mês, totalizando ${fmt(totalFixas)} (<b>${pctFixas.toFixed(0)}%</b> das despesas).` });
    }

    // Cartão com maior utilização
    const cartoes = Repo.cartoes();
    if (cartoes.length) {
      const usos = cartoes.map(c => ({ c, pct: c.limite > 0 ? (Repo.limiteUtilizadoCartao(c.id) / Number(c.limite)) * 100 : 0 })).sort((a, b) => b.pct - a.pct);
      const top = usos[0];
      if (top && top.pct > 0) {
        insights.push({ icon: 'cartao', color: top.pct > 80 ? 'danger' : 'info', html: `O cartão <b>${Utils.escapeHtml(top.c.nome)}</b> está com <b>${top.pct.toFixed(0)}%</b> do limite utilizado.${top.pct > 80 ? ' Fique atento para não estourar o limite.' : ''}` });
      }
    }

    // Mês com maior gasto (últimos 12 meses)
    const meses12 = []; for (let i = 11; i >= 0; i--) meses12.push(Utils.addMonthsToCompetencia(compAtual, -i));
    const gastosPorMes = meses12.map(m => ({ m, total: Repo.lancamentos().filter(l => l.competencia === m && l.tipo === 'despesa' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0) }));
    const maiorMes = [...gastosPorMes].sort((a, b) => b.total - a.total)[0];
    if (maiorMes && maiorMes.total > 0) {
      insights.push({ icon: 'calendario', color: 'primary', html: `<b>${Utils.escapeHtml(Utils.competenciaLabel(maiorMes.m))}</b> foi o mês com maior gasto nos últimos 12 meses: <b>${fmt(maiorMes.total)}</b>.` });
    }

    // Evolução da capacidade de economia
    const economiaPorMes = meses12.map(m => {
      const r = Repo.lancamentos().filter(l => l.competencia === m && l.tipo === 'receita' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0);
      const d = Repo.lancamentos().filter(l => l.competencia === m && l.tipo === 'despesa' && l.status === 'pago').reduce((s, l) => s + Number(l.valor), 0);
      return r - d;
    }).filter((v, idx) => gastosPorMes[idx] && (v !== 0));
    if (economiaPorMes.length >= 2) {
      const metade = Math.floor(economiaPorMes.length / 2);
      const mediaAntiga = economiaPorMes.slice(0, metade).reduce((a, b) => a + b, 0) / metade;
      const mediaRecente = economiaPorMes.slice(metade).reduce((a, b) => a + b, 0) / (economiaPorMes.length - metade);
      if (mediaAntiga !== 0) {
        const variacao = ((mediaRecente - mediaAntiga) / Math.abs(mediaAntiga)) * 100;
        const dir = variacao >= 0 ? 'melhorando' : 'piorando';
        insights.push({ icon: 'piggy', color: variacao >= 0 ? 'success' : 'danger', html: `Sua capacidade de economia está <b>${dir}</b> ao longo do tempo (${variacao >= 0 ? '+' : ''}${variacao.toFixed(0)}% na comparação de períodos).` });
      }
    }

    // Despesas em aberto
    const emAberto = Repo.lancamentos().filter(l => l.tipo === 'despesa' && l.status === 'pendente' && l.competencia === compAtual);
    if (emAberto.length) {
      const totalAberto = emAberto.reduce((s, l) => s + Number(l.valor), 0);
      insights.push({ icon: 'alertTriangle', color: 'warning', html: `Você tem <b>${emAberto.length} despesa(s) pendente(s)</b> este mês, totalizando <b>${fmt(totalAberto)}</b>.` });
    }

    return insights;
  }

  return { render };
})();
