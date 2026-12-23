/* Camada de persistência — agora falando com o Supabase (Postgres na nuvem) em vez do
   IndexedDB local. Mantém exatamente a mesma API (getAll/get/put/putMany/remove/...) usada
   pelo resto do app, então Repo.js e os módulos de tela não precisam mudar nada.
   Segurança: cada usuário só enxerga/altera as próprias linhas (Row Level Security no banco). */
const Storage = (() => {
  const STORES = ['contas', 'cartoes', 'categorias', 'lancamentos', 'orcamentos', 'metas', 'investimentos'];
  const PAGINA = 1000;

  function camelToSnake(str) { return str.replace(/[A-Z]/g, m => '_' + m.toLowerCase()); }
  function snakeToCamel(str) { return str.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase()); }

  function toRow(item) {
    const out = {};
    for (const [k, v] of Object.entries(item)) {
      if (v === undefined) continue;
      out[camelToSnake(k)] = v;
    }
    return out;
  }
  function fromRow(row) {
    if (!row) return row;
    const out = {};
    for (const [k, v] of Object.entries(row)) {
      if (k === 'user_id') continue;
      out[snakeToCamel(k)] = v;
    }
    return out;
  }

  function assertTable(store) {
    if (!STORES.includes(store)) throw new Error(`Tabela desconhecida: ${store}`);
  }

  async function openDB() { return null; } // compatibilidade com o fluxo antigo de init

  async function getAll(store) {
    assertTable(store);
    const { data, error } = await sb.from(store).select('*');
    if (error) throw error;
    if ((data || []).length < PAGINA) return (data || []).map(fromRow);
    // O servidor devolve no máximo 1.000 linhas por consulta: acima disso, lê em páginas.
    const linhas = [];
    for (let i = 0; ; i += PAGINA) {
      const pag = await sb.from(store).select('*').order('id').range(i, i + PAGINA - 1);
      if (pag.error) throw pag.error;
      linhas.push(...(pag.data || []));
      if ((pag.data || []).length < PAGINA) return linhas.map(fromRow);
    }
  }

  async function get(store, id) {
    assertTable(store);
    const { data, error } = await sb.from(store).select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return fromRow(data);
  }

  async function put(store, item) {
    assertTable(store);
    const { error } = await sb.from(store).upsert(toRow(item), { onConflict: 'id' });
    if (error) throw error;
    return item;
  }

  async function putMany(store, items) {
    assertTable(store);
    if (!items.length) return items;
    const { error } = await sb.from(store).upsert(items.map(toRow), { onConflict: 'id' });
    if (error) throw error;
    return items;
  }

  async function remove(store, id) {
    assertTable(store);
    const { error } = await sb.from(store).delete().eq('id', id);
    if (error) throw error;
    return true;
  }

  async function removeMany(store, ids) {
    assertTable(store);
    for (let i = 0; i < ids.length; i += 100) { // em lotes, para o endereço da consulta não ficar longo demais
      const { error } = await sb.from(store).delete().in('id', ids.slice(i, i + 100));
      if (error) throw error;
    }
    return true;
  }

  async function clearStore(store) {
    assertTable(store);
    const { error } = await sb.from(store).delete().not('id', 'is', null);
    if (error) throw error;
    return true;
  }

  async function exportAll() {
    const data = {};
    for (const store of STORES) data[store] = await getAll(store);
    data._meta = { exportadoEm: new Date().toISOString(), app: 'FinanceControl' };
    return data;
  }

  async function importAll(data) {
    if (!data || typeof data !== 'object') throw new Error('Arquivo de backup inválido.');
    const stores = STORES.filter(s => Array.isArray(data[s]));
    if (stores.some(s => data[s].some(item => !item || typeof item !== 'object' || !item.id))) throw new Error('Arquivo de backup inválido.');
    // Primeiro grava tudo o que está no arquivo; só depois remove o que não está nele.
    // Se a conexão cair no meio, nada do que existia foi apagado e basta repetir.
    for (const store of stores) await putMany(store, data[store]);
    for (const store of [...stores].reverse()) { // lançamentos antes das categorias e contas que eles usam
      const manter = new Set(data[store].map(i => i.id));
      await removeMany(store, (await getAll(store)).map(i => i.id).filter(id => !manter.has(id)));
    }
    return true;
  }

  async function wipeAll() {
    for (const store of STORES) await clearStore(store);
  }

  return {
    STORES, openDB, getAll, get, put, putMany, remove, removeMany, clearStore,
    exportAll, importAll, wipeAll,
    get isUsingLocalStorage() { return false; }
  };
})();
