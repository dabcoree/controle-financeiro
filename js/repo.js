/* Repositório de domínio: regras de negócio compartilhadas entre módulos.
   Mantém um cache em memória sincronizado com o IndexedDB para leituras rápidas. */
const Repo = (() => {
  const cache = {
    contas: [], cartoes: [], categorias: [], lancamentos: [], orcamentos: [], metas: [], investimentos: [], config: []
  };

  async function loadAll() {
    // Todas as tabelas ao mesmo tempo; só troca o que está na tela quando todas chegarem.
    const dados = await Promise.all(Storage.STORES.map(s => Storage.getAll(s)));
    Storage.STORES.forEach((s, i) => { cache[s] = dados[i]; });
  }

  function contas() { return cache.contas.filter(c => c.status !== 'inativo'); }
  function contasAll() { return cache.contas; }
  function cartoes() { return cache.cartoes.filter(c => c.status !== 'inativo'); }
  function cartoesAll() { return cache.cartoes; }
  function categorias() { return cache.categorias.filter(c => c.status !== 'inativo'); }
  function categoriasAll() { return cache.categorias; }
  function lancamentos() { return cache.lancamentos; }
  function orcamentos() { return cache.orcamentos; }
  function metas() { return cache.metas; }
  function investimentos() { return cache.investimentos; }

  function categoriaById(id) { return cache.categorias.find(c => c.id === id) || null; }
  function subcategoriaById(catId, subId) {
    const cat = categoriaById(catId);
    if (!cat) return null;
    return (cat.subcategorias || []).find(s => s.id === subId) || null;
  }
  function contaById(id) { return cache.contas.find(c => c.id === id) || null; }
  function cartaoById(id) { return cache.cartoes.find(c => c.id === id) || null; }

  // ---------- Contas ----------
  function saldoConta(contaId, ateData = null) {
    const conta = contaById(contaId);
    if (!conta) return 0;
    let saldo = Number(conta.saldoInicial) || 0;
    const hoje = Utils.todayISO();
    for (const l of cache.lancamentos) {
      if (ateData && l.data > ateData) continue;
      if (l.status !== 'pago' && l.tipo !== 'transferencia') continue;
      if (l.tipo === 'transferencia') {
        if (!ateData && l.data > hoje) continue; // agendada: só vale quando chegar o dia
        if (l.contaId === contaId) saldo -= Number(l.valor);
        if (l.contaDestinoId === contaId) saldo += Number(l.valor);
      } else if (l.contaId === contaId && l.formaPagamento !== 'credito') {
        if (l.tipo === 'receita') saldo += Number(l.valor);
        else if (l.tipo === 'despesa') saldo -= Number(l.valor);
      }
    }
    return saldo;
  }

  function saldoTotalContas() {
    return contas().reduce((sum, c) => sum + saldoConta(c.id), 0);
  }

  // ---------- Cartões ----------
  function cicloFaturaAtual(cartao, ref = new Date()) {
    const fechamento = Number(cartao.diaFechamento) || 1;
    const y = ref.getFullYear(), m = ref.getMonth(), d = ref.getDate();
    let compFatura;
    if (d > fechamento) {
      compFatura = Utils.dateToISO(new Date(y, m + 1, 1)).slice(0, 7);
    } else {
      compFatura = Utils.dateToISO(new Date(y, m, 1)).slice(0, 7);
    }
    return compFatura;
  }

  function competenciaFaturaParaData(cartao, isoData) {
    const [y, m, d] = isoData.split('-').map(Number);
    const fechamento = Number(cartao.diaFechamento) || 1;
    if (d > fechamento) {
      return Utils.addMonthsToCompetencia(`${y}-${String(m).padStart(2,'0')}`, 1);
    }
    return `${y}-${String(m).padStart(2,'0')}`;
  }

  function lancamentosCartao(cartaoId) {
    return cache.lancamentos.filter(l => l.cartaoId === cartaoId && l.tipo === 'despesa');
  }

  function faturaCartao(cartaoId, competencia) {
    return lancamentosCartao(cartaoId)
      .filter(l => l.competencia === competencia)
      .reduce((sum, l) => sum + Number(l.valor), 0);
  }

  function limiteUtilizadoCartao(cartaoId) {
    // soma de todas as parcelas futuras/abertas em aberto (não pagas) comprometidas no limite
    return lancamentosCartao(cartaoId)
      .filter(l => l.status !== 'pago')
      .reduce((sum, l) => sum + Number(l.valor), 0);
  }

  // ---------- Pagamento de fatura ----------
  // É uma transferência com cartaoId: tira o dinheiro da conta sem virar uma segunda despesa.
  // "competencia" é o mês da fatura e "data" é o dia em que foi paga.
  const cents = (v) => Math.round(Number(v) * 100);
  function ehPagamentoFatura(l) { return l.tipo === 'transferencia' && !!l.cartaoId; }

  function pagoNaFatura(cartaoId, competencia, lista = cache.lancamentos) {
    return lista.filter(l => ehPagamentoFatura(l) && l.cartaoId === cartaoId && l.competencia === competencia)
      .reduce((sum, l) => sum + cents(l.valor), 0);
  }
  function faturaEmAberto(cartaoId, competencia) {
    return Math.max(0, cents(faturaCartao(cartaoId, competencia)) - pagoNaFatura(cartaoId, competencia)) / 100;
  }
  function faturasEmAberto(cartaoId) {
    return [...new Set(lancamentosCartao(cartaoId).map(l => l.competencia))].sort()
      .map(competencia => ({ competencia, valor: faturaEmAberto(cartaoId, competencia) }))
      .filter(f => f.valor > 0);
  }

  // Compras da fatura cujo status precisa mudar para combinar com o que já foi pago nela.
  function comprasComStatusNovo(cartaoId, competencia, lista) {
    let resta = pagoNaFatura(cartaoId, competencia, lista);
    const ordem = (l) => `${l.status === 'pago' ? 0 : 1}${l.data}${l.criadoEm || ''}${l.id}`;
    return lista.filter(l => l.tipo === 'despesa' && l.cartaoId === cartaoId && l.competencia === competencia)
      .sort((a, b) => (ordem(a) < ordem(b) ? -1 : 1))
      .map(l => {
        const coberta = cents(l.valor) <= resta;
        if (coberta) resta -= cents(l.valor);
        const status = coberta ? 'pago' : 'pendente';
        return status === l.status ? null : { ...l, status };
      }).filter(Boolean);
  }

  // Grava lançamentos e, na mesma operação, acerta as compras das faturas que eles afetam.
  async function salvarLancamentos(itens) {
    const novos = new Map(itens.map(l => [l.id, { contaDestinoId: null, ...l }]));
    const faturas = new Set();
    [...novos.values(), ...cache.lancamentos.filter(l => novos.has(l.id))]
      .forEach(l => { if (l.cartaoId) faturas.add(`${l.cartaoId}|${l.competencia}`); });
    const lista = [...cache.lancamentos.filter(l => !novos.has(l.id)), ...novos.values()];
    for (const chave of faturas) {
      const [cartaoId, competencia] = chave.split('|');
      if (!pagoNaFatura(cartaoId, competencia, lista)) continue;
      comprasComStatusNovo(cartaoId, competencia, lista).forEach(l => novos.set(l.id, l));
    }
    return addMany('lancamentos', [...novos.values()]);
  }

  async function excluirLancamento(id) {
    const alvo = cache.lancamentos.find(l => l.id === id);
    await del('lancamentos', id);
    if (!alvo?.cartaoId) return;
    if (!ehPagamentoFatura(alvo) && !pagoNaFatura(alvo.cartaoId, alvo.competencia)) return;
    const mudou = comprasComStatusNovo(alvo.cartaoId, alvo.competencia, cache.lancamentos);
    if (mudou.length) await addMany('lancamentos', mudou.map(l => ({ contaDestinoId: null, ...l })));
  }

  async function pagarFatura({ id, cartaoId, competencia, contaId, data }) {
    const valor = faturaEmAberto(cartaoId, competencia);
    if (valor <= 0) throw new Error('Esta fatura não tem valor em aberto.');
    const pagamento = {
      id: id || Utils.uid('lanc'), tipo: 'transferencia',
      descricao: `Pagamento da fatura ${cartaoById(cartaoId)?.nome || ''} (${Utils.competenciaLabel(competencia)})`,
      valor, data, competencia, categoriaId: null, subcategoriaId: null, contaId, contaDestinoId: null,
      formaPagamento: 'transferencia', cartaoId, status: 'pago', fixoVariavel: null, observacao: '',
      parcelamentoId: null, parcelaAtual: null, parcelaTotal: null, parcelaValorTotalCompra: null, criadoEm: new Date().toISOString()
    };
    await salvarLancamentos([pagamento]);
    return pagamento;
  }

  function totalComprometidoProximosMeses(cartaoId, meses = 6) {
    const comp0 = Utils.currentCompetencia();
    const limite = Utils.addMonthsToCompetencia(comp0, meses);
    return lancamentosCartao(cartaoId)
      .filter(l => l.competencia >= comp0 && l.competencia <= limite)
      .reduce((sum, l) => sum + Number(l.valor), 0);
  }

  // ---------- Filtros / agregações ----------
  function filtrar({ start, end, tipo, categoriaId, contaId, cartaoId, status, competencia, search } = {}) {
    return cache.lancamentos.filter(l => {
      if (start && l.data < start) return false;
      if (end && l.data > end) return false;
      if (tipo && l.tipo !== tipo) return false;
      if (categoriaId && l.categoriaId !== categoriaId) return false;
      if (contaId && l.contaId !== contaId) return false;
      if (cartaoId && l.cartaoId !== cartaoId) return false;
      if (status && l.status !== status) return false;
      if (competencia && l.competencia !== competencia) return false;
      if (search) {
        const s = search.toLowerCase();
        const cat = categoriaById(l.categoriaId);
        const conta = contaById(l.contaId);
        const cartao = cartaoById(l.cartaoId);
        const hay = [l.descricao, cat?.nome, conta?.nome, cartao?.nome, l.observacao].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });
  }

  function totalPorTipo(lista, tipo) {
    return lista.filter(l => l.tipo === tipo).reduce((s, l) => s + Number(l.valor), 0);
  }

  function totalPorCategoria(lista, tipo = 'despesa') {
    const map = {};
    lista.filter(l => l.tipo === tipo).forEach(l => {
      const cat = categoriaById(l.categoriaId);
      const nome = cat ? cat.nome : 'Sem categoria';
      map[nome] = (map[nome] || 0) + Number(l.valor);
    });
    return map;
  }

  // ---------- Parcelamentos ----------
  function gerarParcelas({ descricao, valorTotal, parcelasTotal, dataCompra, categoriaId, subcategoriaId, contaId,
    formaPagamento, cartaoId, observacao, fixoVariavel, grupoId = Utils.uid('parc') }) {
    const valorParcela = Math.round((valorTotal / parcelasTotal) * 100) / 100;
    const resto = Math.round((valorTotal - valorParcela * parcelasTotal) * 100) / 100;
    const lista = [];
    for (let i = 1; i <= parcelasTotal; i++) {
      const dataParcela = Utils.addMonthsToISO(dataCompra, i - 1);
      let competencia;
      if (formaPagamento === 'credito' && cartaoId) {
        const cartao = cartaoById(cartaoId);
        competencia = cartao ? competenciaFaturaParaData(cartao, dataParcela) : Utils.competenciaFromISO(dataParcela);
      } else {
        competencia = Utils.competenciaFromISO(dataParcela);
      }
      lista.push({
        id: `${grupoId}_${i}`, // fixo por grupo: repetir o salvamento não duplica
        tipo: 'despesa',
        descricao: `${descricao} (${i}/${parcelasTotal})`,
        valor: i === parcelasTotal ? Math.round((valorParcela + resto) * 100) / 100 : valorParcela,
        data: dataParcela,
        competencia,
        categoriaId, subcategoriaId,
        contaId: formaPagamento === 'credito' ? null : contaId,
        formaPagamento,
        cartaoId: formaPagamento === 'credito' ? cartaoId : null,
        status: 'pendente',
        fixoVariavel: fixoVariavel || 'variavel',
        observacao: observacao || '',
        parcelamentoId: grupoId,
        parcelaAtual: i,
        parcelaTotal: parcelasTotal,
        parcelaValorTotalCompra: valorTotal,
        criadoEm: new Date().toISOString()
      });
    }
    return lista;
  }

  function parcelasDoGrupo(grupoId) {
    return cache.lancamentos.filter(l => l.parcelamentoId === grupoId).sort((a,b) => a.parcelaAtual - b.parcelaAtual);
  }

  // ---------- Orçamento ----------
  function orcamentoPorCategoria(competencia) {
    return cache.orcamentos.filter(o => o.competencia === competencia);
  }

  function realizadoPorCategoria(competencia, categoriaId) {
    return cache.lancamentos
      .filter(l => l.competencia === competencia && l.categoriaId === categoriaId && l.tipo === 'despesa')
      .reduce((s, l) => s + Number(l.valor), 0);
  }

  // ---------- Mutations (mantêm cache sincronizado) ----------
  async function add(store, item) {
    await Storage.put(store, item);
    const idx = cache[store].findIndex(i => i.id === item.id);
    if (idx >= 0) cache[store][idx] = item; else cache[store].push(item);
    return item;
  }
  async function addMany(store, items) {
    await Storage.putMany(store, items);
    items.forEach(item => {
      const idx = cache[store].findIndex(i => i.id === item.id);
      if (idx >= 0) cache[store][idx] = item; else cache[store].push(item);
    });
    return items;
  }
  async function update(store, item) { return add(store, item); }
  async function del(store, id) {
    await Storage.remove(store, id);
    cache[store] = cache[store].filter(i => i.id !== id);
  }
  async function delMany(store, ids) {
    await Storage.removeMany(store, ids);
    const set = new Set(ids);
    cache[store] = cache[store].filter(i => !set.has(i.id));
  }

  return {
    loadAll, cache,
    contas, contasAll, cartoes, cartoesAll, categorias, categoriasAll, lancamentos, orcamentos, metas, investimentos,
    categoriaById, subcategoriaById, contaById, cartaoById,
    saldoConta, saldoTotalContas,
    cicloFaturaAtual, competenciaFaturaParaData, faturaCartao, limiteUtilizadoCartao, totalComprometidoProximosMeses, lancamentosCartao,
    ehPagamentoFatura, faturaEmAberto, faturasEmAberto, pagarFatura, salvarLancamentos, excluirLancamento,
    filtrar, totalPorTipo, totalPorCategoria,
    gerarParcelas, parcelasDoGrupo,
    orcamentoPorCategoria, realizadoPorCategoria,
    add, addMany, update, del, delMany
  };
})();
