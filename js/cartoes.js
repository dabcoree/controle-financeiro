/* Módulo de Cartões de crédito */
const Cartoes = (() => {
  const CORES = ['#4f5bff', '#7c3aed', '#f97316', '#16a34a', '#e11d48', '#0891b2', '#d97706', '#db2777', '#059669', '#64748b'];

  function render() {
    const container = document.getElementById('view-cartoes');
    container.innerHTML = '';

    const header = Utils.el('div', { class: 'page-header' });
    header.appendChild(Utils.el('div', {}, [
      Utils.el('h2', {}, 'Cartões de crédito'),
      Utils.el('div', { class: 'page-desc' }, 'Limites, faturas e compras parceladas')
    ]));
    const btnNovo = Utils.el('button', { class: 'btn btn-primary' }, []);
    btnNovo.innerHTML = Icons.plus + ' <span>Novo cartão</span>';
    btnNovo.addEventListener('click', () => openForm());
    header.appendChild(btnNovo);
    container.appendChild(header);

    const cartoes = Repo.cartoesAll();
    if (!cartoes.length) {
      const empty = Utils.el('div', { class: 'card' });
      const es = Utils.el('div', { class: 'empty-state' });
      es.innerHTML = Icons.cartao;
      es.appendChild(Utils.el('h4', {}, 'Nenhum cartão cadastrado'));
      es.appendChild(Utils.el('p', {}, 'Cadastre seus cartões de crédito para acompanhar limites e faturas automaticamente.'));
      empty.appendChild(es);
      container.appendChild(empty);
      return;
    }

    const grid = Utils.el('div', { class: 'grid-2' });
    cartoes.forEach(c => grid.appendChild(cardBlock(c)));
    container.appendChild(grid);
  }

  function cardBlock(c) {
    const compAtual = Repo.cicloFaturaAtual(c);
    const compProxima = Utils.addMonthsToCompetencia(compAtual, 1);
    const faturaAtual = Repo.faturaCartao(c.id, compAtual);
    const faturaProxima = Repo.faturaCartao(c.id, compProxima);
    const limiteUtilizado = Repo.limiteUtilizadoCartao(c.id);
    const limiteDisponivel = Math.max(0, Number(c.limite) - limiteUtilizado);
    const pctUso = c.limite > 0 ? Math.min(100, (limiteUtilizado / Number(c.limite)) * 100) : 0;
    const comprometido6m = Repo.totalComprometidoProximosMeses(c.id, 6);

    const rotuloFatura = (comp) => Utils.competenciaLabel(comp) + (Repo.faturaCartao(c.id, comp) > 0 && Repo.faturaEmAberto(c.id, comp) === 0 ? ' · paga' : '');

    const wrap = Utils.el('div', { class: 'card' });

    const visual = Utils.el('div', { class: 'credit-card-visual', style: `background:linear-gradient(135deg, ${c.cor}, ${shade(c.cor, -25)})` });
    const top = Utils.el('div', { class: 'cc-top' }, [
      Utils.el('div', {}, [Utils.el('div', { class: 'cc-name' }, c.nome), Utils.el('div', { class: 'cc-bank' }, c.banco || '')]),
      Utils.el('div', { class: 'badge', style: 'background:rgba(255,255,255,.2);color:#fff' }, c.status === 'inativo' ? 'Inativo' : 'Ativo')
    ]);
    visual.appendChild(top);
    const bottom = Utils.el('div', {}, [
      Utils.el('div', { class: 'cc-limit' }, 'Limite total'),
      Utils.el('div', { class: 'cc-limit-value' }, Utils.formatMoney(c.limite))
    ]);
    visual.appendChild(bottom);
    wrap.appendChild(visual);

    const body = Utils.el('div', { style: 'margin-top:16px' });

    const barRow = Utils.el('div', { style: 'margin-bottom:14px' });
    barRow.appendChild(Utils.el('div', { class: 'flex-between text-sm', style: 'margin-bottom:6px' }, [
      Utils.el('span', { class: 'text-muted' }, `Utilizado: ${Utils.formatMoney(limiteUtilizado)}`),
      Utils.el('span', { class: 'text-muted' }, `Disponível: ${Utils.formatMoney(limiteDisponivel)}`)
    ]));
    const prog = Utils.el('div', { class: 'progress lg' });
    prog.appendChild(Utils.el('div', { class: `progress-bar ${pctUso > 90 ? 'danger' : pctUso > 70 ? 'warning' : 'success'}`, style: `width:${pctUso}%` }));
    barRow.appendChild(prog);
    body.appendChild(barRow);

    const stats = Utils.el('div', { class: 'grid-2', style: 'gap:10px' });
    stats.appendChild(miniStat('Fatura atual', Utils.formatMoney(faturaAtual), rotuloFatura(compAtual)));
    stats.appendChild(miniStat('Próxima fatura', Utils.formatMoney(faturaProxima), rotuloFatura(compProxima)));
    stats.appendChild(miniStat('Fechamento', `Dia ${c.diaFechamento}`, 'de cada mês'));
    stats.appendChild(miniStat('Vencimento', `Dia ${c.diaVencimento}`, 'de cada mês'));
    body.appendChild(stats);

    body.appendChild(Utils.el('div', { class: 'text-sm text-muted', style: 'margin-top:12px' }, `Comprometido nos próximos 6 meses: `));
    body.lastChild.appendChild(Utils.el('b', { style: 'color:var(--text)' }, Utils.formatMoney(comprometido6m)));

    const actions = Utils.el('div', { class: 'flex-gap', style: 'margin-top:16px' });
    const btnDetalhes = Utils.el('button', { class: 'btn btn-secondary btn-sm' }, 'Ver detalhes');
    btnDetalhes.addEventListener('click', () => openDetails(c));
    const btnEdit = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Editar' }, []); btnEdit.innerHTML = Icons.edit;
    btnEdit.addEventListener('click', () => openForm(c));
    const btnDel = Utils.el('button', { class: 'icon-btn btn-sm', title: 'Excluir' }, []); btnDel.innerHTML = Icons.trash;
    btnDel.addEventListener('click', () => excluir(c));
    if (Repo.faturasEmAberto(c.id).length) {
      const btnPagar = Utils.el('button', { class: 'btn btn-primary btn-sm' }, 'Pagar fatura');
      btnPagar.addEventListener('click', () => openPagamento(c));
      actions.appendChild(btnPagar);
    }
    actions.appendChild(btnDetalhes); actions.appendChild(btnEdit); actions.appendChild(btnDel);
    body.appendChild(actions);

    wrap.appendChild(body);
    return wrap;
  }

  function miniStat(label, value, sub) {
    const div = Utils.el('div', { style: 'background:var(--bg-subtle);border-radius:10px;padding:10px 12px' });
    div.appendChild(Utils.el('div', { class: 'text-sm text-muted' }, label));
    div.appendChild(Utils.el('div', { style: 'font-weight:800;font-size:14px' }, value));
    div.appendChild(Utils.el('div', { class: 'text-faint', style: 'font-size:10.5px' }, sub));
    return div;
  }

  function shade(hex, percent) {
    try {
      const num = parseInt(hex.replace('#', ''), 16);
      let r = (num >> 16) + percent, g = ((num >> 8) & 0x00FF) + percent, b = (num & 0x0000FF) + percent;
      r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
      return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
    } catch { return hex; }
  }

  function openDetails(c) {
    const body = Utils.el('div');
    const parcelasAtivas = Repo.lancamentosCartao(c.id).filter(l => l.parcelamentoId);
    const grupos = {};
    parcelasAtivas.forEach(p => { (grupos[p.parcelamentoId] = grupos[p.parcelamentoId] || []).push(p); });

    body.appendChild(Utils.el('h4', { style: 'margin-bottom:10px;font-size:13px' }, 'Compras parceladas ativas'));
    const gruposArr = Object.values(grupos);
    if (!gruposArr.length) {
      body.appendChild(Utils.el('p', { class: 'text-sm text-muted' }, 'Nenhuma compra parcelada neste cartão.'));
    } else {
      gruposArr.forEach(parcelas => {
        parcelas.sort((a, b) => a.parcelaAtual - b.parcelaAtual);
        const first = parcelas[0];
        const pago = parcelas.filter(p => p.status === 'pago').reduce((s, p) => s + Number(p.valor), 0);
        const total = first.parcelaValorTotalCompra || parcelas.reduce((s, p) => s + Number(p.valor), 0);
        const row = Utils.el('div', { style: 'padding:10px 0;border-bottom:1px solid var(--border)' });
        row.appendChild(Utils.el('div', { class: 'flex-between' }, [
          Utils.el('span', { style: 'font-weight:700;font-size:13px' }, first.descricao.replace(/\s*\(\d+\/\d+\)$/, '')),
          Utils.el('span', { class: 'text-sm' }, `${Utils.formatMoney(total)}`)
        ]));
        row.appendChild(Utils.el('div', { class: 'text-sm text-muted', style: 'margin-top:4px' }, `Pago: ${Utils.formatMoney(pago)} · Restante: ${Utils.formatMoney(total - pago)} · ${parcelas.length} parcela(s) registrada(s)`));
        body.appendChild(row);
      });
    }

    body.appendChild(Utils.el('h4', { style: 'margin:18px 0 10px;font-size:13px' }, 'Comprometido nos próximos meses'));
    const comp0 = Utils.currentCompetencia();
    const tableFuturo = Utils.el('table', { class: 'data-table' });
    tableFuturo.appendChild(Utils.el('thead', {}, Utils.el('tr', {}, [Utils.el('th', {}, 'Mês'), Utils.el('th', { style: 'text-align:right' }, 'Valor previsto')])));
    const tbodyF = Utils.el('tbody');
    for (let i = 0; i < 6; i++) {
      const comp = Utils.addMonthsToCompetencia(comp0, i);
      const val = Repo.faturaCartao(c.id, comp);
      tbodyF.appendChild(Utils.el('tr', {}, [Utils.el('td', {}, Utils.competenciaLabel(comp)), Utils.el('td', { style: 'text-align:right' }, Utils.formatMoney(val))]));
    }
    tableFuturo.appendChild(tbodyF);
    body.appendChild(Utils.el('div', { class: 'table-wrap' }, tableFuturo));

    const footer = Utils.el('button', { class: 'btn btn-secondary' }, 'Fechar');
    footer.addEventListener('click', () => App.Modal.close());
    App.Modal.open({ title: `Detalhes — ${c.nome}`, body, footer, size: 'modal-lg' });
  }

  // Paga a fatura inteira em aberto ou, com "pagamento", corrige a conta e a data de um já registrado.
  function openPagamento(cartao, pagamento = null) {
    if (!cartao) { Utils.toast('O cartão deste pagamento foi excluído. Se precisar, exclua o pagamento.', 'warning'); return; }
    const novoId = Utils.uid('lanc');
    const faturas = pagamento ? [{ competencia: pagamento.competencia, valor: pagamento.valor }] : Repo.faturasEmAberto(cartao.id);
    const body = Utils.el('div', { class: 'form-grid cols-1' });
    const campo = (label, input, erro) => {
      const wrap = Utils.el('div', { class: 'form-field' }, [Utils.el('label', {}, label), input]);
      if (erro) wrap.appendChild(Utils.el('div', { class: 'error-msg' }, erro));
      body.appendChild(wrap);
      return wrap;
    };

    const selFatura = Utils.el('select', { disabled: pagamento ? true : null },
      faturas.map(f => Utils.el('option', { value: f.competencia }, `${Utils.competenciaLabel(f.competencia)} · ${Utils.formatMoney(f.valor)}`)));
    campo('Fatura', selFatura);
    const selConta = Utils.el('select', {}, [Utils.el('option', { value: '' }, 'Selecione...'),
      ...Repo.contas().map(c => Utils.el('option', { value: c.id }, c.nome))]);
    selConta.value = pagamento ? pagamento.contaId : (Repo.contas().length === 1 ? Repo.contas()[0].id : '');
    const fConta = campo('Conta', selConta, 'Selecione a conta que pagou a fatura.');
    const inData = Utils.el('input', { type: 'date', value: pagamento ? pagamento.data : Utils.todayISO(), max: Utils.todayISO() });
    const fData = campo('Data do pagamento', inData, 'Informe o dia em que a fatura foi paga, até hoje.');
    body.appendChild(Utils.el('div', { class: 'text-sm text-muted' }, 'O valor sai da conta e não vira uma nova despesa: as compras já foram contadas.'));

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, pagamento ? 'Salvar alterações' : 'Confirmar pagamento');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      fConta.classList.toggle('has-error', !selConta.value);
      fData.classList.toggle('has-error', !inData.value || inData.value > Utils.todayISO());
      if (body.querySelector('.has-error')) { Utils.toast('Verifique os campos destacados.', 'error'); return false; }
      if (pagamento) await Repo.salvarLancamentos([{ ...pagamento, contaId: selConta.value, data: inData.value }]);
      else await Repo.pagarFatura({ id: novoId, cartaoId: cartao.id, competencia: selFatura.value, contaId: selConta.value, data: inData.value });
      Utils.toast(pagamento ? 'Pagamento atualizado.' : 'Fatura paga.', 'success');
      App.Modal.close();
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: `${pagamento ? 'Pagamento da fatura' : 'Pagar fatura'}: ${cartao.nome}`, body, footer, size: 'modal-sm' });
  }

  function openForm(cartao = null) {
    const isEdit = !!cartao;
    const novoId = Utils.uid('cartao');
    const c = cartao ? { ...cartao } : { nome: '', banco: '', limite: '', diaFechamento: 10, diaVencimento: 17, cor: CORES[Repo.cartoesAll().length % CORES.length], status: 'ativo' };

    const body = Utils.el('div');
    const grid = Utils.el('div', { class: 'form-grid' });

    const fNome = ff('span-2', 'Nome do cartão');
    const inNome = Utils.el('input', { type: 'text', value: c.nome, placeholder: 'Ex: Nubank Roxinho' });
    fNome.appendChild(inNome); fNome.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe o nome do cartão.'));
    grid.appendChild(fNome);

    const fBanco = ff('', 'Banco / Instituição');
    const inBanco = Utils.el('input', { type: 'text', value: c.banco, placeholder: 'Ex: Nubank' });
    fBanco.appendChild(inBanco);
    grid.appendChild(fBanco);

    const fLimite = ff('', 'Limite total');
    const inLimite = Utils.el('input', { type: 'text', inputmode: 'decimal', value: c.limite !== '' ? String(c.limite).replace('.', ',') : '', placeholder: '0,00' });
    fLimite.appendChild(inLimite); fLimite.appendChild(Utils.el('div', { class: 'error-msg' }, 'Informe um limite válido.'));
    grid.appendChild(fLimite);

    const fFech = ff('', 'Dia de fechamento');
    const inFech = Utils.el('input', { type: 'number', min: '1', max: '31', value: c.diaFechamento });
    fFech.appendChild(inFech);
    grid.appendChild(fFech);

    const fVenc = ff('', 'Dia de vencimento');
    const inVenc = Utils.el('input', { type: 'number', min: '1', max: '31', value: c.diaVencimento });
    fVenc.appendChild(inVenc);
    grid.appendChild(fVenc);

    const fCor = ff('', 'Cor');
    const corPicker = Utils.el('div', { class: 'flex-gap', style: 'flex-wrap:wrap' });
    let corSelecionada = c.cor;
    CORES.forEach(cor => {
      const dot = Utils.el('div', { style: `width:26px;height:26px;border-radius:50%;background:${cor};cursor:pointer;border:2px solid ${cor === corSelecionada ? 'var(--text)' : 'transparent'}` });
      dot.addEventListener('click', () => { corSelecionada = cor; corPicker.querySelectorAll('div').forEach(d => d.style.border = '2px solid transparent'); dot.style.border = '2px solid var(--text)'; });
      corPicker.appendChild(dot);
    });
    fCor.appendChild(corPicker);
    grid.appendChild(fCor);

    const fStatus = ff('', 'Status');
    const segStatus = Utils.el('div', { class: 'segmented' });
    ['ativo', 'inativo'].forEach(s => {
      const b = Utils.el('button', { type: 'button', class: s === c.status ? 'active' : '' }, s === 'ativo' ? 'Ativo' : 'Inativo');
      b.addEventListener('click', () => { c.status = s; segStatus.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      segStatus.appendChild(b);
    });
    fStatus.appendChild(segStatus);
    grid.appendChild(fStatus);

    body.appendChild(grid);

    function ff(spanClass, label) {
      const wrap = Utils.el('div', { class: `form-field ${spanClass}` });
      wrap.appendChild(Utils.el('label', {}, label));
      return wrap;
    }

    const footer = Utils.el('div', { class: 'flex-gap', style: 'width:100%;justify-content:flex-end' });
    const btnCancel = Utils.el('button', { class: 'btn btn-ghost' }, 'Cancelar');
    btnCancel.addEventListener('click', () => App.Modal.close());
    const btnSave = Utils.el('button', { class: 'btn btn-primary' }, 'Salvar cartão');
    btnSave.addEventListener('click', () => Utils.executar(async () => {
      let valid = true;
      [fNome, fLimite].forEach(f => f.classList.remove('has-error'));
      if (!inNome.value.trim()) { fNome.classList.add('has-error'); valid = false; }
      const limite = Utils.parseMoneyInput(inLimite.value);
      if (!limite || limite <= 0) { fLimite.classList.add('has-error'); valid = false; }
      if (!valid) { Utils.toast('Verifique os campos destacados.', 'error'); return false; }

      const registro = {
        id: isEdit ? cartao.id : novoId,
        nome: inNome.value.trim(), banco: inBanco.value.trim(), limite,
        diaFechamento: parseInt(inFech.value, 10) || 1, diaVencimento: parseInt(inVenc.value, 10) || 1,
        cor: corSelecionada, status: c.status
      };
      await Repo.add('cartoes', registro);
      Utils.toast(isEdit ? 'Cartão atualizado com sucesso.' : 'Cartão cadastrado com sucesso.', 'success');
      App.Modal.close();
      App.refreshCurrentView();
    }, btnSave));
    footer.appendChild(btnCancel); footer.appendChild(btnSave);
    App.Modal.open({ title: isEdit ? 'Editar cartão' : 'Novo cartão', body, footer });
  }

  async function excluir(c) {
    const emUso = Repo.lancamentosCartao(c.id).length > 0;
    const msg = emUso
      ? `O cartão "${c.nome}" possui lançamentos vinculados. Excluí-lo não apaga os lançamentos, mas eles ficarão sem cartão associado. Deseja continuar?`
      : `Deseja realmente excluir o cartão "${c.nome}"?`;
    const ok = await Utils.confirmDialog(msg, 'Excluir cartão');
    if (!ok) return;
    if (!await Utils.executar(() => Repo.del('cartoes', c.id))) return;
    Utils.toast('Cartão excluído com sucesso.', 'success');
    App.refreshCurrentView();
  }

  return { render, openForm, openPagamento };
})();
