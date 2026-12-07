// Cliente HTTP do mobile, ligado ao backend do LabFlow (mesma API do desktop).
//
// O app do "sim" chamava a API com um fetch próprio e uma lista de campos
// própria. O LabFlow usa o axios de services/api.js, com o mesmo token e o
// mesmo formato do desktop. Aqui só repassamos a chamada; as conversões
// ficam em services/adaptador.js.

import api from "../../../services/api";
import { storage } from "../../../services/storage";

const CHAVE_TOKEN = "token";

export async function guardarToken(token) {
  await storage.set(CHAVE_TOKEN, token);
}

export async function lerToken() {
  return storage.get(CHAVE_TOKEN);
}

export async function removerToken() {
  await storage.remove(CHAVE_TOKEN);
}

export async function apiRequest(caminho, config = {}) {
  const {
    public: rotaPublica = false,
    method = "GET",
    body,
    responseType,
    headers = {},
  } = config;

  const ehFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  // O axios do desktop já monta o baseURL (/api) e manda o token.
  const resposta = await api.request({
    url: caminho,
    method,
    data: body,
    responseType,
    headers: {
      ...(ehFormData ? {} : { "Content-Type": "application/json" }),
      ...(rotaPublica ? { Authorization: undefined } : {}),
      ...headers,
    },
  });

  return resposta.data;
}

export default apiRequest;
