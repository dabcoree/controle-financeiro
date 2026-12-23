/* Núcleo da aplicação: roteamento, navegação, modais, tema, busca global, inicialização */
const App = (() => {

  const NAV = [
    { group: 'Visão geral', items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
      { id: 'calendario', label: 'Calendário', icon: 'calendario' },
      { id: 'insights', label: 'Insights', icon: 'insights' },
    ]},
    { group: 'Movimentações', items: [
      { id: 'lancamentos', label: 'Lançamentos', icon: 'lancamentos' },
      { id: 'receitas', label: 'Receitas', icon: 'receita' },
      { id: 'despesas', label: 'Despesas', icon: 'despesa' },
    ]},
    { group: 'Contas e cartões', items: [
      { id: 'cartoes', label: 'Cartões', icon: 'cartao' },
      { id: 'contas', label: 'Contas', icon: 'conta' },
    ]},
    { group: 'Planejamento', items: [
      { id: 'categorias', label: 'Categorias', icon: 'categoria' },
      { id: 'planejamento', label: 'Planejamento', icon: 'planejamento' },
      { id: 'metas', label: 'Metas', icon: 'metas' },
      { id: 'investimentos', label: 'Investimentos', icon: 'investimentos' },
    ]},
    { group: 'Análise', items: [
      { id: 'relatorios', label: 'Relatórios', icon: 'relatorios' },
    ]},
    { group: '', items: [
      { id: 'usuarios', label: 'Usuários', icon: 'usuarios', adminOnly: true },
      { id: 'configuracoes', label: 'Configurações', icon: 'config' },
    ]},
  ];

  const TITLES = {
    dashboard: ['Dashboard', 'Visão geral das suas finanças'],
    calendario: ['Calendário financeiro', 'Receitas, despesas e vencimentos por dia'],
    insights: ['Insights', 'Análises automáticas sobre seus hábitos financeiros'],
    lancamentos: ['Lançamentos', 'Todas as suas receitas e despesas'],
    receitas: ['Receitas', 'Entradas de dinheiro'],
    despesas: ['Despesas', 'Saídas de dinheiro'],
    cartoes: ['Cartões de crédito', 'Limites, faturas e parcelamentos'],
    contas: ['Contas', 'Contas bancárias, carteiras e saldos'],
    categorias: ['Categorias', 'Organize suas categorias e subcategorias'],
    planejamento: ['Planejamento', 'Orçamento previsto x realizado por categoria'],
    metas: ['Metas financeiras', 'Acompanhe seus objetivos'],
    investimentos: ['Investimentos', 'Acompanhamento simples da sua carteira'],
    relatorios: ['Relatórios', 'Explore e exporte seus dados'],
    usuarios: ['Usuários', 'Aprove e gerencie o acesso à plataforma'],
    configuracoes: ['Configurações', 'Backup, aparência e dados de demonstração'],
  };

  let currentRoute = 'dashboard';

  // ---------------- Modal ----------------
  const Modal = {
    open({ title, body, footer, size = '' }) {
      this.close();
      const overlay = Utils.el('div', { class: 'modal-overlay', id: 'active-modal-overlay' });
      const modal = Utils.el('div', { class: `modal ${size}` });
      const header = Utils.el('div', { class: 'modal-header' }, [
        Utils.el('h3', {}, title),
        Utils.el('button', { class: 'modal-close', onclick: () => Modal.close() }, [])
      ]);
      header.querySelector('.modal-close').innerHTML = Icons.close;
      modal.appendChild(header);
      const bodyEl = Utils.el('div', { class: 'modal-body' });
      if (body) bodyEl.appendChild(body);
      modal.appendChild(bodyEl);
      if (footer) {
        const footerEl = Utils.el('div', { class: 'modal-footer' });
        footerEl.appendChild(footer);
        modal.appendChild(footerEl);
      }
      overlay.appendChild(modal);
      overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) Modal.close(); });
      document.getElementById('modal-root').appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('show'));
      document.addEventListener('keydown', Modal._escHandler);
      return { overlay, modal, bodyEl };
    },
    close() {
      const existing = document.getElementById('active-modal-overlay');
      if (existing) {
        existing.classList.remove('show');
        setTimeout(() => existing.remove(), 150);
      }
      document.removeEventListener('keydown', Modal._escHandler);
    },
    _escHandler(e) { if (e.key === 'Escape') Modal.close(); }
  };

  // ---------------- Views ----------------
  const VIEW_RENDERERS = {
    dashboard: () => Dashboard.render(),
    calendario: () => Calendario.render(),
    insights: () => Insights.render(),
    lancamentos: () => Lancamentos.render({}),
    receitas: () => Lancamentos.render({ tipoFixo: 'receita' }),
    despesas: () => Lancamentos.render({ tipoFixo: 'despesa' }),
    cartoes: () => Cartoes.render(),
    contas: () => Contas.render(),
    categorias: () => Categorias.render(),
    planejamento: () => Planejamento.render(),
    metas: () => Metas.render(),
    investimentos: () => Investimentos.render(),
    relatorios: () => Relatorios.render(),
    usuarios: () => Admin.render(),
    configuracoes: () => Backup.renderConfiguracoes(),
  };

  function navigate(route, opts = {}) {
    if (!VIEW_RENDERERS[route]) route = 'dashboard';
    if (route === 'usuarios' && !Auth.isAdmin()) route = 'dashboard';
    currentRoute = route;
    location.hash = `#/${route}`;
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const viewEl = document.getElementById(`view-${route}`);
    if (viewEl) viewEl.classList.add('active');
    const [title, sub] = TITLES[route] || [route, ''];
    document.getElementById('header-title').innerHTML = `${Utils.escapeHtml(title)}<span class="subtitle" id="header-subtitle">${Utils.escapeHtml(sub)}</span>`;
    renderNav();
    closeMobileSidebar();
    try { VIEW_RENDERERS[route](); } catch (err) {
      console.error(err);
      Utils.toast('Ocorreu um erro ao carregar esta tela.', 'error');
    }
  }

  function refreshCurrentView() {
    try { VIEW_RENDERERS[currentRoute] && VIEW_RENDERERS[currentRoute](); } catch (err) { console.error(err); }
    renderNav();
  }

  function renderNav() {
    const nav = document.getElementById('sidebar-nav');
    nav.innerHTML = '';
    const pendentes = Repo.lancamentos().filter(l => l.status === 'pendente').length;
    NAV.forEach(group => {
      const visibleItems = group.items.filter(item => !item.adminOnly || Auth.isAdmin());
      if (!visibleItems.length) return;
      if (group.group) nav.appendChild(Utils.el('div', { class: 'nav-group-label' }, group.group));
      visibleItems.forEach(item => {
        const btn = Utils.el('button', {
          class: `nav-item ${currentRoute === item.id ? 'active' : ''}`,
          onclick: () => navigate(item.id)
        });
        btn.innerHTML = Icons[item.icon] || '';
        btn.appendChild(Utils.el('span', {}, item.label));
        if (item.id === 'lancamentos' && pendentes > 0) {
          btn.appendChild(Utils.el('span', { class: 'nav-badge' }, String(pendentes)));
        }
        nav.appendChild(btn);
      });
    });
  }

  // ---------------- Tema ----------------
  function applyTheme(theme) {
    if (theme === 'dark' || theme === 'light') {
      document.documentElement.setAttribute('data-theme', theme);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    localStorage.setItem('cf_theme', theme === 'dark' || theme === 'light' ? theme : 'auto');
    document.dispatchEvent(new Event('themechange'));
  }
  // Os gráficos guardam as cores de quando foram desenhados: ao trocar o tema, redesenha.
  function onThemeChange() {
    updateThemeIcon();
    if (currentRoute === 'dashboard' && document.querySelector('#view-dashboard canvas')) refreshCurrentView();
  }
  function updateThemeIcon() {
    const current = document.documentElement.getAttribute('data-theme');
    const isDark = current === 'dark' || (!current && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.getElementById('theme-toggle').innerHTML = isDark ? Icons.sun : Icons.moon;
  }
  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const isDark = current === 'dark' || (!current && window.matchMedia('(prefers-color-scheme: dark)').matches);
    applyTheme(isDark ? 'light' : 'dark');
  }

  // ---------------- Busca global ----------------
  function buildSearchIndex(term) {
    const results = [];
    const t = term.toLowerCase();
    Repo.lancamentos().forEach(l => {
      const cat = Repo.categoriaById(l.categoriaId);
      const conta = Repo.contaById(l.contaId);
      const cartao = Repo.cartaoById(l.cartaoId);
      const hay = [l.descricao, cat?.nome, conta?.nome, cartao?.nome, l.observacao].filter(Boolean).join(' ').toLowerCase();
      if (hay.includes(t)) {
        results.push({ type: 'lancamento', data: l, label: l.descricao, sub: `${Utils.formatDateBR(l.data)} · ${Utils.formatMoney(l.valor)}`, tipo: l.tipo });
      }
    });
    if (results.length < 20) {
      Repo.categoriasAll().forEach(c => {
        if (c.nome.toLowerCase().includes(t)) results.push({ type: 'categoria', data: c, label: c.nome, sub: 'Categoria' });
      });
      Repo.contasAll().forEach(c => {
        if (c.nome.toLowerCase().includes(t)) results.push({ type: 'conta', data: c, label: c.nome, sub: 'Conta' });
      });
      Repo.cartoesAll().forEach(c => {
        if (c.nome.toLowerCase().includes(t)) results.push({ type: 'cartao', data: c, label: c.nome, sub: 'Cartão' });
      });
    }
    return results.slice(0, 30);
  }

  function initSearch() {
    const input = document.getElementById('global-search');
    const resultsBox = document.getElementById('search-results');
    document.getElementById('search-icon').innerHTML = Icons.search;

    const doSearch = Utils.debounce((term) => {
      if (!term || term.trim().length < 2) {
        resultsBox.classList.remove('show');
        resultsBox.innerHTML = '';
        return;
      }
      const results = buildSearchIndex(term.trim());
      resultsBox.innerHTML = '';
      if (!results.length) {
        resultsBox.appendChild(Utils.el('div', { class: 'search-empty' }, `Nenhum resultado para "${Utils.escapeHtml(term)}"`));
      } else {
        results.forEach(r => {
          const item = Utils.el('div', { class: 'search-result-item' }, [
            Utils.el('div', {}, [
              Utils.el('div', { style: 'font-weight:600;font-size:13px' }, r.label),
              Utils.el('div', { class: 'text-faint text-sm' }, r.sub)
            ]),
          ]);
          item.addEventListener('click', () => {
            resultsBox.classList.remove('show');
            input.value = '';
            if (r.type === 'lancamento') {
              navigate('lancamentos');
              setTimeout(() => Lancamentos.openForm(r.data), 60);
            } else if (r.type === 'categoria') navigate('categorias');
            else if (r.type === 'conta') navigate('contas');
            else if (r.type === 'cartao') navigate('cartoes');
          });
          resultsBox.appendChild(item);
        });
      }
      resultsBox.classList.add('show');
    }, 220);

    input.addEventListener('input', (e) => doSearch(e.target.value));
    input.addEventListener('focus', (e) => { if (e.target.value.trim().length >= 2) resultsBox.classList.add('show'); });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-box')) resultsBox.classList.remove('show');
    });
  }

  // ---------------- Mobile sidebar ----------------
  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('show');
  }
  function initMobileMenu() {
    document.getElementById('menu-toggle').innerHTML = Icons.menu;
    document.getElementById('menu-toggle').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
      document.getElementById('sidebar-overlay').classList.toggle('show');
    });
    document.getElementById('sidebar-overlay').addEventListener('click', closeMobileSidebar);
  }

  // ---------------- Init ----------------
  // Entra e busca os dados. Se a conexão falhar, explica e espera a pessoa tentar de novo ou a internet voltar.
  async function carregar() {
    const texto = document.getElementById('boot-texto');
    const botao = document.getElementById('boot-tentar');
    for (;;) {
      texto.textContent = 'Carregando seus dados…';
      botao.hidden = true;
      try {
        if (navigator.onLine === false) throw new Error('Sem conexão');
        await Auth.init();
        await AuthUI.gate();
        await Repo.loadAll();
        return;
      } catch (err) {
        console.warn('Abertura não concluída:', err);
        texto.textContent = 'Não foi possível carregar. Confira a internet e tente de novo. Seus dados continuam guardados.';
        botao.hidden = false;
        await new Promise(resolve => { botao.onclick = resolve; window.addEventListener('online', resolve, { once: true }); });
      }
    }
  }

  async function init() {
    document.addEventListener('themechange', onThemeChange);
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onThemeChange); // tema automático
    applyTheme(localStorage.getItem('cf_theme')); // antes de tudo, para o carregamento já sair no tema certo
    await carregar();

    document.getElementById('storage-mode-label').textContent = `Conectado como ${Auth.getUsername() || Auth.getEmail() || ''}`;

    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

    document.getElementById('plus-icon').innerHTML = Icons.plus;
    document.getElementById('btn-novo-lancamento').addEventListener('click', () => Lancamentos.openForm());

    initSearch();
    initMobileMenu();

    const initialRoute = (location.hash || '').replace('#/', '') || 'dashboard';
    navigate(VIEW_RENDERERS[initialRoute] ? initialRoute : 'dashboard');
    document.getElementById('boot').hidden = true;
    if (linkDeEmailVencido) Utils.toast('O link do e-mail venceu ou já foi usado. Você continua conectado.', 'warning');

    window.addEventListener('hashchange', () => {
      const route = (location.hash || '').replace('#/', '') || 'dashboard';
      if (route !== currentRoute) navigate(route);
    });
  }

  return { navigate, refreshCurrentView, Modal, init, get currentRoute() { return currentRoute; } };
})();

document.addEventListener('DOMContentLoaded', () => { App.init(); });
