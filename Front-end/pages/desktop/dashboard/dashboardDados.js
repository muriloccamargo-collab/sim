const DIA_MS=86400000;
const MIN_POR_DOC=5;
const DIAS_PERIODO={'7d':7,'30d':30,'90d':90};
const pad=n=>String(n).padStart(2,'0');
const primeiro=(...valores)=>valores.find(v=>v!==undefined&&v!==null&&v!=='');
function lerDataHora(valor){
if(!valor)return null;
if(valor instanceof Date)return isNaN(valor.getTime())?null:valor;
if(typeof valor==='number'){
const data=new Date(valor);
return isNaN(data.getTime())?null:data;
}
const texto=String(valor).trim();
const br=/^(\d{2})\/(\d{2})\/(\d{4})(?:\D+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(texto);
if(br){
const data=new Date(Number(br[3]),Number(br[2])-1,Number(br[1]),Number(br[4]||0),Number(br[5]||0),Number(br[6]||0));
return isNaN(data.getTime())?null:data;
}
const data=new Date(texto);
return isNaN(data.getTime())?null:data;
}
function normalizarTexto(valor){
return String(valor||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
}
function statusDe(texto){
const s=normalizarTexto(texto);
if(/rejeit|erro|falh|recus/.test(s))return'rejeitado';
if(/valid|conclu|aprov|finaliz/.test(s))return'validado';
if(/anali|process|revis/.test(s))return'emAnalise';
return'pendente';
}
function syncDe(i){
return lerDataHora(primeiro(
i.sync,
i.ultimaSincronizacao,
i.dataUltimaSincronizacao,
i.ultimaSync,
i.dataSincronizacao,
i.sincronizadoEm,
i.lastSync,
i.lastSyncAt,
i.atualizadoEm,
i.dataAtualizacao,
i.updatedAt,
i.UltimaSincronizacao,
i.DataUltimaSincronizacao,
i.DataSincronizacao
));
}
function conectadoDe(i){
const bruto=primeiro(i.conectado,i.connected,i.isConectado,i.estaConectado,i.Conectado,i.IsConectado,i.ativo,i.Ativo,i.ativa,i.Ativa);
if(typeof bruto==='boolean')return bruto;
if(typeof bruto==='number')return bruto!==0;
const s=normalizarTexto(primeiro(i.status,i.statusIntegracao,i.statusConexao,i.situacao,i.estado,i.Status,i.StatusIntegracao,bruto,''));
if(/desconect|inativ|erro|falh|offline|false|^0$/.test(s))return false;
if(/conect|ativ|online|sucesso|^ok$|true|^1$/.test(s))return true;
return syncDe(i)!==null;
}
function nomeIntegracaoDe(i){
const bruto=primeiro(i.nome,i.name,i.razaoSocial,i.nomeEmpresa,i.empresa,i.nomeFantasia,i.Nome,i.RazaoSocial,i.NomeEmpresa,'');
if(bruto&&typeof bruto==='object')return String(primeiro(bruto.nome,bruto.razaoSocial,bruto.Nome,''));
return String(bruto);
}
export function normalizarDocumento(d={},i=0){
const bruta=primeiro(d.dataUpload,d.dataImportacao,d.dataCriacao,d.criadoEm,d.createdAt,d.data,d.date,d.DataUpload,d.DataCriacao);
const usuario=primeiro(d.usuarioNome,d.nomeUsuario,d.responsavel,d.enviadoPor,d.usuario,d.UsuarioNome,'');
return{
id:String(primeiro(d.id,d.idDocumento,d.IdDocumento,i)),
nome:String(primeiro(d.nome,d.nomeArquivo,d.name,d.titulo,d.NomeArquivo,'')),
tipo:String(primeiro(d.tipo,d.tipoDocumento,d.type,d.TipoDocumento,'Outro')),
status:statusDe(primeiro(d.status,d.statusDocumento,d.situacao,d.estado,d.StatusDocumento,'')),
data:lerDataHora(bruta),
usuario:typeof usuario==='string'?usuario:String(primeiro(usuario?.nome,usuario?.Nome,''))
};
}
function contarStatus(lista){
const total={validado:0,emAnalise:0,pendente:0,rejeitado:0};
lista.forEach(d=>{if(Object.prototype.hasOwnProperty.call(total,d.status))total[d.status]++;});
return total;
}
function contarPorDia(lista){
const dias=[0,0,0,0,0,0,0];
lista.forEach(d=>{if(d.data)dias[(d.data.getDay()+6)%7]++;});
return dias;
}
function contarPor(lista,chave){
const mapa=new Map();
lista.forEach(d=>{
const nome=String(d[chave]||'Outro');
mapa.set(nome,(mapa.get(nome)||0)+1);
});
return Array.from(mapa,([nome,valor])=>({nome,valor})).sort((a,b)=>b.valor-a.valor);
}
function contarPorTipo(lista){
const ordenado=contarPor(lista,'tipo');
if(ordenado.length<=5)return ordenado;
const resto=ordenado.slice(4).reduce((soma,item)=>soma+item.valor,0);
return[...ordenado.slice(0,4),{nome:'Outros',valor:resto}];
}
function contarMensal(lista,agora){
const hoje=new Date(agora);
const meses=Array.from({length:12},(_,i)=>{
const ref=new Date(hoje.getFullYear(),hoje.getMonth()-(11-i),1);
return{ano:ref.getFullYear(),mes:ref.getMonth(),valor:0};
});
lista.forEach(d=>{
if(!d.data)return;
const alvo=meses.find(m=>m.ano===d.data.getFullYear()&&m.mes===d.data.getMonth());
if(alvo)alvo.valor++;
});
return meses.map(m=>({mes:m.mes,valor:m.valor}));
}
function variacao(atual,anterior){
if(!anterior)return atual?'+100%':'+0%';
const pct=Math.round(((atual-anterior)/anterior)*100);
return`${pct>=0?'+':''}${pct}%`;
}
function precisao(status){
const base=status.validado+status.rejeitado;
return base===0?0:Math.round(status.validado/base*1000)/10;
}
export function montarDashboard(documentos,periodo,agora=Date.now()){
const todos=(Array.isArray(documentos)?documentos:[]).map((d,i)=>normalizarDocumento(d,i));
const dias=DIAS_PERIODO[periodo]||30;
const inicio=agora-dias*DIA_MS;
const inicioAnterior=inicio-dias*DIA_MS;
const datados=todos.filter(d=>d.data);
const atual=datados.length===0?todos:datados.filter(d=>d.data.getTime()>=inicio&&d.data.getTime()<=agora);
const anterior=datados.length===0?[]:datados.filter(d=>d.data.getTime()>=inicioAnterior&&d.data.getTime()<inicio);
const statusAtual=contarStatus(atual);
const statusAnterior=contarStatus(anterior);
const recentes=[...todos].sort((a,b)=>(b.data?.getTime()||0)-(a.data?.getTime()||0)).slice(0,4).map(d=>({
id:d.id,
document:d.nome,
type:d.tipo,
status:d.status==='validado'?'concluido':d.status==='rejeitado'?'erro':'emProcesso',
date:d.data||null,
user:d.usuario||'-'
}));
return{
kpis:{
processed:atual.length,
accuracy:precisao(statusAtual),
saved:Math.round(atual.length*MIN_POR_DOC/60),
inProgress:statusAtual.emAnalise,
queue:statusAtual.pendente,
dProcessed:variacao(atual.length,anterior.length),
dAccuracy:variacao(precisao(statusAtual),precisao(statusAnterior)),
dValidado:variacao(statusAtual.validado,statusAnterior.validado),
dPendente:variacao(statusAtual.pendente,statusAnterior.pendente),
dRejeitado:variacao(statusAtual.rejeitado,statusAnterior.rejeitado)
},
status:statusAtual,
porDia:contarPorDia(atual),
validadosPorDia:contarPorDia(atual.filter(d=>d.status==='validado')),
porTipo:contarPorTipo(atual),
rejeitadosPorTipo:contarPorTipo(atual.filter(d=>d.status==='rejeitado')),
mensal:contarMensal(todos,agora),
atividades:recentes
};
}
export function montarIntegracoes(lista,agora=Date.now()){
const itens=(Array.isArray(lista)?lista:[]).map(i=>({
nome:nomeIntegracaoDe(i),
conectado:conectadoDe(i),
sync:syncDe(i)
}));
const total=itens.length;
const conectadas=itens.filter(i=>i.conectado).length;
const desconectadas=total-conectadas;
const comSync=itens.filter(i=>i.sync);
const maisRecente=comSync.reduce((a,b)=>!a||b.sync.getTime()>a.sync.getTime()?b:a,null);
const diasDesde=i=>Math.max(0,Math.floor((agora-i.sync.getTime())/DIA_MS));
const mapaData=new Map();
comSync.forEach(i=>{
const dia=new Date(i.sync.getFullYear(),i.sync.getMonth(),i.sync.getDate());
const chave=dia.getTime();
const atual=mapaData.get(chave)||{rotulo:`${pad(dia.getDate())}/${pad(dia.getMonth()+1)}`,valor:0};
atual.valor++;
mapaData.set(chave,atual);
});
const porData=Array.from(mapaData.entries()).sort((a,b)=>a[0]-b[0]).slice(-7).map(([,v])=>v);
const idade=[
{chave:'dx.b.ate1',valor:comSync.filter(i=>diasDesde(i)<=1).length},
{chave:'dx.b.ate7',valor:comSync.filter(i=>diasDesde(i)>=2&&diasDesde(i)<=7).length},
{chave:'dx.b.ate30',valor:comSync.filter(i=>diasDesde(i)>=8&&diasDesde(i)<=30).length},
{chave:'dx.b.mais30',valor:comSync.filter(i=>diasDesde(i)>30).length},
{chave:'dx.b.nunca',valor:itens.length-comSync.length}
];
const desatualizadas=[...comSync].sort((a,b)=>a.sync.getTime()-b.sync.getTime()).slice(0,5).map(i=>({nome:i.nome,valor:diasDesde(i)}));
return{
total,
conectadas,
desconectadas,
taxaConexao:total===0?0:Math.round(conectadas/total*1000)/10,
pctDesconectadas:total===0?0:Math.round(desconectadas/total*100),
maisRecente:maisRecente?{nome:maisRecente.nome,data:maisRecente.sync}:null,
porData,
idade,
desatualizadas
};
}
export function montarAtendimentos(lista,agora=Date.now()){
const itens=(Array.isArray(lista)?lista:[]).map(a=>{
const prioridade=normalizarTexto(primeiro(a.prioridade,a.nivelPrioridade,a.Prioridade,''));
const cliente=primeiro(a.cliente,a.solicitante,a.nomeCliente,a.nomeSolicitante,a.Cliente,'');
const data=lerDataHora(primeiro(a.criadoEm,a.dataCriacao,a.dataAbertura,a.createdAt,a.data,a.DataCriacao));
return{
tipo:String(primeiro(a.tipo,a.tipoAtendimento,a.categoria,'Outro')),
prioridade,
cliente:String(typeof cliente==='object'?primeiro(cliente.nome,cliente.nomeCompleto,cliente.Nome,''):cliente),
data
};
});
const total=itens.length;
const alta=itens.filter(a=>/alta|urgente|critica/.test(a.prioridade)).length;
const clientes=new Set(itens.map(a=>a.cliente.trim()).filter(Boolean)).size;
const tipos=contarPor(itens,'tipo');
return{
total,
alta,
pctAlta:total===0?0:Math.round(alta/total*100),
clientes,
mediaPorCliente:clientes===0?0:Math.round(total/clientes*10)/10,
tipoTop:tipos[0]||{nome:'-',valor:0},
tipos,
mensal:contarMensal(itens,agora),
porDia:contarPorDia(itens),
topClientes:contarPor(itens.filter(a=>a.cliente),'cliente').slice(0,5)
};
}