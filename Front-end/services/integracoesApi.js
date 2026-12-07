import { api } from './api';

export async function listarIntegracoes() {
    const resposta = await api.get('/Integracao');
    return resposta.data;
}