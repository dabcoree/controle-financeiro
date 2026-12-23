/* Módulo de Metas financeiras */
const Metas = (() => {

  function render() {
    const container = document.getElementById('view-metas');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Metas financeiras'),
      Utils.el('div', { class: 'page-desc' }, 'Acompanhe o progresso dos seus objetivos')
    ]));
    const btnNovo = Utils.el('button', { class: 'btn btn-primary' }, []);
    btnNovo.innerHTML = Icons.plus + ' <span>Nova meta</span>';
    btnNovo.addEventListener('click', () => openForm());
    header.appendChild(btnNovo);
    container.appendChild(header);

    const metas = Repo.metas();
    if (!metas.length) {
      const empty = Utils.el('div', { class: 'card' });
      const es = Utils.el('div', { class: 'empty-state' });
      es.innerHTML = Icons.metas;
      es.appendChild(Utils.el('h4', {}, 'Nenhuma meta cadastrada'));
      es.appendChild(Utils.el('p', {}, 'Defina metas financeiras, como reserva de emergência ou uma viagem, e acompanhe seu progresso.'));
      empty.appendChild(es);
      container.appendChild(empty);
      return;
    }

    const grid = Utils.el('div', { class: 'grid-2' });
    metas.sort((a, b) => (b.valorAtual / b.valorObjetivo) - (a.valorAtual / a.valorObjetivo));
    metas.forEach(m => grid.appendChild(metaCard(m)));
    container.appendChild(grid);
  }

  function metaCard(m) {
    const pct = m.valorObjetivo > 0 ? Math.min(100, (Number(m.valorAtual) / Number(m.valorObjetivo)) * 100) : 0;
    const atingida = pct >= 100;
    const hoje = Utils.todayISO();
    const atrasada = m.dataLimite && m.dataLimite < hoje && !atingida;

    const wrap = Utils.el('div', { class: 'card' });
    const top = Utils.el('div', { class: 'flex-between', style: 'margin-bottom:10px' });
    top.appendChild(Utils.el('div', {}, [
      Utils.el('div', { style: 'font-weight:800;font-size:15px' }, m.nome),
      Utils.el('div', { class: 'text-faint text-sm' }, m.categoria || 'Sem categoria'),
    ]));
    const actions = Utils.el('div', { class: 'flex-gap' });
    const btnAporte = Utils.el('button', { class: 'btn btn-secondary btn-sm' }, 'Registrar valor');
    btnAporte.addEventListener('click', () => openAporteForm(m));
    const btnEdit = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Editar' }, []); btnEdit.innerHTML = Icons.edit;
    btnEdit.addEventListener('click', () => openForm(m));
    const btnDel = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Excluir' }, []); btnDel.innerHTML = Icons.trash;
    btnDel.addEventListener('click', () => excluir(m));
    actions.appendChild(btnAporte); actions.appendChild(btnEdit); actions.appendChild(btnDel);
    top.appendChild(actions);
    wrap.appendChild(top);

    const prog = Utils.el('div', { class: 'progress lg' });
    prog.appendChild(Utils.el('div', { class: `progress-bar ${atingida ? 'success' : atrasada ? 'danger' : 'primary'}`, style: `width:${pct}%;${atingida ? '' : atrasada ? '' : 'background:var(--primary)'}` }));
    wrap.appendChild(prog);

    wrap.appendChild(Utils.el('div', { class: 'flex-between text-sm', style: 'margin-top:8px' }, [
      Utils.el('span', {}, [Utils.el('b', { style: 'font-size:14px' }, Utils.formatMoney(m.valorAtual)), ` de ${Utils.formatMoney(m.valorObjetivo)}`]),
      Utils.el('span', { style: 'font-weight:800' }, `${pct.toFixed(1)}%`),
    ]));

    const footRow = Utils.el('div', { class: 'flex-between', style: 'margin-top:10px' });
    footRow.appendChild(Utils.el('span', { class: 'text-faint text-sm' }, m.dataLimite ? `Prazo: ${Utils.formatDateBR(m.dataLimite)}` : 'Sem prazo definido'));
    if (atingida) footRow.appendChild(Utils.el('span', { class: 'badge badge-success' }, 'Meta atingida! 🎉'));
    else if (atrasada) footRow.appendChild(Utils.el('span', { class: 'badge badge-danger' }, 'Prazo vencido'));
    wrap.appendChild(footRow);

    if (m.observacao) wrap.appendChild(Utils.el('div', { class: 'text-sm text-muted', style: 'margin-top:8px' }, m.observacao));

    return wrap;
  }

  function ff(spanClass, label) {
    const wrap = Utils.el('div', { class: `form-field ${spanClass}` });
    wrap.appendChild(Utils.el('label', {}, label));
    return wrap;
  }

  function openForm(meta = null) {
    const isEdit = !!meta;
    const novoId = Utils.uid('meta');
    const m = meta ? { ...meta } : { nome: '', valorObjetivo: '', valorAtual: '0', dataLimite: '', categoria: '', observacao: '' };

    const body = Utils.el('div');
    const grid = Utils.el('div', { class: 'form-grid' });

    const fNome = ff('span-2', 'Nome da meta');
    const inNome = Utils.el('input', { type: 'text', value: m.nome, placeholder: 'Ex: Reserva de emergência' });
    fNome.appendChild(inNome); fNome.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe o nome da meta.'));
    grid.appendChild(fNome);

    const fObjetivo = ff('', 'Valor objetivo');
    const inObjetivo = Utils.el('input', { type: 'text', inputmode: 'decimal', value: m.valorObjetivo !== '' ? String(m.valorObjetivo).replace('.', ',') : '', placeholder: '0,00' });
    fObjetivo.appendChild(inObjetivo); fObjetivo.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe um valor válido.'));
    grid.appendChild(fObjetivo);

    const fAtual = ff('', 'Valor atual');
    const inAtual = Utils.el('input', { type: 'text', inputmode: 'decimal', value: m.valorAtual !== '' ? String(m.valorAtual).replace('.', ',') : '0', placeholder: '0,00' });
    fAtual.appendChild(inAtual);
    grid.appendChild(fAtual);

    const fData = ff('', 'Data limite');
    const inData = Utils.el('input', { type: 'date', value: m.dataLimite || '' });
    fData.appendChild(inData);
    grid.appendChild(fData);

    const fCat = ff('', 'Categoria');
    const inCat = Utils.el('input', { type: 'text', value: m.categoria || '', placeholder: 'Ex: Reserva, Lazer, Casa...' });
    fCat.appendChild(inCat);
    grid.appendChild(fCat);

    const fObs = ff('span-2', 'Observação');
    const inObs = Utils.el('textarea', { placeholder: 'Observações (opcional)' }, m.observacao || '');
    fObs.appendChild(inObs);
    grid.appendChild(fObs);

    body.appendChild(grid);

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Salvar meta');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      let valid = true;
      [fNome, fObjetivo].forEach(f => f.classList.remove('has-error'));
      if (!inNome.value.trim()) { fNome.classList.add('has-error'); valid = false; }
      const objetivo = Utils.parseMoneyInput(inObjetivo.value);
      if (!objetivo || objetivo <= 0) { fObjetivo.classList.add('has-error'); valid = false; }
      if (!valid) { Utils.toast('Verifique os campos destacados.', 'error'); return false; }

      const registro = {
        id: isEdit ? meta.id : novoId, nome: inNome.value.trim(), valorObjetivo: objetivo,
        valorAtual: Utils.parseMoneyInput(inAtual.value || '0'), dataLimite: inData.value || null,
        categoria: inCat.value.trim(), observacao: inObs.value.trim()
      };
      await Repo.add('metas', registro);
      Utils.toast(isEdit ? 'Meta atualizada com sucesso.' : 'Meta criada com sucesso.', 'success');
      App.Modal.close();
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: isEdit ? 'Editar meta' : 'Nova meta financeira', body, footer });
  }

  function openAporteForm(meta) {
    const body = Utils.el('div');
    const fValor = ff('', 'Valor a adicionar (ou remover, use negativo)');
    const inValor = Utils.el('input', { type: 'text', inputmode: 'decimal', placeholder: '0,00' });
    fValor.appendChild(inValor);
    fValor.appendChild(Utils.el('div', { class: 'hint' }, `Valor atual: ${Utils.formatMoney(meta.valorAtual)}`));
    body.appendChild(fValor);

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Atualizar meta');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      const delta = Utils.parseMoneyInput(inValor.value);
      const valorFinal = Math.max(0, Number(meta.valorAtual) + delta);
      await Repo.add('metas', { ...meta, valorAtual: valorFinal });
      Utils.toast('Progresso da meta atualizado.', 'success');
      App.Modal.close();
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: `Atualizar progresso — ${meta.nome}`, body, footer, size: 'modal-sm' });
  }

  async function excluir(m) {
    const ok = await Utils.confirmDialog(`Deseja realmente excluir a meta "${m.nome}"?`, 'Excluir meta');
    if (!ok) return;
    if (!await Utils.executar(() => Repo.del('metas', m.id))) return;
    Utils.toast('Meta excluída com sucesso.', 'success');
    App.refreshCurrentView();
  }

  return { render, openForm };
})();
