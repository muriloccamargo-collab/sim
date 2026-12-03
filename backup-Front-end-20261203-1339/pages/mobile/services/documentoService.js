
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest, resolverApiUrl } from "./api";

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

  if (Platform.OS === "web" && arquivo.file) {
    formulario.append("Arquivo", arquivo.file, arquivo.name);
  } else {
    formulario.append("Arquivo", {
      uri: arquivo.uri,
      name: arquivo.name || "documento",
      type: arquivo.mimeType || "application/octet-stream",
    });
  }

  return apiRequest("/api/Documento", {
    method: "POST",
    body: formulario,
  });
}

export function listarDocumentos(filtros = {}) {
  const pagina = filtros.pagina || 1;
  const tamanho = filtros.tamanho || 20;

  let rota = `/api/Documento?pagina=${pagina}&tamanho=${tamanho}`;

  if (filtros.status) {
    rota += `&status=${encodeURIComponent(filtros.status)}`;
  }

  return apiRequest(rota);
}

export function buscarDocumento(id) {
  return apiRequest(`/api/Documento/${id}`);
}

export function processarDocumento(id) {
  return apiRequest(`/api/Documento/${id}/processar`, {
    method: "POST",
  });
}

export function excluirDocumento(id) {
  return apiRequest(`/api/Documento/${id}`, {
    method: "DELETE",
  });
}

export function buscarExtracoes(idDocumento) {
  return apiRequest(`/api/Extracao/documento/${idDocumento}`);
}

export function buscarExtracao(idExtracao) {
  return apiRequest(`/api/Extracao/${idExtracao}`);
}

export function buscarHistorico(idDocumento) {
  return apiRequest(`/api/Documento/${idDocumento}/historico`);
}

export async function baixarDocumento(id) {
  return apiRequest(`/api/Documento/${id}/arquivo`);
}

export async function obterArquivoPreVisualizacao(
  id,
  formato,
  nomeArquivo
) {
  const idDocumento = String(id ?? "").trim();

  if (!/^\d+$/.test(idDocumento)) {
    throw new Error("ID do documento inválido.");
  }

  let extensao = String(formato || "").trim().toLowerCase();
  extensao = extensao.replace(/^\./, "");

  if (!extensao && nomeArquivo) {
    extensao = String(nomeArquivo)
      .split(".")
      .pop()
      .toLowerCase();
  }

  const formatosPdf = ["pdf", "docx", "xlsx", "tif", "tiff"];
  const formatosImagem = ["png", "jpg", "jpeg"];
  const formatosTexto = ["txt"];

  let tipo;
  let endpoint;

  if (formatosPdf.includes(extensao)) {
    tipo = "pdf";
    endpoint = "pdf";
  } else if (formatosImagem.includes(extensao)) {
    tipo = "imagem";
    endpoint = "arquivo";
  } else if (formatosTexto.includes(extensao)) {
    tipo = "texto";
    endpoint = "arquivo";
  } else {
    throw new Error(
      `O formato "${extensao || "desconhecido"}" não possui pré-visualização disponível.`
    );
  }

  const token = await AsyncStorage.getItem("@labflow/token");

  const headers = token
    ? { Authorization: `Bearer ${token}` }
    : {};

  const url =
    `${resolverApiUrl()}/api/Documento/${encodeURIComponent(idDocumento)}/${endpoint}`;

  if (Platform.OS !== "web") {
    if (tipo === "imagem") {
      return {
        tipo,
        uri: url,
        headers,
      };
    }

    return {
      tipo: "nao-suportado",
      mensagem:
        "A pré-visualização deste formato ainda não está disponível no aplicativo nativo.",
    };
  }

  const resposta = await fetch(url, { headers });

  if (!resposta.ok) {
    const corpo = await resposta.text();

    let mensagem = corpo;

    try {
      const json = corpo ? JSON.parse(corpo) : null;

      mensagem =
        json?.message ||
        json?.mensagem ||
        json?.erro ||
        json?.error ||
        json?.detail ||
        json?.title ||
        corpo;
    } catch {
      // Resposta em texto.
    }

    throw new Error(
      `Erro ${resposta.status} ao carregar o documento: ${
        mensagem || resposta.statusText
      }`
    );
  }

  const blob = await resposta.blob();

  return {
    tipo,
    blob,
  };
}
