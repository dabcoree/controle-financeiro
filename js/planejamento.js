/* Módulo de Planejamento: orçamento previsto x realizado por categoria */
const Planejamento = (() => {
  let mesSelecionado = Utils.currentCompetencia();

  function render() {
    const container = document.getElementById('view-planejamento');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Planejamento'),
      Utils.el('div', { class: 'page-desc' }, 'Defina quanto pretende gastar em cada categoria e acompanhe o realizado')
    ]));
    const actions = Utils.el('div', { class: 'page-actions' });
    const monthInput = Utils.el('input', { type: 'month', value: mesSelecionado });
    monthInput.addEventListener('change', (e) => { mesSelecionado = e.target.value || Utils.currentCompetencia(); render(); });
    actions.appendChild(monthInput);
    const btnNovo = Utils.el('button', { class: 'btn btn-primary' }, []);
    btnNovo.innerHTML = Icons.plus + ' <span>Definir orçamento</span>';
    btnNovo.addEventListener('click', () => openForm());
    actions.appendChild(btnNovo);
    header.appendChild(actions);
    container.appendChild(header);

    const orcamentos = Repo.orcamentos().filter(o => o.competencia === mesSelecionado);
    const totalPrevisto = orcamentos.reduce((s, o) => s + Number(o.valorPrevisto), 0);
    const totalRealizado = orcamentos.reduce((s, o) => s + Repo.realizadoPorCategoria(mesSelecionado, o.categoriaId), 0);

    const kpi = Utils.el('div', { class: 'kpi-grid', style: 'grid-template-columns:repeat(3,1fr)' });
    kpi.appendChild(kpiMini('Total previsto', totalPrevisto, 'primary', 'planejamento'));
    kpi.appendChild(kpiMini('Total realizado', totalRealizado, totalRealizado > totalPrevisto ? 'danger' : 'success', 'despesa'));
    kpi.appendChild(kpiMini('Disponível', totalPrevisto - totalRealizado, (totalPrevisto - totalRealizado) < 0 ? 'danger' : 'success', 'wallet'));
    container.appendChild(kpi);

    if (!orcamentos.length) {
      const empty = Utils.el('div', { class: 'card' });
      const es = Utils.el('div', { class: 'empty-state' });
      es.innerHTML = Icons.planejamento;
      es.appendChild(Utils.el('h4', {}, `Nenhum orçamento definido para ${Utils.competenciaLabel(mesSelecionado)}`));
      es.appendChild(Utils.el('p', {}, 'Defina quanto pretende gastar por categoria neste mês para acompanhar seu orçamento.'));
      empty.appendChild(es);
      container.appendChild(empty);
      return;
    }

    const card = Utils.el('div', { class: 'card' });
    const list = Utils.el('div', { class: 'stack-16' });
    orcamentos.sort((a, b) => Repo.realizadoPorCategoria(mesSelecionado, b.categoriaId) - Repo.realizadoPorCategoria(mesSelecionado, a.categoriaId));
    orcamentos.forEach(o => list.appendChild(orcamentoRow(o)));
    card.appendChild(list);
    container.appendChild(card);
  }

  function kpiMini(label, value, colorVar, icon) {
    const card = Utils.el('div', { class: 'kpi-card' });
    const top = Utils.el('div', { class: 'kpi-top' }, [Utils.el('div', { class: 'kpi-icon', style: `background:var(--${colorVar}-soft);color:var(--${colorVar})` })]);
    top.querySelector('.kpi-icon').innerHTML = Icons[icon] || Icons.wallet;
    card.appendChild(top);
    card.appendChild(Utils.el('div', { class: 'kpi-label' }, label));
    card.appendChild(Utils.el('div', { class: 'kpi-value' }, Utils.formatMoney(value)));
    return card;
  }

  function orcamentoRow(o) {
    const cat = Repo.categoriaById(o.categoriaId);
    const previsto = Number(o.valorPrevisto);
    const realizado = Repo.realizadoPorCategoria(mesSelecionado, o.categoriaId);
    const disponivel = previsto - realizado;
    const pct = previsto > 0 ? Math.min(100, (realizado / previsto) * 100) : 0;
    const estourou = realizado > previsto;

    const row = Utils.el('div', { style: `padding:14px;border-radius:12px;background:var(--bg-subtle);${estourou ? 'box-shadow:0 0 0 1.5px var(--danger)' : ''}` });
    const top = Utils.el('div', { class: 'flex-between', style: 'margin-bottom:8px' });
    top.appendChild(Utils.el('div', { class: 'flex-gap' }, [
      Utils.el('span', { style: 'font-weight:700;font-size:13.5px' }, cat ? cat.nome : 'Categoria removida'),
      estourou ? Utils.el('span', { class: 'badge badge-danger' }, 'Orçamento estourado') : null,
    ]));
    const actions = Utils.el('div', { class: 'flex-gap' });
    const btnEdit = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Editar' }, []); btnEdit.innerHTML = Icons.edit;
    btnEdit.addEventListener('click', () => openForm(o));
    const btnDel = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Excluir' }, []); btnDel.innerHTML = Icons.trash;
    btnDel.addEventListener('click', () => excluir(o));
    actions.appendChild(btnEdit); actions.appendChild(btnDel);
    top.appendChild(actions);
    row.appendChild(top);

    const prog = Utils.el('div', { class: 'progress lg' });
    prog.appendChild(Utils.el('div', { class: `progress-bar ${estourou ? 'danger' : pct > 80 ? 'warning' : 'success'}`, style: `width:${pct}%` }));
    row.appendChild(prog);

    row.appendChild(Utils.el('div', { class: 'flex-between text-sm', style: 'margin-top:8px' }, [
      Utils.el('span', { class: 'text-muted' }, `Previsto: ${Utils.formatMoney(previsto)}`),
      Utils.el('span', { class: 'text-muted' }, `Realizado: ${Utils.formatMoney(realizado)}`),
      Utils.el('span', { style: `font-weight:700;color:${disponivel < 0 ? 'var(--danger)' : 'var(--success)'}` }, `${disponivel < 0 ? 'Excedido: ' : 'Disponível: '}${Utils.formatMoney(Math.abs(disponivel))}`),
    ]));
    return row;
  }

  function openForm(orc = null) {
    const isEdit = !!orc;
    const novoId = Utils.uid('orc');
    const o = orc ? { ...orc } : { competencia: mesSelecionado, categoriaId: '', valorPrevisto: '' };

    const body = Utils.el('div');
    const grid = Utils.el('div', { class: 'form-grid cols-1' });

    const fComp = ff('', 'Competência');
    const inComp = Utils.el('input', { type: 'month', value: o.competencia });
    fComp.appendChild(inComp);
    grid.appendChild(fComp);

    const fCat = ff('', 'Categoria de despesa');
    const selCat = Utils.el('select');
    selCat.appendChild(Utils.el('option', { value: '' }, 'Selecione...'));
    Repo.categorias().filter(c => c.tipo === 'despesa').forEach(c => selCat.appendChild(Utils.el('option', { value: c.id }, c.nome)));
    selCat.value = o.categoriaId;
    if (isEdit) selCat.disabled = true;
    fCat.appendChild(selCat); fCat.appendChild(Utils.el('div', { class: 'error-msg' }, 'Selecione uma categoria.'));
    grid.appendChild(fCat);

    const fValor = ff('', 'Valor previsto');
    const inValor = Utils.el('input', { type: 'text', inputmode: 'decimal', value: o.valorPrevisto !== '' ? String(o.valorPrevisto).replace('.', ',') : '', placeholder: '0,00' });
    fValor.appendChild(inValor); fValor.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe um valor válido.'));
    grid.appendChild(fValor);

    body.appendChild(grid);

    function ff(spanClass, label) {
      const wrap = Utils.el('div', { class: `form-field ${spanClass}` });
      wrap.appendChild(Utils.el('label', {}, label));
      return wrap;
    }

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Salvar orçamento');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      let valid = true;
      [fCat, fValor].forEach(f => f.classList.remove('has-error'));
      if (!selCat.value) { fCat.classList.add('has-error'); valid = false; }
      const valor = Utils.parseMoneyInput(inValor.value);
      if (!valor || valor <= 0) { fValor.classList.add('has-error'); valid = false; }
      const comp = inComp.value || mesSelecionado;

      if (!isEdit) {
        const jaExiste = Repo.orcamentos().some(x => x.competencia === comp && x.categoriaId === selCat.value);
        if (jaExiste) { fCat.classList.add('has-error'); Utils.toast('Já existe um orçamento para essa categoria neste mês. Edite o valor existente.', 'error'); return false; }
      }
      if (!valid) { Utils.toast('Verifique os campos destacados.', 'error'); return false; }

      const registro = { id: isEdit ? orc.id : novoId, competencia: comp, categoriaId: selCat.value, valorPrevisto: valor };
      await Repo.add('orcamentos', registro);
      Utils.toast('Orçamento salvo com sucesso.', 'success');
      App.Modal.close();
      mesSelecionado = comp;
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: isEdit ? 'Editar orçamento' : 'Definir orçamento', body, footer, size: 'modal-sm' });
  }

  async function excluir(o) {
    const cat = Repo.categoriaById(o.categoriaId);
    const ok = await Utils.confirmDialog(`Deseja realmente excluir o orçamento de "${cat ? cat.nome : 'categoria'}" para ${Utils.competenciaLabel(o.competencia)}?`, 'Excluir orçamento');
    if (!ok) return;
    if (!await Utils.executar(() => Repo.del('orcamentos', o.id))) return;
    Utils.toast('Orçamento excluído com sucesso.', 'success');
    App.refreshCurrentView();
  }

  return { render, openForm };
})();
