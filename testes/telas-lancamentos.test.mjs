// Fluxos no navegador, com banco simulado. Rodar: node --test "testes/*.test.mjs"
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { telas, novaDespesa } from './navegador.mjs';

const ctx = telas({ test, before, after, assert });
const { tela } = ctx;

tela('filtro muda a lista em Receitas e em Despesas', async (p) => {
  const r = await p(async () => {
    await T.vai('lancamentos');
    const conta = async (vista, valor) => {
      await T.vai(vista); const antes = T.linhas(vista).length;
      const sel = [...document.querySelectorAll(`#view-${vista} select`)].find(s => s.options[0].text === 'Todas as categorias');
      sel.value = valor; sel.dispatchEvent(new Event('change')); const depois = T.linhas(vista).length;
      sel.value = ''; sel.dispatchEvent(new Event('change')); return [antes, depois, T.linhas(vista).length];
    };
    return [await conta('receitas', 'ext'), await conta('despesas', 'ali')];
  });
  assert.deepEqual(r, [[6, 3, 6], [7, 3, 7]]);
});

tela('pesquisa, mês e atalhos funcionam em Despesas', async (p) => {
  const r = await p(async () => {
    await T.vai('lancamentos'); await T.vai('despesas'); const v = document.getElementById('view-despesas'); const out = [];
    const busca = v.querySelector('input[type=text]'); busca.value = 'mercado'; busca.dispatchEvent(new Event('input')); await T.dorme(400); out.push(T.linhas('despesas').length);
    busca.value = ''; busca.dispatchEvent(new Event('input')); await T.dorme(400);
    T.botao('‹', v).click(); out.push(T.linhas('despesas').length);
    T.botao('Todos', v).click(); out.push(T.linhas('despesas').length); return out;
  });
  assert.deepEqual(r, [3, 2, 7]);
});

tela('clicar duas vezes em Salvar grava um lançamento só', async (p) => {
  const n = await p(`async () => { const antes = __sim.DB.lancamentos.length; await (${novaDespesa})('Duplo', '10');
    const b = T.botao('Salvar lançamento'); b.click(); b.click(); await T.dorme(90); b.click(); await T.dorme(400); return __sim.DB.lancamentos.length - antes; }`);
  assert.equal(n, 1);
});

tela('lançamento sem internet: avisa, mantém o que foi digitado e salva depois', async (p) => {
  const r = await p(`async () => { const antes = __sim.DB.lancamentos.length; await (${novaDespesa})('Sem rede', '1.250'); __sim.fail = true;
    T.botao('Salvar lançamento').click(); await T.ate(() => T.aviso()); const a = [T.aviso().includes('conexão'), T.campo('Descrição').value];
    __sim.fail = false; T.botao('Salvar lançamento').click(); await T.dorme(400); return [...a, __sim.DB.lancamentos.length - antes, __sim.DB.lancamentos.at(-1).valor]; }`);
  assert.deepEqual(r, [true, 'Sem rede', 1, 1250]);
});

tela('se a internet cai depois de gravar, tentar de novo não duplica', async (p) => {
  const r = await p(`async (parcelar) => { const out = []; for (const parcelar of [false, true]) { const antes = __sim.DB.lancamentos.length; await (${novaDespesa})('Queda', '90');
    if (parcelar) { document.querySelector('.modal .switch input').click(); T.poe('Número de parcelas', '3'); }
    __sim.gravaMasFalha = true; T.botao('Salvar lançamento').click(); await T.dorme(300); __sim.gravaMasFalha = false;
    T.botao('Salvar lançamento').click(); await T.dorme(500); out.push(__sim.DB.lancamentos.length - antes); } return out; }`);
  assert.deepEqual(r, [1, 3]);
});

tela('excluir sem internet avisa e não some da tela', async (p) => {
  const r = await p(async () => {
    await T.vai('lancamentos'); const antes = T.linhas('lancamentos').length; __sim.fail = true;
    document.querySelector('#view-lancamentos tbody [title=Excluir]').click(); document.getElementById('confirm-ok').click(); await T.dorme(300);
    return [T.aviso().includes('conexão'), T.linhas('lancamentos').length === antes];
  });
  assert.deepEqual(r, [true, true]);
});

tela('transferência futura aparece como agendada e não muda o saldo', async (p) => {
  const r = await p(async () => {
    const antes = Repo.saldoTotalContas(), c1 = Repo.saldoConta('c1'); await T.vai('lancamentos'); T.botao('Transferência entre contas').click();
    T.poe('Descrição', 'Guardar'); T.poe('Valor', '200'); T.poe('Data', '2027-01-10'); T.poe('Conta de origem', 'c1'); T.poe('Conta de destino', 'c2');
    T.botao('Salvar lançamento').click(); await T.dorme(400);
    return [Repo.saldoTotalContas() - antes, Repo.saldoConta('c1') - c1, T.linhas('lancamentos').some(x => x.includes('Guardar') && x.includes('Agendada'))];
  });
  assert.deepEqual(r, [0, 0, true]);
});

tela('lançar "fatura" como despesa avisa que contaria duas vezes', async (p) => {
  const r = await p(`async () => { const antes = __sim.DB.lancamentos.length; await (${novaDespesa})('Pagamento fatura cartão', '500'); T.botao('Salvar lançamento').click(); await T.dorme(150);
    const aviso = [...document.querySelectorAll('.modal')].some(m => m.innerText.includes('duas vezes')); document.getElementById('confirm-cancel').click(); await T.dorme(300); return [aviso, __sim.DB.lancamentos.length - antes, !!T.modal()]; }`);
  assert.deepEqual(r, [true, 0, true]);
});
