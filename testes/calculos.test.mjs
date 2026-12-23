// Regras de cálculo e gravação, sem navegador. Rodar: node --test "testes/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = process.env.APP_DIR || fileURLToPath(new URL('..', import.meta.url));
const DESLOCA = new Date(2026, 11, 23, 12).getTime() - Date.now();
class DataFixa extends Date { constructor(...a) { if (a.length) super(...a); else super(Date.now() + DESLOCA); } }

function carregar(...arquivos) {
  const gravados = [];
  const ctx = vm.createContext({ console, Date: DataFixa, document: {}, localStorage: {} });
  ctx.Storage = { STORES: [], put: async (s, x) => { gravados.push([x]); }, putMany: async (s, x) => { gravados.push(x); },
    remove: async () => {}, removeMany: async () => {} };
  for (const [arq, nome] of arquivos) vm.runInContext(`${readFileSync(join(RAIZ, 'js', arq), 'utf8')};globalThis.${nome}=${nome};`, ctx);
  return { ...ctx, ctx, gravados };
}
const { Utils } = carregar(['utils.js', 'Utils']);

for (const [digitado, valor] of [
  ['1.250', 1250], ['10.000', 10000], ['1.250.000', 1250000], ['1.250,50', 1250.5], ['1250,50', 1250.5], ['1250.50', 1250.5],
  ['R$ 1.250', 1250], ['R$ 99,90', 99.9], ['1,250.50', 1250.5], ['12.5', 12.5], ['0.125', 0.125], ['-1.250', -1250], ['-50', -50],
  ['1.25.000', 0], ['', 0], ['abc', 0]
]) test(`digitar "${digitado}" vale ${valor}`, () => assert.equal(Utils.parseMoneyInput(digitado), valor));

const L = (o) => ({ status: 'pago', data: '2026-12-01', competencia: '2026-12', formaPagamento: 'debito', contaId: 'a', cartaoId: null,
  criadoEm: '2026-12-01T00:00:00Z', ...o });
const compra = (id, valor, o = {}) => L({ id, tipo: 'despesa', valor, status: 'pendente', formaPagamento: 'credito', contaId: null, cartaoId: 'k', ...o });
function cenario(lancamentos) {
  const m = carregar(['utils.js', 'Utils'], ['repo.js', 'Repo']);
  m.Repo.cache.contas = [{ id: 'a', saldoInicial: 1000, status: 'ativo' }, { id: 'b', saldoInicial: 0, status: 'ativo' }];
  m.Repo.cache.cartoes = [{ id: 'k', nome: 'Cartão', limite: 1000, diaFechamento: 10, status: 'ativo' }];
  m.Repo.cache.lancamentos = lancamentos;
  return m;
}
const pagar = (R, o = {}) => R.pagarFatura({ cartaoId: 'k', competencia: '2026-12', contaId: 'a', data: '2026-12-17', ...o });
const status = (R) => Object.fromEntries(R.lancamentos().filter(l => l.tipo === 'despesa').map(l => [l.id, l.status]));

test('transferência com data futura não muda o saldo de hoje', () => {
  const { Repo } = cenario([L({ id: 't', tipo: 'transferencia', valor: 300, contaDestinoId: 'b', data: '2027-01-10' })]);
  assert.deepEqual([Repo.saldoConta('a'), Repo.saldoConta('b')], [1000, 0]);
});
test('transferência de hoje ou passada muda as duas contas', () => {
  const { Repo } = cenario([L({ id: 't', tipo: 'transferencia', valor: 300, contaDestinoId: 'b', data: '2026-12-23' })]);
  assert.deepEqual([Repo.saldoConta('a'), Repo.saldoConta('b')], [700, 300]);
});
test('pagar a fatura tira o dinheiro da conta', async () => {
  const { Repo } = cenario([compra('x', 400)]);
  assert.equal(Repo.saldoTotalContas(), 1000);
  await pagar(Repo);
  assert.equal(Repo.saldoTotalContas(), 600);
});
test('compra no cartão mais pagamento da fatura contam uma vez como despesa', async () => {
  const { Repo } = cenario([compra('x', 400)]);
  await pagar(Repo);
  assert.equal(Repo.totalPorTipo(Repo.lancamentos(), 'despesa'), 400);
});
test('pagar a fatura libera o limite e fecha a fatura, só do mês pago', async () => {
  const { Repo } = cenario([compra('x', 400), compra('y', 100, { competencia: '2027-01' })]);
  await pagar(Repo);
  assert.equal(Repo.limiteUtilizadoCartao('k'), 100);
  assert.equal(Repo.faturaEmAberto('k', '2026-12'), 0);
  assert.equal(JSON.stringify(Repo.faturasEmAberto('k')), JSON.stringify([{ competencia: '2027-01', valor: 100 }]));
});
test('pagamento e compras pagas são gravados juntos, em uma só operação', async () => {
  const { Repo, gravados } = cenario([compra('x', 400), compra('z', 50)]);
  await pagar(Repo);
  assert.equal(gravados.length, 1);
  assert.equal(gravados[0].length, 3);
});
test('fatura sem nada em aberto não pode ser paga de novo', async () => {
  const { Repo } = cenario([compra('x', 400)]);
  await pagar(Repo);
  await assert.rejects(pagar(Repo));
  assert.equal(Repo.saldoTotalContas(), 600);
});
test('compra lançada depois do pagamento fica em aberto e só ela', async () => {
  const { Repo } = cenario([compra('x', 400)]);
  await pagar(Repo);
  await Repo.salvarLancamentos([compra('n', 80, { data: '2026-11-30' })]);
  assert.deepEqual(status(Repo), { x: 'pago', n: 'pendente' });
  assert.equal(Repo.faturaEmAberto('k', '2026-12'), 80);
});
test('excluir o pagamento reabre a fatura e devolve o saldo', async () => {
  const { Repo } = cenario([compra('x', 400)]);
  const p = await pagar(Repo);
  await Repo.excluirLancamento(p.id);
  assert.deepEqual(status(Repo), { x: 'pendente' });
  assert.equal(Repo.saldoTotalContas(), 1000);
  assert.equal(Repo.faturaEmAberto('k', '2026-12'), 400);
});
test('lançamento sem cartão é salvo sem tocar em mais nada', async () => {
  const { Repo, gravados } = cenario([compra('x', 400, { status: 'pago' })]);
  await Repo.salvarLancamentos([L({ id: 'd', tipo: 'despesa', valor: 10 })]);
  assert.equal(gravados[0].length, 1);
  assert.deepEqual(status(Repo), { x: 'pago', d: 'pago' });
});

// ---------- Restaurar backup ----------
function bancoFalso(tabelas, maxRows = 1000) {
  const db = structuredClone(tabelas); const f = { falhaEm: null };
  const from = (t) => {
    const st = { op: 'select', filtros: [], ordem: null, faixa: null };
    const b = { select: () => b, not: () => b, eq: (k, v) => (st.filtros.push(r => r[k] === v), b), in: (k, v) => (st.filtros.push(r => v.includes(r[k])), b),
      order: (k) => (st.ordem = k, b), range: (a, z) => (st.faixa = [a, z], b), upsert: (x) => (st.op = 'upsert', st.x = [].concat(x), b), delete: () => (st.op = 'delete', b),
      then: (ok) => ok((() => {
        if (f.falhaEm === `${st.op}:${t}`) return { data: null, error: { message: 'Failed to fetch' } };
        const casa = r => st.filtros.every(g => g(r));
        if (st.op === 'upsert') { st.x.forEach(r => { const i = db[t].findIndex(z => z.id === r.id); if (i >= 0) db[t][i] = { ...db[t][i], ...r }; else db[t].push(r); }); return { error: null }; }
        if (st.op === 'delete') { db[t] = db[t].filter(r => !casa(r)); return { error: null }; }
        let l = db[t].filter(casa); if (st.ordem) l = [...l].sort((a, z) => a[st.ordem] < z[st.ordem] ? -1 : 1);
        if (st.faixa) l = l.slice(st.faixa[0], st.faixa[1] + 1);
        return { data: l.slice(0, maxRows), error: null };
      })()) };
    return b;
  };
  const { ctx } = carregar();
  ctx.sb = { from }; delete ctx.Storage;
  vm.runInContext(`${readFileSync(join(RAIZ, 'js', 'storage.js'), 'utf8')};globalThis.Storage=Storage;`, ctx);
  return { db, f, Storage: ctx.Storage };
}
const vazio = { contas: [], cartoes: [], categorias: [], lancamentos: [], orcamentos: [], metas: [], investimentos: [] };
const linhas = (p, n) => Array.from({ length: n }, (_, i) => ({ id: `${p}${String(i).padStart(5, '0')}`, valor: i }));
const ids = (l) => l.map(x => x.id).sort();

for (const falha of ['upsert:categorias', 'upsert:lancamentos', 'delete:lancamentos'])
  test(`restauração interrompida em ${falha} não perde nenhum dado atual`, async () => {
    const { db, f, Storage } = bancoFalso({ ...vazio, contas: linhas('c', 2), categorias: linhas('g', 3), lancamentos: linhas('l', 40) });
    f.falhaEm = falha;
    await assert.rejects(Storage.importAll({ contas: linhas('n', 1), categorias: linhas('m', 1), lancamentos: linhas('b', 5) }));
    for (const x of ids(linhas('l', 40))) assert.ok(db.lancamentos.some(l => l.id === x), `sumiu ${x}`);
    assert.ok(ids(linhas('g', 3)).every(x => db.categorias.some(l => l.id === x)));
  });
test('restauração completa deixa exatamente o que está no arquivo', async () => {
  const { db, Storage } = bancoFalso({ ...vazio, contas: linhas('c', 2), lancamentos: linhas('l', 40) });
  await Storage.importAll({ contas: linhas('n', 1), lancamentos: [...linhas('l', 3), ...linhas('b', 5)] });
  assert.deepEqual(ids(db.contas), ids(linhas('n', 1)));
  assert.deepEqual(ids(db.lancamentos), ids([...linhas('l', 3), ...linhas('b', 5)]));
});
test('arquivo com linha sem identificação é recusado antes de gravar', async () => {
  const { db, Storage } = bancoFalso({ ...vazio, lancamentos: linhas('l', 4) });
  await assert.rejects(Storage.importAll({ contas: linhas('n', 1), lancamentos: [{ valor: 1 }] }));
  assert.equal(db.contas.length, 0);
  assert.equal(db.lancamentos.length, 4);
});
test('lê e exporta mais de 1.000 registros', async () => {
  const { Storage } = bancoFalso({ ...vazio, lancamentos: linhas('l', 2345) });
  assert.equal((await Storage.exportAll()).lancamentos.length, 2345);
});

for (const [total, n, esperado] of [[100, 3, [33.33, 33.33, 33.34]], [0.1, 3, [0.03, 0.03, 0.04]], [1000, 7, [142.86, 142.86, 142.86, 142.86, 142.86, 142.86, 142.84]]])
  test(`dividir ${total} em ${n} parcelas dá centavos exatos`, () => {
    const { Repo } = carregar(['utils.js', 'Utils'], ['repo.js', 'Repo']);
    assert.equal(JSON.stringify(Repo.gerarParcelas({ descricao: 'x', valorTotal: total, parcelasTotal: n, dataCompra: '2026-12-01', formaPagamento: 'debito', contaId: 'a' }).map(l => l.valor)), JSON.stringify(esperado));
  });
