import { Platform } from "react-native";

import { apiRequest } from "./api";
import { documentosParaMobile, extrairLista } from "./adaptador";

const LIMITE_DOCUMENTO = 20 * 1024 * 1024;

export async function enviarDocumento(arquivo, tipoDocumento = "") {
  if (!arquivo?.uri && !arquivo?.file) {
    throw new Error("O arquivo selecionado não possui um endereço válido.");
  }

  const tamanho = Number(arquivo.size || 0);

  if (tamanho > LIMITE_DOCUMENTO) {
    throw new Error("O arquivo ultrapassa o limite de 20 MB permitido pela API.");
  }

  const formulario = new FormData();

  formulario.append("TipoDocumento", tipoDocumento || "");

  if (arquivo.file) {
    formulario.append("Arquivo", arquivo.file, arquivo.name);
  } else {
    formulario.append("Arquivo", {
      uri: arquivo.uri,
      name: arquivo.name || "documento",
      type: arquivo.mimeType || "application/octet-stream",
    });
  }

  return apiRequest("/Documento", { method: "POST", body: formulario });
}

export async function listarDocumentos(filtros = {}) {
  const pagina = filtros.pagina || 1;
  const tamanho = filtros.tamanho || 20;

  let rota = `/Documento?pagina=${pagina}&tamanho=${tamanho}`;

  if (filtros.status) {
    rota += `&status=${encodeURIComponent(filtros.status)}`;
  }

  return documentosParaMobile(await apiRequest(rota));
}

export async function buscarDocumento(id) {
  return documentosParaMobile([await apiRequest(`/Documento/${id}`)])[0];
}

export function processarDocumento(id, camposSolicitados) {
  return apiRequest(`/Documento/${id}/processar`, {
    method: "POST",
    // OCR + IA podem levar mais de um minuto numa foto de celular.
    timeout: 180000,
    body: camposSolicitados?.length
      ? JSON.stringify({ camposSolicitados })
      : undefined,
  });
}

export function excluirDocumento(id) {
  return apiRequest(`/Documento/${id}`, { method: "DELETE" });
}

export async function buscarExtracoes(idDocumento) {
  return extrairLista(await apiRequest(`/Extracao/documento/${idDocumento}`));
}

export function buscarExtracao(idExtracao) {
  return apiRequest(`/Extracao/${idExtracao}`);
}

// Salva a extração revisada/editada à mão (botão "Salvar Análise").
// A API expõe POST /Extracao, que cria uma extração nova para o documento.
export function salvarExtracao(dados) {
  return apiRequest("/Extracao", {
    method: "POST",
    body: JSON.stringify(dados),
  });
}

export async function buscarHistorico(idDocumento) {
  return extrairLista(await apiRequest(`/Documento/${idDocumento}/historico`));
}

// ---------------------------------------------------------------
// Pré-visualização
// ---------------------------------------------------------------

const FORMATOS_PDF = ["pdf", "docx", "xlsx", "tif", "tiff"];
const FORMATOS_IMAGEM = ["png", "jpg", "jpeg"];
const FORMATOS_TEXTO = ["txt"];

function extensaoDe(formato, nomeArquivo) {
  let extensao = String(formato || "").trim().toLowerCase().replace(/^\./, "");

  if (!extensao && nomeArquivo) {
    extensao = String(nomeArquivo).split(".").pop().toLowerCase();
  }

  return extensao;
}

export function urlDeVisualizacao(id, extensao) {
  return FORMATOS_PDF.includes(extensao)
    ? `/Documento/${id}/pdf`
    : `/Documento/${id}/arquivo`;
}

export async function obterArquivoPreVisualizacao(id, formato, nomeArquivo) {
  const idDocumento = String(id ?? "").trim();

  if (!/^\d+$/.test(idDocumento)) {
    throw new Error("ID do documento inválido.");
  }

  const extensao = extensaoDe(formato, nomeArquivo);

  let tipo;

  if (FORMATOS_PDF.includes(extensao)) tipo = "pdf";
  else if (FORMATOS_IMAGEM.includes(extensao)) tipo = "imagem";
  else if (FORMATOS_TEXTO.includes(extensao)) tipo = "texto";
  else {
    throw new Error(
      `O formato "${extensao || "desconhecido"}" não possui pré-visualização disponível.`
    );
  }

  const rota = urlDeVisualizacao(idDocumento, extensao);

  // No celular o arquivo NÃO é baixado aqui: a tela usa a rota direto
  // (imagem com o token no cabeçalho do <Image>, PDF baixado uma única vez
  // para o WebView). Baixar aqui também fazia o mesmo arquivo ser baixado
  // duas vezes antes de aparecer.
  if (Platform.OS !== "web") {
    return { tipo, blob: null, url: rota };
  }

  const blob = await apiRequest(rota, {
    responseType: "blob",
  });

  // "url" é a rota relativa na API: no celular ela é usada como endereço
  // da imagem (com o token no cabeçalho); na web o chamador troca pelo
  // endereço do blob, porque <Image> no navegador não manda Authorization.
  return { tipo, blob, url: rota };
}
