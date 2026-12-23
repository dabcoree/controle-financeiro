/* Módulo de Categorias e Subcategorias */
const Categorias = (() => {
  let filtroTipo = '';

  function render() {
    const container = document.getElementById('view-categorias');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Categorias'),
      Utils.el('div', { class: 'page-desc' }, 'Organize suas receitas e despesas em categorias e subcategorias')
    ]));
    const btnNovo = Utils.el('button', { class: 'btn btn-primary' }, []);
    btnNovo.innerHTML = Icons.plus + ' <span>Nova categoria</span>';
    btnNovo.addEventListener('click', () => openForm());
    header.appendChild(btnNovo);
    container.appendChild(header);

    const pills = Utils.el('div', { class: 'filter-pills', style: 'margin-bottom:16px' });
    [['', 'Todas'], ['despesa', 'Despesas'], ['receita', 'Receitas']].forEach(([v, l]) => {
      const btn = Utils.el('button', { class: `filter-pill ${filtroTipo === v ? 'active' : ''}` }, l);
      btn.addEventListener('click', () => { filtroTipo = v; render(); });
      pills.appendChild(btn);
    });
    container.appendChild(pills);

    const cats = Repo.categoriasAll().filter(c => !filtroTipo || c.tipo === filtroTipo);
    if (!cats.length) {
      const empty = Utils.el('div', { class: 'card' });
      const es = Utils.el('div', { class: 'empty-state' });
      es.innerHTML = Icons.categoria;
      es.appendChild(Utils.el('h4', {}, 'Nenhuma categoria encontrada'));
      es.appendChild(Utils.el('p', {}, 'Crie categorias personalizadas para organizar melhor seus lançamentos.'));
      empty.appendChild(es);
      container.appendChild(empty);
      return;
    }

    const grid = Utils.el('div', { class: 'grid-2' });
    cats.forEach(cat => grid.appendChild(catCard(cat)));
    container.appendChild(grid);
  }

  function catCard(cat) {
    const wrap = Utils.el('div', { class: 'card' });
    const top = Utils.el('div', { class: 'flex-between' });
    top.appendChild(Utils.el('div', { class: 'flex-gap' }, [
      Utils.el('span', { class: `badge ${cat.tipo === 'receita' ? 'badge-success' : 'badge-danger'}` }, cat.tipo === 'receita' ? 'Receita' : 'Despesa'),
      Utils.el('span', { style: 'font-weight:800;font-size:15px' }, cat.nome),
      cat.status === 'inativo' ? Utils.el('span', { class: 'badge badge-neutral' }, 'Inativa') : null,
    ]));
    const actions = Utils.el('div', { class: 'flex-gap' });
    const btnAddSub = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Nova subcategoria' }, []); btnAddSub.innerHTML = Icons.plus;
    btnAddSub.addEventListener('click', () => openSubForm(cat));
    const btnEdit = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Editar' }, []); btnEdit.innerHTML = Icons.edit;
    btnEdit.addEventListener('click', () => openForm(cat));
    const btnDel = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Excluir' }, []); btnDel.innerHTML = Icons.trash;
    btnDel.addEventListener('click', () => excluirCategoria(cat));
    actions.appendChild(btnAddSub); actions.appendChild(btnEdit); actions.appendChild(btnDel);
    top.appendChild(actions);
    wrap.appendChild(top);

    const subs = cat.subcategorias || [];
    if (!subs.length) {
      wrap.appendChild(Utils.el('div', { class: 'text-sm text-faint', style: 'margin-top:12px' }, 'Nenhuma subcategoria cadastrada.'));
    } else {
      const list = Utils.el('div', { style: 'margin-top:12px;display:flex;flex-wrap:wrap;gap:8px' });
      subs.forEach(sub => {
        const chip = Utils.el('div', { class: 'chip', style: sub.status === 'inativo' ? 'opacity:.5' : '' }, [
          Utils.el('span', {}, sub.nome)
        ]);
        const btnEditSub = Utils.el('button', { class: 'icon-btn', style: 'width:20px;height:20px;border:none;background:none;padding:0', title: 'Editar' }, []);
        btnEditSub.innerHTML = Icons.edit;
        btnEditSub.addEventListener('click', () => openSubForm(cat, sub));
        const btnDelSub = Utils.el('button', { class: 'icon-btn', style: 'width:20px;height:20px;border:none;background:none;padding:0', title: 'Excluir' }, []);
        btnDelSub.innerHTML = Icons.trash;
        btnDelSub.addEventListener('click', () => excluirSub(cat, sub));
        chip.appendChild(btnEditSub); chip.appendChild(btnDelSub);
        list.appendChild(chip);
      });
      wrap.appendChild(list);
    }
    return wrap;
  }

  function ff(spanClass, label) {
    const wrap = Utils.el('div', { class: `form-field ${spanClass}` });
    wrap.appendChild(Utils.el('label', {}, label));
    return wrap;
  }

  function openForm(cat = null) {
    const isEdit = !!cat;
    const novoId = Utils.uid('cat');
    const c = cat ? { ...cat } : { nome: '', tipo: 'despesa', status: 'ativo', subcategorias: [] };

    const body = Utils.el('div');
    const grid = Utils.el('div', { class: 'form-grid cols-1' });

    const fNome = ff('', 'Nome da categoria');
    const inNome = Utils.el('input', { type: 'text', value: c.nome, placeholder: 'Ex: Alimentação' });
    fNome.appendChild(inNome); fNome.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe o nome da categoria.'));
    grid.appendChild(fNome);

    const fTipo = ff('', 'Tipo');
    const segTipo = Utils.el('div', { class: 'segmented' });
    ['despesa', 'receita'].forEach(t => {
      const b = Utils.el('button', { type: 'button', class: t === c.tipo ? 'active' : '', disabled: isEdit ? true : null }, t === 'despesa' ? 'Despesa' : 'Receita');
      if (!isEdit) b.addEventListener('click', () => { c.tipo = t; segTipo.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      segTipo.appendChild(b);
    });
    fTipo.appendChild(segTipo);
    if (isEdit) fTipo.appendChild(Utils.el('div', { class: 'hint' }, 'O tipo não pode ser alterado após a criação.'));
    grid.appendChild(fTipo);

    const fStatus = ff('', 'Status');
    const segStatus = Utils.el('div', { class: 'segmented' });
    ['ativo', 'inativo'].forEach(s => {
      const b = Utils.el('button', { type: 'button', class: s === c.status ? 'active' : '' }, s === 'ativo' ? 'Ativa' : 'Inativa');
      b.addEventListener('click', () => { c.status = s; segStatus.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      segStatus.appendChild(b);
    });
    fStatus.appendChild(segStatus);
    grid.appendChild(fStatus);

    body.appendChild(grid);

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Salvar categoria');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      fNome.classList.remove('has-error');
      if (!inNome.value.trim()) { fNome.classList.add('has-error'); Utils.toast('Informe o nome da categoria.', 'error'); return false; }
      const registro = { id: isEdit ? cat.id : novoId, nome: inNome.value.trim(), tipo: c.tipo, status: c.status, subcategorias: c.subcategorias || [] };
      await Repo.add('categorias', registro);
      Utils.toast(isEdit ? 'Categoria atualizada com sucesso.' : 'Categoria criada com sucesso.', 'success');
      App.Modal.close();
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: isEdit ? 'Editar categoria' : 'Nova categoria', body, footer, size: 'modal-sm' });
  }

  function openSubForm(cat, sub = null) {
    const isEdit = !!sub;
    const novoId = Utils.uid('sub');
    const body = Utils.el('div');
    const fNome = ff('', 'Nome da subcategoria');
    const inNome = Utils.el('input', { type: 'text', value: sub ? sub.nome : '', placeholder: 'Ex: Aluguel' });
    fNome.appendChild(inNome); fNome.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe o nome.'));
    body.appendChild(fNome);

    let statusSub = sub ? sub.status : 'ativo';
    if (isEdit) {
      const fStatus = ff('', 'Status');
      fStatus.style.marginTop = '12px';
      const segStatus = Utils.el('div', { class: 'segmented' });
      ['ativo', 'inativo'].forEach(s => {
        const b = Utils.el('button', { type: 'button', class: s === statusSub ? 'active' : '' }, s === 'ativo' ? 'Ativa' : 'Inativa');
        b.addEventListener('click', () => { statusSub = s; segStatus.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
        segStatus.appendChild(b);
      });
      fStatus.appendChild(segStatus);
      body.appendChild(fStatus);
    }

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Salvar');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      fNome.classList.remove('has-error');
      if (!inNome.value.trim()) { fNome.classList.add('has-error'); Utils.toast('Informe o nome da subcategoria.', 'error'); return false; }
      const catAtual = Repo.categoriaById(cat.id);
      const subs = [...(catAtual.subcategorias || [])];
      if (isEdit) {
        const idx = subs.findIndex(s => s.id === sub.id);
        if (idx >= 0) subs[idx] = { ...subs[idx], nome: inNome.value.trim(), status: statusSub };
      } else {
        subs.push({ id: novoId, nome: inNome.value.trim(), status: 'ativo' });
      }
      await Repo.add('categorias', { ...catAtual, subcategorias: subs });
      Utils.toast('Subcategoria salva com sucesso.', 'success');
      App.Modal.close();
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: isEdit ? 'Editar subcategoria' : `Nova subcategoria em "${cat.nome}"`, body, footer, size: 'modal-sm' });
  }

  async function excluirCategoria(cat) {
    const emUso = Repo.lancamentos().some(l => l.categoriaId === cat.id);
    const msg = emUso
      ? `A categoria "${cat.nome}" possui lançamentos vinculados. Excluí-la não apaga os lançamentos, mas eles ficarão sem categoria associada. Deseja continuar?`
      : `Deseja realmente excluir a categoria "${cat.nome}" e todas as suas subcategorias?`;
    const ok = await Utils.confirmDialog(msg, 'Excluir categoria');
    if (!ok) return;
    if (!await Utils.executar(() => Repo.del('categorias', cat.id))) return;
    Utils.toast('Categoria excluída com sucesso.', 'success');
    App.refreshCurrentView();
  }

  async function excluirSub(cat, sub) {
    const emUso = Repo.lancamentos().some(l => l.subcategoriaId === sub.id);
    const msg = emUso
      ? `A subcategoria "${sub.nome}" possui lançamentos vinculados. Excluí-la não apaga os lançamentos, mas eles ficarão sem subcategoria associada. Deseja continuar?`
      : `Deseja realmente excluir a subcategoria "${sub.nome}"?`;
    const ok = await Utils.confirmDialog(msg, 'Excluir subcategoria');
    if (!ok) return;
    const catAtual = Repo.categoriaById(cat.id);
    const subs = (catAtual.subcategorias || []).filter(s => s.id !== sub.id);
    if (!await Utils.executar(() => Repo.add('categorias', { ...catAtual, subcategorias: subs }))) return;
    Utils.toast('Subcategoria excluída com sucesso.', 'success');
    App.refreshCurrentView();
  }

  return { render, openForm };
})();
