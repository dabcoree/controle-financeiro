/* Banco simulado para os testes: dados fictícios, em memória. Substitui js/vendor/supabase.js.
   Controles em window.__sim: fail, failOn ('upsert:lancamentos'), gravaMasFalha, lat, maxRows.
   No endereço, para valer desde a abertura: ?segura (nada responde até __sim.soltar()), ?falhaEm=select:profiles, ?semSessao (renovar o acesso falha), ?deslogado. */
(() => {
  // Data fixa, para os testes darem o mesmo resultado em qualquer dia.
  const RealDate = Date;
  const base = new RealDate(2026, 11, 23, 12).getTime() - RealDate.now();
  window.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + base); }
    static now() { return RealDate.now() + base; }
  };

  const param = (p) => location.search.includes(p);
  const DB = { contas: [], cartoes: [], categorias: [], lancamentos: [], orcamentos: [], metas: [], investimentos: [],
    profiles: [{ id: 'u1', email: 'teste@exemplo.test', nome: 'Usuário Teste', role: 'admin', approved: true, created_at: '2026-01-01' }] };
  const endereco = new URLSearchParams(location.search);
  const S = window.__sim = { DB, fail: false, failOn: endereco.get('falhaEm'), semSessao: param('semSessao'), gravaMasFalha: false, lat: 60, emCurso: 0, pico: 0, maxRows: 1000, log: [], senhas: [] };
  const solto = param('segura') ? new Promise(r => { S.soltar = r; }) : null;
  const DATAS = { metas: ['data_limite'], lancamentos: ['data'], investimentos: ['data'] };
  const erro = (m) => ({ data: null, error: { message: m } });

  function from(t) {
    const st = { op: 'select', f: [], ordem: null, faixa: null, um: false, x: null };
    const b = {
      select() { return b; },
      order(k) { st.ordem = k; return b; },
      range(a, z) { st.faixa = [a, z]; return b; },
      eq(k, v) { st.f.push(r => r[k] === v); return b; },
      in(k, v) { st.f.push(r => v.includes(r[k])); return b; },
      not() { return b; },
      maybeSingle() { st.um = true; return b; },
      upsert(x) { st.op = 'upsert'; st.x = [].concat(x); return b; },
      update(x) { st.op = 'update'; st.x = x; return b; },
      delete() { st.op = 'delete'; return b; },
      then(ok, no) { return executar(t, st).then(ok, no); }
    };
    return b;
  }

  async function executar(t, st) {
    S.pico = Math.max(S.pico, ++S.emCurso);
    await solto; await new Promise(r => setTimeout(r, S.lat));
    S.emCurso--;
    S.log.push(`${st.op}:${t}`);
    if (S.fail || S.failOn === `${st.op}:${t}`) return erro('TypeError: Failed to fetch');
    const casa = r => st.f.every(f => f(r));
    if (st.op === 'upsert') {
      // Como no PostgREST: num lote, coluna que falta em uma linha vira NULL.
      const colunas = [...new Set(st.x.flatMap(Object.keys))];
      for (const r of st.x) for (const d of DATAS[t] || []) if (r[d] === '') return erro('invalid input syntax for type date: ""');
      for (const r of st.x) {
        const linha = Object.fromEntries(colunas.map(c => [c, r[c] ?? null]));
        const i = DB[t].findIndex(z => z.id === r.id);
        if (i >= 0) DB[t][i] = { ...DB[t][i], ...linha }; else DB[t].push(linha);
      }
      return S.gravaMasFalha ? erro('TypeError: Failed to fetch') : { data: null, error: null };
    }
    if (st.op === 'update') { DB[t].filter(casa).forEach(r => Object.assign(r, st.x)); return { data: null, error: null }; }
    if (st.op === 'delete') { DB[t] = DB[t].filter(r => !casa(r)); return { data: null, error: null }; }
    let linhas = DB[t].filter(casa);
    if (st.ordem) linhas = [...linhas].sort((a, z) => (a[st.ordem] < z[st.ordem] ? -1 : 1));
    if (st.faixa) linhas = linhas.slice(st.faixa[0], st.faixa[1] + 1);
    linhas = linhas.slice(0, S.maxRows).map(r => ({ ...r }));
    return { data: st.um ? (linhas[0] || null) : linhas, error: null };
  }

  const user = { id: 'u1', email: 'teste@exemplo.test', user_metadata: { nome: 'Usuário Teste' } };
  const sess = { user, access_token: 'x' };
  let sessao = param('deslogado') ? null : sess;
  const ouvintes = [];
  window.supabase = { createClient() {
    // Como no supabase-js: lê o link de recuperação, limpa o endereço e avisa quem estiver ouvindo.
    let pronto = Promise.resolve();
    if (/type=recovery/.test(location.hash)) {
      history.replaceState(null, '', location.pathname + location.search);
      sessao = sess;
      pronto = new Promise(r => setTimeout(() => { ouvintes.forEach(f => f('PASSWORD_RECOVERY', sess)); r(); }, 0));
    }
    return { from, auth: {
      getSession: async () => { await pronto; if (S.semSessao) return { data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } }; return { data: { session: sessao } }; },
      onAuthStateChange(f) { ouvintes.push(f); return {}; },
      signOut: async () => { sessao = null; },
      signInWithPassword: async () => ({ data: { session: null }, error: new Error('Invalid login credentials') }),
      updateUser: async (x) => { S.senhas.push(x.password.length); return { error: null }; },
      signUp: async () => ({ data: {}, error: null }),
      resetPasswordForEmail: async () => ({ error: null })
    } };
  } };

  const cat = (id, nome, tipo) => DB.categorias.push({ id, nome, tipo, status: 'ativo', subcategorias: [] });
  cat('sal', 'Salário', 'receita'); cat('ext', 'Renda extra', 'receita');
  cat('cas', 'Casa', 'despesa'); cat('ali', 'Alimentação', 'despesa'); cat('laz', 'Lazer', 'despesa');
  DB.contas.push(
    { id: 'c1', nome: 'Conta Exemplo', instituicao: 'Banco A', tipo: 'corrente', saldo_inicial: 2000, status: 'ativo', cor: '#4f5bff' },
    { id: 'c2', nome: 'Reserva Exemplo', instituicao: 'Banco B', tipo: 'poupanca', saldo_inicial: 5000, status: 'ativo', cor: '#16a34a' });
  DB.cartoes.push({ id: 'k1', nome: 'Cartão Exemplo', banco: 'Banco A', limite: 5000, dia_fechamento: 10, dia_vencimento: 17, cor: '#7c3aed', status: 'ativo' });
  let n = 0;
  const lanc = (tipo, descricao, valor, data, categoria, status, x = {}) => DB.lancamentos.push({
    id: `l${++n}`, tipo, descricao, valor, data, competencia: data.slice(0, 7), categoria_id: categoria, subcategoria_id: null,
    conta_id: 'c1', conta_destino_id: null, forma_pagamento: 'debito', cartao_id: null, status, fixo_variavel: 'variavel', observacao: '',
    parcelamento_id: null, parcela_atual: null, parcela_total: null, parcela_valor_total_compra: null, criado_em: `${data}T00:00:00Z`, ...x });
  for (const m of ['2026-10', '2026-11', '2026-12']) {
    lanc('receita', 'Salário fictício', 6000, `${m}-05`, 'sal', 'pago');
    lanc('receita', 'Venda fictícia', 300, `${m}-08`, 'ext', 'pago');
    lanc('despesa', 'Moradia fictícia', 1500, `${m}-10`, 'cas', 'pago');
    lanc('despesa', 'Mercado fictício', 800, `${m}-12`, 'ali', 'pago');
  }
  lanc('despesa', 'Compra no cartão fictícia', 500, '2026-12-05', 'laz', 'pendente', { forma_pagamento: 'credito', cartao_id: 'k1', conta_id: null });
})();
