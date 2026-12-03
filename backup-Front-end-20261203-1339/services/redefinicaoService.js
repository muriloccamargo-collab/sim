import api from './api';

export async function solicitarRedefinicao(email) {
  const resposta = await api.post('/Usuario/esqueci-senha', { email });
  return resposta.data;
}

export async function redefinirSenha(email, codigo, novaSenha) {
  const resposta = await api.post('/Usuario/redefinir-senha', {
    email,
    codigo,
    novaSenha,
  });
  return resposta.data;
}