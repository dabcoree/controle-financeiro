// Abertura do aplicativo: carregamento, falta de conexão, link de senha vencido e tema.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { telas } from './navegador.mjs';

const ctx = telas({ test, before, after, assert });
const abre = async (resto) => { await ctx.nav.abrir(resto, { login: true }); return ctx.nav.naPagina; };

test('mostra "Carregando" enquanto busca os dados e busca tudo ao mesmo tempo', async () => {
  const p = await abre('?segura');
  const r = await p(async () => {
    const aviso = document.querySelector('.boot'); const antes = [!!aviso?.offsetParent || !!aviso?.getClientRects().length, !!aviso?.textContent.includes('Carregando'), !!document.querySelector('.nav-item')];
    __sim.soltar(); await T.ate(() => document.querySelector('.nav-item')); await T.dorme(50);
    return [...antes, !!document.querySelector('.boot')?.getClientRects().length, __sim.pico === Storage.STORES.length, Repo.lancamentos().length];
  });
  assert.deepEqual(r, [true, true, false, false, true, 13]);
  assert.deepEqual(ctx.nav.erros(), []);
});

for (const [caso, endereco] of [['ao ler o perfil', '?falhaEm=select:profiles'], ['ao ler os lançamentos', '?falhaEm=select:lancamentos'], ['ao renovar o acesso', '?semSessao']]) {
  test(`queda de conexão ${caso} não desloga: avisa e deixa tentar de novo`, async () => {
    const p = await abre(endereco);
    const r = await p(async () => {
      await T.ate(() => T.botao('Tentar de novo'), 2500);
      const antes = [!!document.querySelector('.auth-screen'), document.querySelector('.boot').textContent.includes('Seus dados continuam guardados')];
      __sim.failOn = null; __sim.semSessao = false; T.botao('Tentar de novo').click(); await T.ate(() => document.querySelector('.nav-item'));
      return [...antes, Repo.lancamentos().length, !!document.querySelector('.auth-screen')];
    });
    assert.deepEqual(r, [false, true, 13, false]);
    assert.deepEqual(ctx.nav.erros(), []);
  });
}

test('link de senha vencido explica o que fazer', async () => {
  const p = await abre('?deslogado#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid');
  const r = await p(async () => { await T.ate(() => document.querySelector('.auth-screen')); await T.dorme(100); return document.querySelector('.auth-screen').innerText; });
  assert.match(r, /link venceu ou já foi usado/);
  assert.match(r, /Esqueci minha senha/);
});

test('login normal não mostra aviso de link vencido', async () => {
  const p = await abre('?deslogado');
  assert.doesNotMatch(await p(async () => { await T.ate(() => document.querySelector('.auth-screen')); await T.dorme(100); return document.querySelector('.auth-screen').innerText; }), /venceu/);
});

test('o tema automático continua automático e o escuro já vale durante o carregamento', async () => {
  await ctx.nav.abrir();
  const recarrega = async () => { await ctx.nav.cdp('Page.reload'); await new Promise(x => setTimeout(x, 300)); await ctx.nav.pronta(); };
  await recarrega();
  const auto = await ctx.nav.naPagina(async () => { await T.ate(() => document.querySelector('.nav-item')); const t = localStorage.getItem('cf_theme'); localStorage.setItem('cf_theme', 'dark'); return [t, document.documentElement.getAttribute('data-theme'), !!document.querySelector('#theme-toggle svg')]; });
  assert.deepEqual(auto, ['auto', null, true]);
  await ctx.nav.cdp('Page.navigate', { url: (await ctx.nav.naPagina(() => location.origin)) + '/?segura' });
  await new Promise(x => setTimeout(x, 300)); await ctx.nav.pronta();
  assert.deepEqual(await ctx.nav.naPagina(() => [document.documentElement.getAttribute('data-theme'), !!document.querySelector('.nav-item')]), ['dark', false]);
});
