// Fluxos no navegador, com banco simulado. Rodar: node --test "testes/*.test.mjs"
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { telas } from './navegador.mjs';

const ctx = telas({ test, before, after, assert });
const { tela } = ctx;

for (const [rota, novo, salvar, campos, tabela] of [
  ['metas', 'Nova meta', 'Salvar meta', { 'Nome da meta': 'M', 'Valor objetivo': '100', 'Data limite': '2027-05-01' }, 'metas'],
  ['contas', 'Nova conta', 'Salvar conta', { 'Nome da conta': 'C' }, 'contas'],
  ['cartoes', 'Novo cartão', 'Salvar cartão', { 'Nome do cartão': 'K', 'Limite total': '100' }, 'cartoes'],
  ['categorias', 'Nova categoria', 'Salvar categoria', { 'Nome da categoria': 'G' }, 'categorias'],
  ['investimentos', 'Novo investimento', 'Salvar investimento', { 'Nome do investimento': 'I', 'Valor investido': '100' }, 'investimentos'],
  ['planejamento', 'Definir orçamento', 'Salvar orçamento', { 'Categoria de despesa': 'ali', 'Valor previsto': '100' }, 'orcamentos']
]) tela(`${rota}: duplo clique grava um só, e sem internet avisa e mantém o formulário`, async (p) => {
  const r = await p(async (rota, novo, salvar, campos, tabela) => {
    const antes = __sim.DB[tabela].length; await T.vai(rota); T.botao(novo, document.getElementById('view-' + rota)).click();
    for (const [c, v] of Object.entries(campos)) T.poe(c, v);
    __sim.fail = true; T.botao(salvar).click(); await T.ate(() => T.aviso()); await T.dorme(250);
    const semNet = [T.aviso().includes('conexão'), !!T.modal(), __sim.DB[tabela].length - antes, T.botao(salvar).disabled];
    __sim.fail = false; const b = T.botao(salvar); b.click(); b.click(); await T.dorme(500);
    return [semNet, __sim.DB[tabela].length - antes, !!T.modal()];
  }, rota, novo, salvar, campos, tabela);
  assert.deepEqual(r, [[true, true, 0, false], 1, false]);
});

tela('meta sem prazo é salva', async (p) => {
  const r = await p(async () => {
    await T.vai('metas'); T.botao('Nova meta', document.getElementById('view-metas')).click(); T.poe('Nome da meta', 'Reserva'); T.poe('Valor objetivo', '5.000');
    T.botao('Salvar meta').click(); await T.dorme(400); return [__sim.DB.metas.map(m => [m.nome, m.valor_objetivo, m.data_limite]), document.getElementById('view-metas').innerText.includes('Sem prazo definido')];
  });
  assert.deepEqual(r, [[['Reserva', 5000, null]], true]);
});

tela('cartão: comprar, pagar a fatura e desfazer o pagamento', async (p) => {
  const r = await p(async () => {
    const s0 = Repo.saldoTotalContas(), out = []; await T.vai('lancamentos'); T.botao('Novo lançamento', document.getElementById('view-lancamentos')).click();
    T.poe('Descrição', 'Tênis'); T.poe('Valor', '250'); T.poe('Categoria', 'laz'); T.poe('Forma de pagamento', 'credito'); T.poe('Cartão de crédito', 'k1'); T.poe('Data', '2026-12-08');
    out.push(document.querySelector('.modal').innerText.includes('Pagar fatura')); T.botao('Salvar lançamento').click(); await T.dorme(400);
    out.push(__sim.DB.lancamentos.at(-1).status, Repo.saldoTotalContas() - s0);
    await T.vai('cartoes'); T.botao('Pagar fatura').click(); T.poe('Conta', 'c1'); const b = T.botao('Confirmar pagamento'); b.click(); b.click(); await T.dorme(400);
    out.push(Repo.saldoTotalContas() - s0, document.getElementById('view-cartoes').innerText.includes('Jan/2027 · paga'), Repo.limiteUtilizadoCartao('k1'), Repo.totalPorTipo(Repo.filtrar({ competencia: '2026-12' }), 'despesa'));
    await T.vai('lancamentos'); const l = [...document.querySelectorAll('#view-lancamentos tbody tr')].find(x => x.innerText.includes('Pagamento da fatura'));
    out.push(l.innerText.includes('Conta Exemplo → Cartão Exemplo')); l.querySelector('[title=Excluir]').click(); document.getElementById('confirm-ok').click(); await T.dorme(400);
    out.push(Repo.saldoTotalContas() - s0, Repo.faturaEmAberto('k1', '2026-12')); return out;
  });
  assert.deepEqual(r, [true, 'pendente', 0, -750, false, 0, 3050, true, 0, 750]);
});

tela('editar o pagamento da fatura abre a tela de pagamento, com data e conta', async (p) => {
  const r = await p(async () => {
    await T.vai('cartoes'); T.botao('Pagar fatura').click(); T.poe('Conta', 'c1'); T.botao('Confirmar pagamento').click(); await T.dorme(400);
    await T.vai('lancamentos'); const l = [...document.querySelectorAll('#view-lancamentos tbody tr')].find(x => x.innerText.includes('Pagamento da fatura'));
    const dup = !!l.querySelector('[title=Duplicar]'); l.querySelector('[title=Editar]').click(); T.poe('Conta', 'c2'); T.poe('Data do pagamento', '2026-12-20'); T.botao('Salvar alterações').click(); await T.dorme(400);
    const x = __sim.DB.lancamentos.filter(z => z.tipo === 'transferencia'); return [dup, x.length, x[0].conta_id, x[0].data, x[0].valor];
  });
  assert.deepEqual(r, [false, 1, 'c2', '2026-12-20', 500]);
});

tela('pagamento da fatura não aceita data futura', async (p) => {
  const r = await p(async () => {
    await T.vai('cartoes'); T.botao('Pagar fatura').click(); T.poe('Conta', 'c1'); T.poe('Data do pagamento', '2027-01-05'); T.botao('Confirmar pagamento').click(); await T.dorme(300);
    return [__sim.DB.lancamentos.filter(z => z.tipo === 'transferencia').length, !!T.modal()];
  });
  assert.deepEqual(r, [0, true]);
});

const restaurar = `async (dados) => { await T.vai('configuracoes'); const i = document.querySelector('#view-configuracoes input[type=file]'); const dt = new DataTransfer();
  dt.items.add(new File([JSON.stringify(dados)], 'b.json')); i.files = dt.files; i.dispatchEvent(new Event('change')); await T.ate(() => document.getElementById('confirm-ok')); }`;
tela('restaurar backup: se cai no meio não perde nada, se completa fica igual ao arquivo', async (p) => {
  const r = await p(`async () => { const arq = await Storage.exportAll(); arq.lancamentos = arq.lancamentos.slice(0, 5); const antes = __sim.DB.lancamentos.length, out = [];
    window.baixados = 0; HTMLAnchorElement.prototype.click = function () { if (this.download) baixados++; };
    await (${restaurar})(arq); out.push(document.querySelector('.modal-sm').innerText.includes('5 lançamentos')); __sim.failOn = 'upsert:lancamentos'; document.getElementById('confirm-ok').click();
    await T.ate(() => T.aviso().includes('conexão'), 6000); out.push(__sim.DB.lancamentos.length === antes, baixados); __sim.failOn = null;
    await (${restaurar})(arq); document.getElementById('confirm-ok').click(); await T.ate(() => T.aviso().includes('restaurado com sucesso'), 6000); out.push(__sim.DB.lancamentos.length); return out; }`);
  assert.deepEqual(r, [true, true, 1, 5]);
});

test('link de recuperação fica na tela de nova senha até salvar, mesmo recarregando', async () => {
  await ctx.nav.abrir('#access_token=x&type=recovery', { login: true });
  const r = await ctx.nav.naPagina(async () => { await T.dorme(600); return [document.querySelector('.auth-screen')?.innerText.includes('Defina sua nova senha'), !!document.querySelector('.nav-item')]; });
  assert.deepEqual(r, [true, false]);
  await ctx.nav.cdp('Page.reload'); await new Promise(x => setTimeout(x, 300)); await ctx.nav.pronta(); await new Promise(x => setTimeout(x, 400));
  const s = await ctx.nav.naPagina(async () => {
    const out = [document.querySelector('.auth-screen')?.innerText.includes('Defina sua nova senha')]; T.campo('Nova senha').value = 'segredo1'; T.campo('Confirmar nova senha').value = 'segredo1';
    T.botao('Salvar nova senha').click(); await T.ate(() => document.querySelector('.nav-item')); return [...out, __sim.senhas.length, !!document.querySelector('.auth-screen'), sessionStorage.length];
  });
  assert.deepEqual(s, [true, 1, false, 0]);
});

tela('trocar o tema redesenha os gráficos com as cores novas', async (p) => {
  const r = await p(async () => {
    const ver = () => { const c = Chart.getChart(document.querySelector('#view-dashboard canvas')); const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
      return { serie: c.data.datasets[1].borderColor === v('--despesa'), grade: c.options.scales.y.grid.color === v('--border'), texto: Chart.defaults.color === v('--text-muted'), cor: v('--border') }; };
    const a = ver(); document.getElementById('theme-toggle').click(); await T.dorme(100); const b = ver(); return [a.grade, b.serie, b.grade, b.texto, a.cor !== b.cor];
  });
  assert.deepEqual(r, [true, true, true, true, true]);
});

tela('o cartão mostra quando a fatura do mês está paga', async (p) => {
  const r = await p(async () => {
    __sim.DB.lancamentos.at(-1).competencia = Repo.cicloFaturaAtual(Repo.cartoes()[0]); await Repo.loadAll(); await T.vai('cartoes');
    const texto = () => document.getElementById('view-cartoes').innerText.includes('Jan/2027 · paga'); const antes = texto();
    T.botao('Pagar fatura').click(); T.poe('Conta', 'c1'); T.botao('Confirmar pagamento').click(); await T.dorme(400); return [antes, texto()];
  });
  assert.deepEqual(r, [false, true]);
});
