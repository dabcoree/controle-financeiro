/* Geração de dados de demonstração para a primeira execução */
const Seed = (() => {

  function categoriasPadrao() {
    const cat = (nome, tipo, subs) => ({
      id: Utils.uid('cat'), nome, tipo, status: 'ativo',
      subcategorias: subs.map(s => ({ id: Utils.uid('sub'), nome: s, status: 'ativo' }))
    });
    return [
      cat('Casa', 'despesa', ['Aluguel', 'Energia', 'Água', 'Internet', 'Condomínio', 'Manutenção']),
      cat('Alimentação', 'despesa', ['Mercado', 'Restaurante', 'Delivery']),
      cat('Transporte', 'despesa', ['Combustível', 'Uber', 'Estacionamento', 'Manutenção', 'Seguro']),
      cat('Saúde', 'despesa', ['Plano de saúde', 'Farmácia', 'Consultas']),
      cat('Educação', 'despesa', ['Cursos', 'Livros', 'Mensalidade']),
      cat('Lazer', 'despesa', ['Cinema', 'Viagens', 'Bares']),
      cat('Compras', 'despesa', ['Roupas', 'Eletrônicos', 'Casa']),
      cat('Assinaturas', 'despesa', ['Streaming', 'Softwares']),
      cat('Investimentos', 'despesa', ['Aportes']),
      cat('Outros', 'despesa', ['Diversos']),
      cat('Salário', 'receita', ['Salário fixo', '13º salário']),
      cat('Renda Extra', 'receita', ['Freelance', 'Vendas']),
    ];
  }

  async function seedIfEmpty() {
    const contasExistentes = await Storage.getAll('contas');
    const jaTemDados = contasExistentes.length > 0 || (await Storage.getAll('lancamentos')).length > 0;
    const config = await Storage.getAll('config');
    const flag = config.find(c => c.id === 'demoSeeded');
    if (jaTemDados || flag) return false;

    const categorias = categoriasPadrao();
    await Storage.putMany('categorias', categorias);

    const catByName = (n) => categorias.find(c => c.nome === n);
    const subByName = (cat, n) => (cat.subcategorias || []).find(s => s.nome === n);

    const contas = [
      { id: Utils.uid('conta'), nome: 'Conta Corrente', instituicao: 'Banco do Brasil', tipo: 'corrente', saldoInicial: 3500, status: 'ativo', cor: '#2563eb' },
      { id: Utils.uid('conta'), nome: 'Poupança', instituicao: 'Caixa', tipo: 'poupanca', saldoInicial: 8500, status: 'ativo', cor: '#059669' },
      { id: Utils.uid('conta'), nome: 'Carteira', instituicao: '-', tipo: 'carteira', saldoInicial: 200, status: 'ativo', cor: '#d97706' },
      { id: Utils.uid('conta'), nome: 'Conta Digital', instituicao: 'Nubank', tipo: 'digital', saldoInicial: 1200, status: 'ativo', cor: '#7c3aed' },
    ];
    await Storage.putMany('contas', contas);
    const contaCorrente = contas[0];
    const contaDigital = contas[3];

    const cartoes = [
      { id: Utils.uid('cartao'), nome: 'Cartão Nubank', banco: 'Nubank', limite: 5000, diaFechamento: 25, diaVencimento: 5, cor: '#7c3aed', status: 'ativo' },
      { id: Utils.uid('cartao'), nome: 'Cartão Inter', banco: 'Inter', limite: 3000, diaFechamento: 10, diaVencimento: 17, cor: '#f97316', status: 'ativo' },
    ];
    await Storage.putMany('cartoes', cartoes);
    const cartaoNu = cartoes[0];
    const cartaoInter = cartoes[1];

    const hoje = new Date();
    const compAtual = Utils.currentCompetencia();
    const lanc = [];

    function addLanc(obj) {
      lanc.push({
        id: Utils.uid('lanc'),
        subcategoriaId: null, cartaoId: null, contaId: null, observacao: '',
        fixoVariavel: 'variavel', status: 'pago',
        criadoEm: new Date().toISOString(),
        ...obj
      });
    }

    // Receitas dos últimos 3 meses
    for (let i = 2; i >= 0; i--) {
      const comp = Utils.addMonthsToCompetencia(compAtual, -i);
      const data = `${comp}-05`;
      const catSalario = catByName('Salário');
      addLanc({ tipo: 'receita', descricao: 'Salário', valor: 6500, data, competencia: comp,
        categoriaId: catSalario.id, subcategoriaId: subByName(catSalario, 'Salário fixo')?.id,
        contaId: contaCorrente.id, formaPagamento: 'transferencia', status: 'pago', fixoVariavel: 'fixo' });
      if (i === 1) {
        const catExtra = catByName('Renda Extra');
        addLanc({ tipo: 'receita', descricao: 'Freelance de design', valor: 850, data: `${comp}-15`, competencia: comp,
          categoriaId: catExtra.id, subcategoriaId: subByName(catExtra, 'Freelance')?.id,
          contaId: contaDigital.id, formaPagamento: 'pix', status: 'pago', fixoVariavel: 'variavel' });
      }
    }

    // Despesas fixas mensais (últimos 3 meses)
    const catCasa = catByName('Casa');
    const catAlim = catByName('Alimentação');
    const catTransp = catByName('Transporte');
    const catAssin = catByName('Assinaturas');
    const catLazer = catByName('Lazer');

    for (let i = 2; i >= 0; i--) {
      const comp = Utils.addMonthsToCompetencia(compAtual, -i);
      addLanc({ tipo: 'despesa', descricao: 'Aluguel', valor: 1800, data: `${comp}-10`, competencia: comp,
        categoriaId: catCasa.id, subcategoriaId: subByName(catCasa, 'Aluguel')?.id,
        contaId: contaCorrente.id, formaPagamento: 'transferencia', status: i === 0 ? 'pendente' : 'pago', fixoVariavel: 'fixo' });
      addLanc({ tipo: 'despesa', descricao: 'Energia elétrica', valor: 220 + Math.random() * 40, data: `${comp}-12`, competencia: comp,
        categoriaId: catCasa.id, subcategoriaId: subByName(catCasa, 'Energia')?.id,
        contaId: contaCorrente.id, formaPagamento: 'debito', status: 'pago', fixoVariavel: 'fixo' });
      addLanc({ tipo: 'despesa', descricao: 'Internet', valor: 120, data: `${comp}-08`, competencia: comp,
        categoriaId: catCasa.id, subcategoriaId: subByName(catCasa, 'Internet')?.id,
        contaId: contaCorrente.id, formaPagamento: 'debito', status: 'pago', fixoVariavel: 'fixo' });
      addLanc({ tipo: 'despesa', descricao: 'Mercado', valor: 550 + Math.random() * 150, data: `${comp}-06`, competencia: comp,
        categoriaId: catAlim.id, subcategoriaId: subByName(catAlim, 'Mercado')?.id,
        contaId: contaCorrente.id, formaPagamento: 'debito', status: 'pago', fixoVariavel: 'variavel' });
      addLanc({ tipo: 'despesa', descricao: 'Combustível', valor: 280 + Math.random() * 60, data: `${comp}-14`,
        competencia: Repo.competenciaFaturaParaData(cartaoInter, `${comp}-14`),
        categoriaId: catTransp.id, subcategoriaId: subByName(catTransp, 'Combustível')?.id,
        cartaoId: cartaoInter.id, formaPagamento: 'credito', status: 'pago', fixoVariavel: 'variavel' });
      addLanc({ tipo: 'despesa', descricao: 'Streaming (Netflix)', valor: 44.90, data: `${comp}-18`, competencia: comp,
        categoriaId: catAssin.id, subcategoriaId: subByName(catAssin, 'Streaming')?.id,
        cartaoId: cartaoNu.id, formaPagamento: 'credito', status: 'pago', fixoVariavel: 'fixo' });
      addLanc({ tipo: 'despesa', descricao: 'Lazer - Cinema', valor: 90, data: `${comp}-20`, competencia: comp,
        categoriaId: catLazer.id, subcategoriaId: subByName(catLazer, 'Cinema')?.id,
        cartaoId: cartaoNu.id, formaPagamento: 'credito', status: 'pago', fixoVariavel: 'variavel' });
    }
    lanc.forEach(l => { l.competencia = l.competencia; });
    await Storage.putMany('lancamentos', lanc);

    // Parcelamento de exemplo: Notebook em 12x no cartão Nubank
    const catCompras = catByName('Compras');
    const dataCompra = Utils.dateToISO(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 15));
    const grupoId = Utils.uid('parc');
    const parcelas = [];
    const valorParcela = 300;
    for (let i = 1; i <= 12; i++) {
      const dataParcela = Utils.addMonthsToISO(dataCompra, i - 1);
      const compParcela = Utils.competenciaFromISO(dataParcela);
      parcelas.push({
        id: Utils.uid('lanc'), tipo: 'despesa', descricao: `Notebook Dell (${i}/12)`, valor: valorParcela,
        data: dataParcela, competencia: compParcela,
        categoriaId: catCompras.id, subcategoriaId: subByName(catCompras, 'Eletrônicos')?.id,
        contaId: null, formaPagamento: 'credito', cartaoId: cartaoNu.id,
        status: compParcela < compAtual ? 'pago' : (compParcela === compAtual ? 'pendente' : 'pendente'),
        fixoVariavel: 'variavel', observacao: '', parcelamentoId: grupoId,
        parcelaAtual: i, parcelaTotal: 12, parcelaValorTotalCompra: 3600, criadoEm: new Date().toISOString()
      });
    }
    await Storage.putMany('lancamentos', parcelas);

    // Metas
    const metas = [
      { id: Utils.uid('meta'), nome: 'Reserva de emergência', valorObjetivo: 20000, valorAtual: 8500,
        dataLimite: Utils.dateToISO(new Date(hoje.getFullYear() + 1, 0, 1)), categoria: 'Reserva', observacao: 'Meta de 6 meses de despesas fixas' },
      { id: Utils.uid('meta'), nome: 'Viagem de férias', valorObjetivo: 6000, valorAtual: 1800,
        dataLimite: Utils.dateToISO(new Date(hoje.getFullYear(), 11, 1)), categoria: 'Lazer', observacao: '' },
    ];
    await Storage.putMany('metas', metas);

    // Investimentos
    const investimentos = [
      { id: Utils.uid('inv'), nome: 'Tesouro Selic 2029', tipo: 'renda_fixa', instituicao: 'Tesouro Direto',
        valorInvestido: 5000, valorAtual: 5380, data: Utils.dateToISO(new Date(hoje.getFullYear(), hoje.getMonth() - 6, 1)), rentabilidade: 7.6 },
      { id: Utils.uid('inv'), nome: 'Reserva CDB 110%', tipo: 'reserva', instituicao: 'Banco Inter',
        valorInvestido: 8500, valorAtual: 8500, data: Utils.dateToISO(new Date(hoje.getFullYear(), hoje.getMonth() - 3, 1)), rentabilidade: 0 },
      { id: Utils.uid('inv'), nome: 'Ações ITSA4', tipo: 'acoes', instituicao: 'XP Investimentos',
        valorInvestido: 2000, valorAtual: 2260, data: Utils.dateToISO(new Date(hoje.getFullYear(), hoje.getMonth() - 4, 1)), rentabilidade: 13 },
    ];
    await Storage.putMany('investimentos', investimentos);

    // Orçamento (planejamento) do mês atual
    const orcamentos = [
      { id: Utils.uid('orc'), competencia: compAtual, categoriaId: catAlim.id, valorPrevisto: 1000 },
      { id: Utils.uid('orc'), competencia: compAtual, categoriaId: catTransp.id, valorPrevisto: 500 },
      { id: Utils.uid('orc'), competencia: compAtual, categoriaId: catLazer.id, valorPrevisto: 300 },
      { id: Utils.uid('orc'), competencia: compAtual, categoriaId: catCompras.id, valorPrevisto: 500 },
      { id: Utils.uid('orc'), competencia: compAtual, categoriaId: catCasa.id, valorPrevisto: 2200 },
    ];
    await Storage.putMany('orcamentos', orcamentos);

    await Storage.put('config', { id: 'demoSeeded', value: true });
    return true;
  }

  async function limparDadosDemo() {
    await Storage.wipeAll();
    await Storage.put('config', { id: 'demoSeeded', value: true });
  }

  return { seedIfEmpty, limparDadosDemo };
})();
