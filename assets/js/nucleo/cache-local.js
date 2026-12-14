/* ================= Dados guardados no navegador (v6.28) =================
 * Para gastar o mínimo da cota de leituras do Firebase, o GEDI guarda no navegador (IndexedDB, banco "gedi-cache")
 * os dados que se repetem entre aberturas — por enquanto, os blocos das associações da assistência — e só relê do
 * servidor o que mudou de versão. É o mesmo que a pessoa já vê na tela (CPF mascarado; nada de pag_privado).
 *
 * Tudo é apagado quando:
 *  - a pessoa sai pelo GEDI, a sessão termina (30 minutos sem uso ou 8 horas) ou outra conta entra;
 *  - o GEDI abre sem sessão (navegador fechado e aberto de novo, aba nova): apaga antes do login;
 *  - no login, se o que está guardado é de outra pessoa, de outros perfis, de outro formato ou tem mais de 8 horas.
 * Sem IndexedDB (navegação privada em alguns navegadores), tudo funciona, só lendo do servidor.
 */
const CACHE_FORMATO = 1;
const CACHE_MAX_MS = 8 * 60 * 60 * 1000;
const CHAVE_CACHE_DONO = 'gedi.cache.dono';     // localStorage: { email, perfis, formato, em }
const CacheLocal = (() => {
  let banco = null;
  function abrir(){
    if(banco) return banco;
    banco = new Promise(res => {
      try {
        if(!window.indexedDB) return res(null);
        const r = indexedDB.open('gedi-cache', 1);
        r.onupgradeneeded = () => { try { r.result.createObjectStore('kv'); } catch(e){} };
        r.onsuccess = () => res(r.result);
        r.onerror = r.onblocked = () => res(null);
      } catch(e){ res(null); }
    });
    return banco;
  }
  async function operar(modo, fn){
    const d = await abrir();
    if(!d) return null;
    return new Promise(res => {
      try {
        const tx = d.transaction('kv', modo), pedido = fn(tx.objectStore('kv'));
        tx.oncomplete = () => res(pedido && 'result' in pedido ? pedido.result : null);
        tx.onerror = tx.onabort = () => res(null);
      } catch(e){ res(null); }
    });
  }
  const lerDono = () => { try { return JSON.parse(localStorage.getItem(CHAVE_CACHE_DONO) || 'null'); } catch(e){ return null; } };
  return {
    ler: chave => operar('readonly', st => st.get(chave)),
    gravar: (chave, valor) => operar('readwrite', st => st.put(valor, chave)),
    apagar: chave => operar('readwrite', st => st.delete(chave)),
    async limpar(){
      try { localStorage.removeItem(CHAVE_CACHE_DONO); } catch(e){}
      await operar('readwrite', st => st.clear());
    },
    // no login: o guardado só vale para a mesma pessoa, com os mesmos perfis, no mesmo formato e por até 8 horas
    async conferirDono(email, perfis){
      const d = lerDono(), assinatura = [...(perfis || [])].sort().join(',');
      if(!d || d.email !== email || d.perfis !== assinatura || d.formato !== CACHE_FORMATO || Date.now() - (d.em || 0) > CACHE_MAX_MS){
        await this.limpar();
        try { localStorage.setItem(CHAVE_CACHE_DONO, JSON.stringify({ email, perfis: assinatura, formato: CACHE_FORMATO, em: Date.now() })); } catch(e){}
      }
    },
  };
})();
// limpa sem passar de meio segundo (antes de recarregar a página)
function limparCacheLocal(){ return Promise.race([CacheLocal.limpar(), new Promise(r => setTimeout(r, 500))]); }
