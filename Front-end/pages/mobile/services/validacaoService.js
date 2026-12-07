import { apiRequest } from "./api";
import { extrairLista } from "./adaptador";

// Fila de revisão do backend do LabFlow (ValidacaoController).
// Cada item traz idValidacao, idExtracao, idDocumento, nomeArquivo,
// tipoDocumento, nivelConfianca e dataExtracao.

export async function listarValidacoesPendentes() {
  return extrairLista(await apiRequest("/Validacao/pendentes"));
}

export function buscarValidacao(id) {
  return apiRequest(`/Validacao/${id}`);
}

// dados = { resultado: "Aprovado" | "Correcao necessaria" | "Reprovado",
//           observacoes, dadosCorrigidos }
export function decidirValidacao(id, dados) {
  return apiRequest(`/Validacao/${id}`, {
    method: "PUT",
    body: JSON.stringify(dados),
  });
}
