const DIA_MS = 86400000;
const MIN_POR_DOC = 5;
const DIAS_PERIODO = { '7d': 7, '30d': 30, '90d': 90 };

const pad = (n) => String(n).padStart(2, '0');
const primeiro = (...valores) => valores.find((v) => v !== undefined && v !== null && v !== '');

function lerDataHora(texto) {
  const m = /(\d{2})\/(\d{2})\/(\d{4})(?:\D+(\d{2}):(\d{2}))?/.exec(String(texto || ''));
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0));
}

function statusDe(texto) {
  const s = String(texto || '').toLowerCase();
  if (/rejeit|erro|falh|recus/.test(s)) return 'rejeitado';
  if (/valid|conclu|aprov|finaliz/.test(s)) return 'validado';
  if (/anali|process|revis/.test(s)) return 'emAnalise';
  return 'pendente';
}

export function normalizarDocumento(d, i) {
  const bruta = primeiro(
    d.dataUpload,
    d.dataImportacao,
    d.dataCriacao,
    d.criadoEm,
    d.createdAt,
    d.data,
    d.date
  );
  const data = bruta ? new Date(bruta) : null;
  const usuario = primeiro(d.usuarioNome, d.nomeUsuario, d.responsavel, d.enviadoPor, d.usuario, '');
  return {
    id: String(primeiro(d.id, d.idDocumento, i)),
    nome: String(primeiro(d.nome, d.nomeArquivo, d.name, d.titulo, '')),
    tipo: String(primeiro(d.tipo, d.tipoDocumento, d.type, 'Outro')),
    status: statusDe(primeiro(d.status, d.situacao, d.estado, '')),
    data: data && !isNaN(data.getTime()) ? data : null,
    usuario: typeof usuario === 'string' ? usuario : '',
  };
}

function contarStatus(lista) {
  const total = { validado: 0, emAnalise: 0, pendente: 0, rejeitado: 0 };
  lista.forEach((d) => {
    total[d.status] += 1;
  });
  return total;
}

function contarPorDia(lista) {
  const dias = [0, 0, 0, 0, 0, 0, 0];
  lista.forEach((d) => {
    if (d.data) dias[(d.data.getDay() + 6) % 7] += 1;
  });
  return dias;
}

function contarPor(lista, chave) {
  const mapa = new Map();
  lista.forEach((d) => mapa.set(d[chave], (mapa.get(d[chave]) || 0) + 1));
  return Array.from(mapa, ([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor);
}

function contarPorTipo(lista) {
  const ordenado = contarPor(lista, 'tipo');
  if (ordenado.length <= 5) return ordenado;
  const resto = ordenado.slice(4).reduce((soma, item) => soma + item.valor, 0);
  return [...ordenado.slice(0, 4), { nome: 'Outros', valor: resto }];
}

function contarMensal(lista, agora) {
  const hoje = new Date(agora);
  const meses = Array.from({ length: 12 }, (_, i) => {
    const ref = new Date(hoje.getFullYear(), hoje.getMonth() - (11 - i), 1);
    return { ano: ref.getFullYear(), mes: ref.getMonth(), valor: 0 };
  });
  lista.forEach((d) => {
    if (!d.data) return;
    const alvo = meses.find((m) => m.ano === d.data.getFullYear() && m.mes === d.data.getMonth());
    if (alvo) alvo.valor += 1;
  });
  return meses.map((m) => ({ mes: m.mes, valor: m.valor }));
}

function variacao(atual, anterior) {
  if (!anterior) return atual ? '+100%' : '+0%';
  const pct = Math.round(((atual - anterior) / anterior) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}%`;
}

function precisao(status) {
  const base = status.validado + status.rejeitado;
  return base === 0 ? 0 : Math.round((status.validado / base) * 1000) / 10;
}

export function montarDashboard(documentos, periodo, agora = Date.now()) {
  const todos = (documentos || []).map(normalizarDocumento);
  const dias = DIAS_PERIODO[periodo] || 30;
  const inicio = agora - dias * DIA_MS;
  const inicioAnterior = inicio - dias * DIA_MS;
  const datados = todos.filter((d) => d.data);
  const semData = datados.length === 0;

  const atual = semData ? todos : datados.filter((d) => d.data.getTime() >= inicio);
  const anterior = semData
    ? []
    : datados.filter((d) => d.data.getTime() >= inicioAnterior && d.data.getTime() < inicio);

  const statusAtual = contarStatus(atual);
  const statusAnterior = contarStatus(anterior);

  const recentes = [...todos]
    .sort((a, b) => (b.data ? b.data.getTime() : 0) - (a.data ? a.data.getTime() : 0))
    .slice(0, 4)
    .map((d) => ({
      id: d.id,
      document: d.nome,
      type: d.tipo,
      status: d.status === 'validado' ? 'concluido' : d.status === 'rejeitado' ? 'erro' : 'emProcesso',
      date: d.data || new Date(agora),
      user: d.usuario || '-',
    }));

  return {
    kpis: {
      processed: atual.length,
      accuracy: precisao(statusAtual),
      saved: Math.round((atual.length * MIN_POR_DOC) / 60),
      inProgress: statusAtual.emAnalise,
      queue: statusAtual.pendente,
      dProcessed: variacao(atual.length, anterior.length),
      dAccuracy: variacao(precisao(statusAtual), precisao(statusAnterior)),
      dValidado: variacao(statusAtual.validado, statusAnterior.validado),
      dPendente: variacao(statusAtual.pendente, statusAnterior.pendente),
      dRejeitado: variacao(statusAtual.rejeitado, statusAnterior.rejeitado),
    },
    status: statusAtual,
    porDia: contarPorDia(atual),
    validadosPorDia: contarPorDia(atual.filter((d) => d.status === 'validado')),
    porTipo: contarPorTipo(atual),
    rejeitadosPorTipo: contarPorTipo(atual.filter((d) => d.status === 'rejeitado')),
    mensal: contarMensal(todos, agora),
    atividades: recentes,
  };
}

export function montarIntegracoes(lista, agora = Date.now()) {
  const itens = (Array.isArray(lista) ? lista : []).map((i) => ({
    nome: String(i.nome || ''),
    conectado: !!i.conectado,
    sync: lerDataHora(i.sync),
  }));

  const total = itens.length;
  const conectadas = itens.filter((i) => i.conectado).length;
  const desconectadas = total - conectadas;
  const comSync = itens.filter((i) => i.sync);
  const maisRecente = comSync.reduce(
    (a, b) => (!a || b.sync.getTime() > a.sync.getTime() ? b : a),
    null
  );
  const diasDesde = (i) => Math.max(0, Math.floor((agora - i.sync.getTime()) / DIA_MS));

  const mapaData = new Map();
  comSync.forEach((i) => {
    const dia = new Date(i.sync.getFullYear(), i.sync.getMonth(), i.sync.getDate());
    const chave = dia.getTime();
    const atual = mapaData.get(chave) || {
      rotulo: `${pad(dia.getDate())}/${pad(dia.getMonth() + 1)}`,
      valor: 0,
    };
    atual.valor += 1;
    mapaData.set(chave, atual);
  });
  const porData = Array.from(mapaData.entries())
    .sort((a, b) => a[0] - b[0])
    .slice(-7)
    .map(([, v]) => v);

  const idade = [
    { chave: 'dx.b.ate1', valor: comSync.filter((i) => diasDesde(i) <= 1).length },
    { chave: 'dx.b.ate7', valor: comSync.filter((i) => diasDesde(i) >= 2 && diasDesde(i) <= 7).length },
    { chave: 'dx.b.ate30', valor: comSync.filter((i) => diasDesde(i) >= 8 && diasDesde(i) <= 30).length },
    { chave: 'dx.b.mais30', valor: comSync.filter((i) => diasDesde(i) > 30).length },
    { chave: 'dx.b.nunca', valor: itens.length - comSync.length },
  ];

  const desatualizadas = [...comSync]
    .sort((a, b) => a.sync.getTime() - b.sync.getTime())
    .slice(0, 5)
    .map((i) => ({ nome: i.nome, valor: diasDesde(i) }));

  return {
    total,
    conectadas,
    desconectadas,
    taxaConexao: total === 0 ? 0 : Math.round((conectadas / total) * 1000) / 10,
    pctDesconectadas: total === 0 ? 0 : Math.round((desconectadas / total) * 100),
    maisRecente: maisRecente ? { nome: maisRecente.nome, data: maisRecente.sync } : null,
    porData,
    idade,
    desatualizadas,
  };
}

export function montarAtendimentos(lista, agora = Date.now()) {
  const itens = (Array.isArray(lista) ? lista : []).map((a) => ({
    tipo: String(a.tipo || 'Outro'),
    prioridade: String(a.prioridade || ''),
    cliente: String(a.cliente || ''),
    data: lerDataHora(a.data),
  }));

  const total = itens.length;
  const alta = itens.filter((a) => a.prioridade === 'Alta').length;
  const clientes = new Set(itens.map((a) => a.cliente).filter(Boolean)).size;
  const tipos = contarPor(itens, 'tipo');

  return {
    total,
    alta,
    pctAlta: total === 0 ? 0 : Math.round((alta / total) * 100),
    clientes,
    mediaPorCliente: clientes === 0 ? 0 : Math.round((total / clientes) * 10) / 10,
    tipoTop: tipos[0] || { nome: '-', valor: 0 },
    tipos,
    mensal: contarMensal(itens, agora),
    porDia: contarPorDia(itens),
    topClientes: contarPor(itens.filter((a) => a.cliente), 'cliente').slice(0, 5),
  };
}