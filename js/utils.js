/* Utilitários gerais: formatação BR, datas, ids, toasts, helpers de DOM */
const Utils = (() => {

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function formatMoney(value) {
    const n = Number(value) || 0;
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function parseMoneyInput(str) {
    if (typeof str === 'number') return str;
    if (!str) return 0;
    // aceita "1.250", "1.250,50", "1250,50", "1250.50" e "1,250.50"
    let s = String(str).trim();
    s = s.replace(/[R$\s]/g, '');
    if (s.includes(',')) {
      const decimalComPonto = s.lastIndexOf('.') > s.lastIndexOf(',');
      s = decimalComPonto ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
    } else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, ''); // só pontos de milhar
    } else if (s.split('.').length > 2) {
      return 0; // "1.25.000" é ambíguo: melhor pedir de novo do que adivinhar
    }
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  }

  function formatDateBR(isoDate) {
    if (!isoDate) return '';
    const [y, m, d] = isoDate.split('-');
    if (!y || !m || !d) return isoDate;
    return `${d}/${m}/${y}`;
  }

  function todayISO() {
    const d = new Date();
    return dateToISO(d);
  }

  function dateToISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function competenciaFromISO(isoDate) {
    if (!isoDate) return '';
    return isoDate.slice(0, 7); // YYYY-MM
  }

  function competenciaLabel(comp) {
    if (!comp) return '';
    const [y, m] = comp.split('-');
    const meses = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    const idx = parseInt(m, 10) - 1;
    return `${meses[idx] || m}/${y}`;
  }

  function monthName(m) {
    const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    return meses[m] || '';
  }

  function addMonthsToCompetencia(comp, n) {
    let [y, m] = comp.split('-').map(Number);
    m += n;
    while (m > 12) { m -= 12; y += 1; }
    while (m < 1) { m += 12; y -= 1; }
    return `${y}-${String(m).padStart(2, '0')}`;
  }

  function addMonthsToISO(iso, n) {
    let [y, m, d] = iso.split('-').map(Number);
    m += n;
    while (m > 12) { m -= 12; y += 1; }
    while (m < 1) { m += 12; y -= 1; }
    // clamp day to last day of month
    const lastDay = new Date(y, m, 0).getDate();
    const day = Math.min(d, lastDay);
    return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  function currentCompetencia() {
    return competenciaFromISO(todayISO());
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') node.className = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined) node.setAttribute(k, v);
    }
    (Array.isArray(children) ? children : [children]).forEach(c => {
      if (c === null || c === undefined) return;
      if (typeof c === 'string') node.appendChild(document.createTextNode(c));
      else node.appendChild(c);
    });
    return node;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
    const t = el('div', { class: `toast toast-${type}` }, [
      el('span', { class: 'toast-icon' }, icons[type] || icons.info),
      el('span', { class: 'toast-msg' }, message)
    ]);
    container.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 300);
    }, 3500);
  }

  function confirmDialog(message, title = 'Confirmar ação') {
    return new Promise((resolve) => {
      const overlay = el('div', { class: 'modal-overlay show' });
      const box = el('div', { class: 'modal modal-sm' }, [
        el('div', { class: 'modal-header' }, [el('h3', {}, title)]),
        el('div', { class: 'modal-body' }, [el('p', {}, message)]),
        el('div', { class: 'modal-footer' }, [
          el('button', { class: 'btn btn-ghost', id: 'confirm-cancel' }, 'Cancelar'),
          el('button', { class: 'btn btn-danger', id: 'confirm-ok' }, 'Confirmar')
        ])
      ]);
      overlay.appendChild(box);
      document.body.appendChild(overlay);
      overlay.querySelector('#confirm-cancel').addEventListener('click', () => { overlay.remove(); resolve(false); });
      overlay.querySelector('#confirm-ok').addEventListener('click', () => { overlay.remove(); resolve(true); });
      overlay.addEventListener('click', (e) => { if (e.target === overlay) { overlay.remove(); resolve(false); } });
    });
  }

  function mensagemDeErro(err) {
    const semConexao = navigator.onLine === false || /failed to fetch|networkerror|load failed|fetch failed/i.test(err?.message || '');
    return semConexao
      ? 'Sem conexão com a internet. Nada mudou na tela: tente de novo quando a conexão voltar.'
      : 'Não foi possível concluir. Tente de novo em instantes.';
  }

  /* Executa uma gravação: trava o botão enquanto ela acontece (duplo clique não repete) e avisa se falhar.
     A ação devolve false quando a validação não passou. Depois de um sucesso o botão continua travado,
     porque o formulário está fechando. */
  async function executar(acao, botao = null) {
    if (botao?.disabled) return false;
    if (botao) botao.disabled = true;
    let ok = false;
    try {
      ok = (await acao()) !== false;
    } catch (err) {
      console.warn('Gravação não concluída:', err);
      toast(mensagemDeErro(err), 'error');
    }
    if (botao && !ok) botao.disabled = false;
    return ok;
  }

  function debounce(fn, wait = 250) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function startOfWeek(d) {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day;
    return new Date(date.setDate(diff));
  }

  function dateRangeFor(filterKey) {
    const now = new Date();
    const today = todayISO();
    switch (filterKey) {
      case 'hoje':
        return { start: today, end: today };
      case 'semana': {
        const s = startOfWeek(now);
        const e = new Date(s); e.setDate(e.getDate() + 6);
        return { start: dateToISO(s), end: dateToISO(e) };
      }
      case 'mes': {
        const s = new Date(now.getFullYear(), now.getMonth(), 1);
        const e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        return { start: dateToISO(s), end: dateToISO(e) };
      }
      case 'mes_anterior': {
        const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const e = new Date(now.getFullYear(), now.getMonth(), 0);
        return { start: dateToISO(s), end: dateToISO(e) };
      }
      case '3meses': {
        const s = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        const e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        return { start: dateToISO(s), end: dateToISO(e) };
      }
      case '6meses': {
        const s = new Date(now.getFullYear(), now.getMonth() - 5, 1);
        const e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        return { start: dateToISO(s), end: dateToISO(e) };
      }
      case 'ano': {
        const s = new Date(now.getFullYear(), 0, 1);
        const e = new Date(now.getFullYear(), 11, 31);
        return { start: dateToISO(s), end: dateToISO(e) };
      }
      default:
        return { start: null, end: null };
    }
  }

  return {
    uid, formatMoney, parseMoneyInput, formatDateBR, todayISO, dateToISO,
    competenciaFromISO, competenciaLabel, monthName, addMonthsToCompetencia, addMonthsToISO,
    currentCompetencia, el, escapeHtml, toast, confirmDialog, executar, mensagemDeErro, debounce, dateRangeFor
  };
})();
