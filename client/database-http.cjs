// Authenticated, bounded REST transport. Never log URLs containing ID tokens.
function createDatabaseHttp({ baseUrl, getToken, fetchImpl = fetch, timeoutMs = 10000 }) {
  const base = new URL(baseUrl);
  if (base.protocol !== 'https:' || base.username || base.password ||
      !/\.(firebaseio\.com|firebasedatabase\.app)$/.test(base.hostname)) {
    throw new Error('Endereço HTTPS do Firebase inválido.');
  }
  return async function databaseHttp(path, options = {}) {
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(Object.assign(new Error('O banco não respondeu a tempo. Tente novamente; a operação pode ter sido recebida.'), { code: 'database/unavailable' }));
      }, timeoutMs);
    });
    const perform = async () => {
      const token = await getToken();
      if (controller.signal.aborted) throw new Error('Operação cancelada.');
      const segments = String(path || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');
      const url = new URL(base);
      url.pathname = '/' + segments + '.json';
      url.search = new URLSearchParams({ auth: token }).toString();
      const response = await fetchImpl(url.href, {
        ...options, signal: controller.signal, cache: 'no-store', redirect: 'error',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!response.ok) {
        const denied = response.status === 401 || response.status === 403;
        throw Object.assign(new Error(denied ? 'Sem permissão para esta operação.' : 'O serviço de grupos está temporariamente indisponível.'), {
          code: denied ? 'PERMISSION_DENIED' : 'database/unavailable'
        });
      }
      return response.json();
    };
    try { return await Promise.race([perform(), timeout]); }
    catch (error) {
      if (error.code) throw error;
      throw Object.assign(new Error('Não foi possível acessar o banco por HTTPS. Verifique a conexão e tente novamente.'), { code: 'database/unavailable' });
    } finally { clearTimeout(timer); }
  };
}
module.exports = { createDatabaseHttp };
