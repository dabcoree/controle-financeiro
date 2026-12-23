// Serve o aplicativo com o banco simulado e controla um Edge/Chrome sem interface. Sem dependências.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = process.env.APP_DIR || fileURLToPath(new URL('..', import.meta.url));
const SIM = fileURLToPath(new URL('./banco-simulado.js', import.meta.url));
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const BROWSER = [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
export const espera = ms => new Promise(r => setTimeout(r, ms));

// Funções disponíveis dentro da página durante os testes.
const AJUDA = `(() => {
  const vis = e => e && e.offsetParent !== null;
  window.T = {
    dorme: ms => new Promise(r => setTimeout(r, ms)),
    async ate(f, ms = 4000) { const t = performance.now(); for (;;) { let v; try { v = f(); } catch {} if (v) return v; if (performance.now() - t > ms) throw new Error('não aconteceu a tempo: ' + f); await T.dorme(20); } },
    botao(txt, raiz = document) { const b = [...raiz.querySelectorAll('button')].filter(x => vis(x) && x.textContent.trim() === txt).pop(); if (!b) throw new Error('botão não encontrado: ' + txt); return b; },
    campo(rotulo) { const w = [...document.querySelectorAll('.modal .form-field, .auth-screen .form-field')].find(x => vis(x) && x.querySelector('label')?.textContent === rotulo); if (!w) throw new Error('campo não encontrado: ' + rotulo); return w.querySelector('input,select,textarea'); },
    poe(rotulo, v) { const c = T.campo(rotulo); c.value = v; c.dispatchEvent(new Event('change', { bubbles: true })); },
    async vai(rota) { App.navigate(rota); await T.dorme(30); },
    aviso() { return [...document.querySelectorAll('.toast-msg')].map(x => x.textContent).join(' | '); },
    modal() { return document.querySelector('.modal-overlay.show .modal'); },
    linhas(vista) { return [...document.querySelectorAll('#view-' + vista + ' tbody tr')].map(x => x.innerText); }
  };
})()`;

export async function abrirNavegador() {
  const servidor = createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const arq = p === '/js/vendor/supabase.js' ? SIM : join(RAIZ, normalize(p === '/' ? '/index.html' : p));
    if (!existsSync(arq)) { res.writeHead(p === '/favicon.ico' ? 204 : 404); return res.end(); }
    res.writeHead(200, { 'content-type': TIPOS[extname(arq)] || 'text/plain', 'cache-control': 'no-store' });
    res.end(readFileSync(arq));
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${servidor.address().port}/`;

  const perfil = mkdtempSync(join(tmpdir(), 'fc-teste-'));
  const porta = 9800 + Math.floor(Math.random() * 150);
  const proc = spawn(BROWSER, ['--headless=new', `--remote-debugging-port=${porta}`, `--user-data-dir=${perfil}`,
    '--no-first-run', '--disable-gpu', '--lang=pt-BR', 'about:blank'], { stdio: 'ignore' });
  let alvo;
  for (let k = 0; k < 80 && !alvo; k++) {
    await espera(250);
    try { alvo = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(t => t.type === 'page'); } catch {}
  }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let id = 0; const pend = new Map(); let erros = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id) { pend.get(m.id)?.(m.result ?? m); pend.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') erros.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };
  const cdp = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded', () => ${AJUDA})` });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

  const naPagina = async (f, ...args) => {
    const r = await cdp('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    cdp, naPagina, erros: () => erros,
    async abrir(resto = '', { login = false } = {}) {
      await cdp('Page.navigate', { url: 'about:blank' });
      await espera(50);
      erros = [];
      await cdp('Page.navigate', { url: url + resto });
      await this.pronta();
      await naPagina(() => { localStorage.clear(); });
      if (!login) await naPagina(() => T.ate(() => document.querySelector('.nav-item')));
    },
    // Espera a página do aplicativo (não a about:blank) terminar de carregar.
    async pronta() {
      for (let k = 0; k < 200; k++) {
        if (await naPagina(() => location.protocol === 'http:' && document.readyState === 'complete' && !!window.T).catch(() => false)) return;
        await espera(25);
      }
      throw new Error('a página não carregou');
    },
    async fechar() {
      ws.close(); proc.kill(); servidor.close(); await espera(600);
      try { rmSync(perfil, { recursive: true, force: true }); } catch {}
    }
  };
}

// Um navegador por arquivo de teste; cada teste abre o aplicativo do zero.
export function telas({ test, before, after, assert }) {
  const ctx = {};
  before(async () => { ctx.nav = await abrirNavegador(); });
  after(async () => { await ctx.nav.fechar(); });
  ctx.tela = (nome, f) => test(nome, async () => { await ctx.nav.abrir(); await f(ctx.nav.naPagina); assert.deepEqual(ctx.nav.erros(), []); });
  return ctx;
}

export const novaDespesa = `async (desc, valor) => {
  await T.vai('lancamentos'); T.botao('Novo lançamento', document.getElementById('view-lancamentos')).click();
  T.poe('Descrição', desc); T.poe('Valor', valor); T.poe('Categoria', 'ali'); T.poe('Conta', 'c1'); }`;
