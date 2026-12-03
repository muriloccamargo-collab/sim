import { Platform } from 'react-native';

const BASE_URL = Platform.select({
  android: 'http://10.0.2.2:5239',
  default: 'http://localhost:5239',
});

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`Erro ${res.status}`);
  }
  if (res.status === 204) return null;
  const texto = await res.text();
  return texto ? JSON.parse(texto) : null;
}

export const atendimentosApi = {
  listar: () => request('/api/atendimentos'),
  obter: (id) => request(`/api/atendimentos/${id}`),
  criar: (dados) =>
    request('/api/atendimentos', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),
  atualizarStatus: (id, status) =>
    request(`/api/atendimentos/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  historico: (id) => request(`/api/atendimentos/${id}/historico`),
};