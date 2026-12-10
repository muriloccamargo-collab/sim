// Regras de apresentação das telas mobile.
//
// O desktop espalha map/filter por dentro dos componentes. Aqui as mesmas
// contas (indicadores, série do gráfico, documentos filtrados) ficam em
// funções puras, testáveis, e as telas só renderizam o resultado — sem
// perder nada do visual mobile.

import {
  formatarConfianca,
  formatarData,
  formatarTamanho,
  statusParaInterface,
} from "./formatadores";

// ---------------------------------------------------------------
// Documentos
// ---------------------------------------------------------------

// Documento como as telas mobile exibem (Validacao, Atendimento, Dashboard).
export function normalizarDocumento(doc) {
  if (!doc) return null;

  return {
    id: String(doc.idDocumento),
    idDocumento: doc.idDocumento,
    nome: doc.nomeArquivo || "Documento sem nome",
    tamanho: formatarTamanho(doc.tamanhoBytes),
    formato: (doc.formato || "").toUpperCase(),
    tipo: doc.tipoDocumento,
    data: formatarData(doc.dataEnvio),
    dataOriginal: doc.dataEnvio,
    statusApi: doc.statusDocumento,
    confianca: doc.nivelConfianca,
    // Decisão do revisor. Precisam ser repassadas explicitamente porque
    // esta função monta um objeto novo: sem elas o card de Atendimento
    // não tem como mostrar o aviso de correção.
    ultimoResultado: doc.ultimoResultado ?? null,
    ultimasObservacoes: doc.ultimasObservacoes ?? null,
    dataUltimaDecisao: doc.dataUltimaDecisao ?? null,
    ...statusParaInterface(doc.statusDocumento),
  };
}

export function normalizarDocumentos(documentos = []) {
  return documentos.map(normalizarDocumento).filter(Boolean);
}

// Filtros das abas (Todos / Processando / Revisando / Aprovados / Erros).
export function filtrarPorStatus(documentos = [], filtro = "Todos") {
  if (!filtro || filtro === "Todos") return documentos;

  return documentos.filter(
    (documento) => documento.rotulo === filtro
  );
}

// Busca por nome do arquivo (aceita acento e maiúscula).
export function normalizarTexto(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function pesquisarDocumentos(documentos = [], termo = "") {
  const alvo = normalizarTexto(termo);

  if (!alvo) return documentos;

  return documentos.filter((documento) =>
    normalizarTexto(documento.nome).includes(alvo)
  );
}

// ---------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------

// Indicadores do topo do Dashboard.
export function calcularIndicadores(documentos = [], pendentes = 0) {
  const total = documentos.length;

  const comConfianca = documentos.filter(
    (doc) =>
      doc.nivelConfianca !== null &&
      doc.nivelConfianca !== undefined
  );

  const mediaConfianca =
    comConfianca.length > 0
      ? comConfianca.reduce(
          (soma, doc) => soma + Number(doc.nivelConfianca),
          0
        ) / comConfianca.length
      : null;

  const aprovados = documentos.filter(
    (doc) => doc.statusDocumento === "Aprovado"
  ).length;

  return [
    {
      titulo: String(total),
      descricao: "Documentos enviados",
      icone: "document-text-outline",
      corDark: "#4AF272",
      corLight: "#169447",
      tipo: "documentos",
    },
    {
      titulo: formatarConfianca(mediaConfianca),
      descricao: "Confiança média da IA",
      icone: "analytics-outline",
      corDark: "#4AF272",
      corLight: "#169447",
      tipo: "precisao",
    },
    {
      titulo: String(aprovados),
      descricao: "Documentos aprovados",
      icone: "checkmark-done-outline",
      corDark: "#FFAE6B",
      corLight: "#FF963D",
      tipo: "aprovados",
    },
    {
      titulo: String(pendentes),
      descricao: "Aguardando revisão",
      icone: "eye-outline",
      corDark: "#6BB0FF",
      corLight: "#398BFF",
      tipo: "revisao",
    },
  ];
}

const MESES_CURTOS = [
  "Jan", "Fev", "Mar", "Abr",
  "Mai", "Jun", "Jul", "Ago",
  "Set", "Out", "Nov", "Dez",
];

// Série do gráfico de barras: documentos enviados por mês.
export function calcularSerieMensal(
  documentos = [],
  periodoGrafico = 6,
  agora = new Date()
) {
  const baldes = [];

  for (let i = periodoGrafico - 1; i >= 0; i -= 1) {
    const data = new Date(
      agora.getFullYear(),
      agora.getMonth() - i,
      1
    );

    baldes.push({
      mes: MESES_CURTOS[data.getMonth()],
      chave: `${data.getFullYear()}-${data.getMonth()}`,
      quantidade: 0,
    });
  }

  documentos.forEach((doc) => {
    if (!doc.dataEnvio) return;

    const data = new Date(doc.dataEnvio);

    if (Number.isNaN(data.getTime())) return;

    const chave = `${data.getFullYear()}-${data.getMonth()}`;

    const balde = baldes.find((item) => item.chave === chave);

    if (balde) {
      balde.quantidade += 1;
    }
  });

  const maior = Math.max(
    1,
    ...baldes.map((item) => item.quantidade)
  );

  return baldes.map((item) => ({
    mes: item.mes,
    quantidade: item.quantidade,
    valor: (item.quantidade / maior) * 100,
  }));
}

// Dias da semana curtos, de domingo a sábado (mesma ordem do desktop).
const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// Série do gráfico de barras: documentos enviados por dia, na semana
// corrente (de domingo 00:00 até agora). É o mesmo recorte do desktop:
// "Esta semana" = semana corrente, não uma janela móvel de 7 dias.
export function calcularSerieSemanal(documentos = [], agora = new Date()) {
  const inicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());

  // Recua até domingo.
  inicio.setDate(inicio.getDate() - inicio.getDay());
  inicio.setHours(0, 0, 0, 0);

  const baldes = [];

  for (let i = 0; i < 7; i += 1) {
    const data = new Date(inicio);
    data.setDate(inicio.getDate() + i);

    baldes.push({
      dia: DIAS_CURTOS[data.getDay()],
      chave: `${data.getFullYear()}-${data.getMonth()}-${data.getDate()}`,
      quantidade: 0,
    });
  }

  documentos.forEach((doc) => {
    if (!doc.dataEnvio) return;

    const data = new Date(doc.dataEnvio);

    if (Number.isNaN(data.getTime())) return;

    const chave = `${data.getFullYear()}-${data.getMonth()}-${data.getDate()}`;
    const balde = baldes.find((item) => item.chave === chave);

    if (balde) {
      balde.quantidade += 1;
    }
  });

  const maior = Math.max(1, ...baldes.map((item) => item.quantidade));

  return baldes.map((item) => ({
    dia: item.dia,
    quantidade: item.quantidade,
    valor: (item.quantidade / maior) * 100,
  }));
}

// Escala do eixo Y (para o rótulo 4/3/2/1/0 do gráfico).
export function escalaDaSerie(serie = []) {
  return Math.max(1, ...serie.map((item) => item.quantidade));
}

// Últimos documentos enviados, no formato do card do Dashboard.
export function documentosRecentes(documentos = [], quantidade = 3) {
  return documentos.slice(0, quantidade).map((doc) => {
    const status = statusParaInterface(doc.statusDocumento);

    return {
      id: String(doc.idDocumento),
      nome: doc.nomeArquivo,
      formato: (doc.formato || "").toUpperCase(),
      tamanho: formatarTamanho(doc.tamanhoBytes),
      status,
    };
  });
}
