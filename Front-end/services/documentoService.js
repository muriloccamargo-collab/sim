import { Platform } from "react-native";
import api from "./api";

const STATUS_DE_API = {
  Processando: "Processando",
  Aprovado: "Conclusão",
  Revisao: "Revisão",
  Erro: "Erro",
};

function dataBr(iso) {
  const partes = String(iso || "").slice(0, 10).split("-");
  if (partes.length !== 3) return "";
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export function documentoDeApi(d) {
  return {
    id: d.idDocumento,
    idUsuario: d.idUsuario,
    nomeUsuario: d.nomeUsuario || "",
    nome: d.nomeArquivo || "",
    tipo: d.tipoDocumento || "Outro",
    formato: d.formato || "",
    tamanho: d.tamanhoBytes ?? null,
    status: STATUS_DE_API[d.statusDocumento] || d.statusDocumento || "Revisão",
    confianca: Math.round(Number(d.nivelConfianca) || 0),
    data: dataBr(d.dataEnvio),
    numero: d.numeroDocumento ?? "",
    dataEmissao: d.dataEmissao ? dataBr(d.dataEmissao) : "",
  };
}

export async function listarDocumentos() {
  const tamanho = 100;
  const todos = [];

  for (let pagina = 1; pagina <= 50; pagina++) {
    const { data } = await api.get("/Documento", { params: { pagina, tamanho } });
    todos.push(...data);
    if (data.length < tamanho) break;
  }

  return todos.map(documentoDeApi);
}

export async function enviarDocumento(arquivo, tipo) {
  const form = new FormData();

  if (Platform.OS === "web") {
    if (arquivo.file) {
      form.append("arquivo", arquivo.file, arquivo.name);
    } else {
      const blob = await (await fetch(arquivo.uri)).blob();
      form.append("arquivo", blob, arquivo.name);
    }
  } else {
    form.append("arquivo", {
      uri: arquivo.uri,
      name: arquivo.name,
      type: arquivo.mimeType || arquivo.type || "application/octet-stream",
    });
  }

  if (tipo) form.append("tipoDocumento", tipo);

  const { data } = await api.post("/Documento", form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 120000,
  });

  return documentoDeApi(data);
}

export const processarDocumento = (id) =>
  api.post(`/Documento/${id}/processar`, null, { timeout: 180000 }).then((r) => r.data);

export const excluirDocumento = (id) => api.delete(`/Documento/${id}`);