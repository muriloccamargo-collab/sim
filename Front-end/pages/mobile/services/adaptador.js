// Conversões entre a API do LabFlow e o formato usado pelas telas mobile.
//
// O desktop trabalha com os nomes do backend (id, nome, status, criadoEm...).
// As telas mobile (vindas do app "sim") renderizam outros nomes
// (idDocumento, nomeArquivo, statusDocumento...). Aqui os dois mundos se
// encontram, sem tocar no visual das telas.

const STATUS_PARA_MOBILE = {
  aprovado: "Aprovado",
  revisao: "Revisao",
  "em revisao": "Revisao",
  processando: "Processando",
  erro: "Erro",
  pendente: "Processando",
  reprovado: "Erro",
  rejeitado: "Erro",
};

export function statusParaMobile(status) {
  const chave = String(status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  return STATUS_PARA_MOBILE[chave] || status || "Processando";
}

function pegar(objeto, ...chaves) {
  for (const chave of chaves) {
    const valor = objeto?.[chave];

    if (valor !== undefined && valor !== null) return valor;
  }

  return undefined;
}

// Aceita a lista crua, paginada ou embrulhada.
export function extrairLista(resposta) {
  if (Array.isArray(resposta)) return resposta;

  if (!resposta || typeof resposta !== "object") return [];

  return (
    resposta.dados ||
    resposta.items ||
    resposta.itens ||
    resposta.documentos ||
    resposta.usuarios ||
    resposta.resultados ||
    resposta.$values ||
    []
  );
}

export function documentoParaMobile(item) {
  if (!item) return null;

  const id = pegar(item, "idDocumento", "IdDocumento", "id", "Id");

  return {
    ...item,
    idDocumento: id,
    id,
    nomeArquivo:
      pegar(item, "nomeArquivo", "NomeArquivo", "nome", "Nome") ||
      "Documento sem nome",
    formato: pegar(item, "formato", "Formato") || "",
    tamanhoBytes:
      pegar(item, "tamanhoBytes", "TamanhoBytes", "tamanho", "Tamanho") || 0,
    tipoDocumento:
      pegar(item, "tipoDocumento", "TipoDocumento", "tipo", "Tipo") || "",
    dataEnvio:
      pegar(item, "dataEnvio", "DataEnvio", "criadoEm", "CriadoEm") || null,
    statusDocumento: statusParaMobile(
      pegar(item, "statusDocumento", "StatusDocumento", "status", "Status")
    ),
    nivelConfianca: pegar(
      item,
      "nivelConfianca",
      "NivelConfianca",
      "confianca",
      "Confianca"
    ),
  };
}

export function documentosParaMobile(lista) {
  return extrairLista(lista).map(documentoParaMobile).filter(Boolean);
}

export function usuarioParaMobile(item) {
  if (!item) return null;

  return {
    ...item,
    idUsuario: pegar(item, "idUsuario", "IdUsuario", "id", "Id"),
    nome: pegar(item, "nome", "Nome") || "",
    email: pegar(item, "email", "Email") || "",
    cargo: pegar(item, "cargo", "Cargo") || "",
    perfilAcesso: pegar(item, "perfilAcesso", "PerfilAcesso") || "",
    telefone: pegar(item, "telefone", "Telefone") || "",
    ativo: pegar(item, "ativo", "Ativo") ?? true,
  };
}

export function usuariosParaMobile(lista) {
  return extrairLista(lista).map(usuarioParaMobile).filter(Boolean);
}
