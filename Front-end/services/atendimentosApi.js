import api, { mensagemErro } from './api';

const obterLista = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.dados)) return data.dados;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.itens)) return data.itens;
  if (Array.isArray(data?.resultados)) return data.resultados;
  if (Array.isArray(data?.value)) return data.value;
  return [];
};

const normalizar = (item) => {
  const a = item || {};
  const solicitante = a.solicitante ?? a.Solicitante ?? a.cliente ?? a.Cliente ?? '';
  return {
    ...a,
    id: a.id ?? a.Id ?? a.idAtendimento ?? a.IdAtendimento,
    protocolo: a.protocolo ?? a.Protocolo ?? '',
    assunto: a.assunto ?? a.Assunto ?? '',
    categoria: a.categoria ?? a.Categoria ?? '',
    tipo: a.tipo ?? a.Tipo ?? a.categoria ?? a.Categoria ?? '',
    prioridade: a.prioridade ?? a.Prioridade ?? 'media',
    documento: a.documento ?? a.Documento ?? '',
    descricao: a.descricao ?? a.Descricao ?? '',
    solicitante,
    cliente: solicitante,
    email: a.email ?? a.Email ?? '',
    responsavel: a.responsavel ?? a.Responsavel ?? '',
    status: a.status ?? a.Status ?? 'aberto',
    criadoEm: a.criadoEm ?? a.CriadoEm ?? a.data ?? a.Data ?? null,
    atualizadoEm: a.atualizadoEm ?? a.AtualizadoEm ?? null,
    historico: a.historico ?? a.Historico ?? []
  };
};

const executar = async (requisicao, padrao) => {
  try {
    const { data } = await requisicao();
    return data;
  } catch (e) {
    throw new Error(mensagemErro(e, padrao));
  }
};

export const atendimentosApi = {
  listar: async () => obterLista(await executar(() => api.get('/atendimentos'), 'Não foi possível carregar os atendimentos.')).map(normalizar),
  obter: async (id) => normalizar(await executar(() => api.get(`/atendimentos/${id}`), 'Não foi possível carregar o atendimento.')),
  criar: async (dados) => normalizar(await executar(() => api.post('/atendimentos', dados), 'Não foi possível registrar o atendimento.')),
  atualizarStatus: async (id, status) => normalizar(await executar(() => api.patch(`/atendimentos/${id}/status`, { status }), 'Não foi possível atualizar o status.'))
};