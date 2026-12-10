import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ActivityIndicator, Alert, Platform, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Poppins_300Light,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold
} from '@expo-google-fonts/poppins';

import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import { UserProvider, useUser } from './context/UserContext';
import { AtendimentosProvider, useAtendimentos } from './context/AtendimentosContext';
import MenuGlobal from './Components/MenuGlobal/MenuGlobal';
import Login from './pages/desktop/login/Login';
import RedefinicaoDeSenha from './pages/desktop/redefinicaoDeSenha/redefinicaoDeSenha';
import Dashboard from './pages/desktop/dashboard/dashboard';
import CentralDeDocumentos from './pages/desktop/centralDeDocumentos/centralDeDocumentos';
import * as CentralDeAtendimentosModulo from './pages/desktop/centralDeAtendimentos/centralDeAtendimentos';
import * as AtendimentoModulo from './pages/desktop/atendimento/atendimento';
import * as NovoAtendimentoModulo from './pages/desktop/novoAtendimento/novoAtendimento';
import AnaliseDeDocumentos from './pages/desktop/analiseDeDocumentos/analiseDeDocumentos';
import ImportarDocumentos from './pages/desktop/importarDocumentos/importarDocumentos';
import CentralDeValidacao from './pages/desktop/centralDeValidacao/centralDeValidacao';
import Integracoes from './pages/desktop/integracoes/integracoes';
import Administracao from './pages/desktop/administracao/administracao';
import CadastroUsuario from './pages/desktop/cadastroUsuario/cadastroUsuario';
import MeuPerfil from './pages/desktop/meuPerfil/meuPerfil';
import { PERFIL_ADMIN } from './pages/desktop/administracao/usuariosMock';
import { mensagemErro, registrarAoExpirarSessao } from './services/api';
import {
  logout,
  salvarLembrar,
  restaurarSessao,
  meuPerfil,
  listarUsuarios,
  registrar,
  atualizarUsuario,
  alterarPerfil,
  reativarUsuario,
  excluirUsuario
} from './services/usuarioService';
import {
  listarDocumentos,
  enviarDocumento,
  processarDocumento,
  excluirDocumento
} from './services/documentoService';
import { listarIntegracoes } from './services/integracoesApi';
import useNotificacoes from './hooks/useNotificacoes';
import MobileApp from './pages/mobile/MobileApp';
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SafeAreaView } from "react-native-safe-area-context";

const PERFIL_ADMIN_API = 'Administrador';
const TELAS_ADMIN = ['administracao', 'cadastroUsuario'];
const INTERVALO_ATUALIZACAO = 30000;
const TIPO_IMPORTACAO = {
  notaFiscal: 'Nota Fiscal',
  contrato: 'Contrato',
  laudo: 'Laudo',
  recibo: 'Recibo',
  exame: 'Exame',
  receita: 'Receita',
  boleto: 'Boleto',
  outro: 'Outro'
};
const ANALISE_INICIAL = { progresso: 0, etapa: '', status: 'ocioso', erro: '' };

function avisar(mensagem) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(mensagem);
    return;
  }
  Alert.alert('LabFlow', mensagem);
}

function etapaPorProgresso(p) {
  if (p < 30) return 'Lendo documento';
  if (p < 60) return 'Extraindo informações';
  if (p < 85) return 'Validando dados';
  return 'Conferindo consistência';
}

function paraContexto(u) {
  return {
    id: u.id,
    nome: u.nome || '',
    email: u.email || '',
    cargo: u.cargo || u.perfil || '',
    perfil: u.perfil || '',
    instituicao: u.instituicao || 'LabFlow',
    telefone: u.telefone || '',
    avatarUrl: u.avatarUrl || null
  };
}

function deApi(u) {
  return {
    id: u.idUsuario ?? u.id,
    nome: u.nome || '',
    email: u.email || '',
    cargo: u.cargo || '',
    telefone: u.telefone || '',
    perfil: u.perfilAcesso || u.perfil || '',
    ativo: u.ativo !== false
  };
}

function EmBreve({ title, activeMenu, onNavigate }) {
  const { colors, t } = usePreferences();
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.bg }}>
      <MenuGlobal activeMenu={activeMenu} onNavigate={onNavigate} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 26, color: colors.text }}>{title}</Text>
        <Text style={{ fontFamily: 'Poppins_300Light', fontSize: 15, color: colors.text }}>{t('emBreve.subtitulo')}</Text>
      </View>
    </View>
  );
}

function AvisoDeTela({ titulo, detalhe, activeMenu, onNavigate }) {
  const { colors } = usePreferences();
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.bg }}>
      <MenuGlobal activeMenu={activeMenu} onNavigate={onNavigate} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 22, color: colors.text, marginBottom: 12 }}>{titulo}</Text>
        <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 14, color: colors.text, textAlign: 'center' }}>{detalhe}</Text>
      </View>
    </View>
  );
}

function resolverTela(modulo, nome) {
  const componente = modulo.default || modulo[nome];
  if (componente) return componente;
  return function TelaAusente({ activeMenu, onNavigate }) {
    return (
      <AvisoDeTela
        titulo={`Tela ${nome} indisponível`}
        detalhe={`O arquivo da tela ${nome} não exporta um componente. Confira se ele termina com export default function ${nome}.`}
        activeMenu={activeMenu}
        onNavigate={onNavigate}
      />
    );
  };
}

const CentralDeAtendimentos = resolverTela(CentralDeAtendimentosModulo, 'CentralDeAtendimentos');
const Atendimento = resolverTela(AtendimentoModulo, 'Atendimento');
const NovoAtendimento = resolverTela(NovoAtendimentoModulo, 'NovoAtendimento');

class ErroDeTela extends React.Component {
  constructor(props) {
    super(props);
    this.state = { erro: null };
  }
  static getDerivedStateFromError(erro) {
    return { erro };
  }
  componentDidUpdate(anterior) {
    if (anterior.chave !== this.props.chave && this.state.erro) {
      this.setState({ erro: null });
    }
  }
  render() {
    if (this.state.erro) {
      const texto = String(this.state.erro?.message || this.state.erro);
      return (
        <AvisoDeTela
          titulo="Erro ao exibir a tela"
          detalhe={texto}
          activeMenu={this.props.activeMenu}
          onNavigate={this.props.onNavigate}
        />
      );
    }
    return this.props.children;
  }
}

// Telas estreitas (celular, ou a janela do navegador reduzida) usam o app mobile.
const LARGURA_MOBILE = 768;

function AppContent() {
  const { width } = useWindowDimensions();
  const ehMobile = width <= LARGURA_MOBILE;
  const { colors } = usePreferences();
  const { setUser } = useUser();
  const {
    atendimentos,
    recarregar: recarregarAtendimentos,
    limpar: limparAtendimentos
  } = useAtendimentos();
  const [fontsLoaded] = useFonts({
    Poppins_300Light,
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold
  });
  const [sessaoPronta, setSessaoPronta] = useState(false);
  const [activeMenu, setActiveMenu] = useState('login');
  const [usuarioLogado, setUsuarioLogado] = useState(null);
  const [emailRedefinicao, setEmailRedefinicao] = useState('');
  const [analysisDoc, setAnalysisDoc] = useState(null);
  const [analise, setAnalise] = useState(ANALISE_INICIAL);
  const [validationDoc, setValidationDoc] = useState(null);
  const [selectedAtendimento, setSelectedAtendimento] = useState(null);
  const [docOverrides, setDocOverrides] = useState({});
  const [documentos, setDocumentos] = useState([]);
  const [carregandoDocs, setCarregandoDocs] = useState(false);
  const [resetFiltrosDocs, setResetFiltrosDocs] = useState(0);
  const [usuarios, setUsuarios] = useState([]);
  const [integracoes, setIntegracoes] = useState([]);
  const [editingUser, setEditingUser] = useState(null);
  const docsVisited = useRef(false);
  const timerAnalise = useRef(null);
  const analiseAtual = useRef(null);
  const [docsProntos, setDocsProntos] = useState(false);
  const [atendimentosProntos, setAtendimentosProntos] = useState(false);
  const { notificacoes, marcarTodas, marcarLida, limpar: limparNotificacoes } = useNotificacoes(
    documentos,
    atendimentos,
    docsProntos && atendimentosProntos
  );

  const isAdmin = !!usuarioLogado && (usuarioLogado.perfil === PERFIL_ADMIN_API || usuarioLogado.perfil === PERFIL_ADMIN);
  const logado = !!usuarioLogado;

  async function carregarUsuarios() {
    try {
      const lista = await listarUsuarios();
      setUsuarios(Array.isArray(lista) ? lista.map(deApi) : []);
    } catch (erro) { }
  }

  async function carregarIntegracoes() {
    try {
      const dados = await listarIntegracoes();
      const lista = Array.isArray(dados) ? dados : Array.isArray(dados?.items) ? dados.items : [];
      setIntegracoes(lista);
    } catch (erro) { }
  }

  async function carregarDocumentos(mostrarErro = true, silencioso = false) {
    if (!silencioso) setCarregandoDocs(true);
    try {
      const lista = await listarDocumentos();
      setDocumentos(lista);
      setDocsProntos(true);
      return lista;
    } catch (erro) {
      if (mostrarErro) avisar(mensagemErro(erro, 'Não foi possível carregar os documentos.'));
      return null;
    } finally {
      if (!silencioso) setCarregandoDocs(false);
    }
  }

  async function carregarAtendimentos() {
    try {
      await recarregarAtendimentos();
      setAtendimentosProntos(true);
    } catch (erro) { }
  }

  function pararTimerAnalise() {
    if (timerAnalise.current) {
      clearInterval(timerAnalise.current);
      timerAnalise.current = null;
    }
  }

  async function executarAnalise(doc) {
    if (!doc || doc.id == null) return;
    const id = doc.id;
    const ativo = () => analiseAtual.current === id;
    pararTimerAnalise();
    analiseAtual.current = id;
    setAnalise({ progresso: 10, etapa: 'Documento enviado', status: 'processando', erro: '' });
    timerAnalise.current = setInterval(() => {
      setAnalise((a) => {
        if (a.status !== 'processando' || a.progresso >= 90) return a;
        const p = a.progresso + 5;
        return { ...a, progresso: p, etapa: etapaPorProgresso(p) };
      });
    }, 1500);
    try {
      await processarDocumento(id);
      pararTimerAnalise();
      if (ativo()) {
        setAnalise({ progresso: 95, etapa: 'Salvando dados extraídos', status: 'processando', erro: '' });
      }
      const lista = await carregarDocumentos(false);
      carregarIntegracoes();
      const atualizado = lista ? lista.find((d) => d.id === id) : null;
      if (!ativo()) return;
      if (atualizado) setAnalysisDoc(atualizado);
      if (atualizado && atualizado.status === 'Erro') {
        setAnalise({
          progresso: 90,
          etapa: 'Falha na análise',
          status: 'erro',
          erro: 'A IA não conseguiu extrair os dados do documento.'
        });
      } else {
        setAnalise({ progresso: 100, etapa: 'Análise concluída', status: 'concluido', erro: '' });
      }
    } catch (erro) {
      pararTimerAnalise();
      if (!ativo()) return;
      setAnalise((a) => ({
        progresso: a.progresso,
        etapa: 'Falha na análise',
        status: 'erro',
        erro: mensagemErro(erro, 'Falha no processamento do documento.')
      }));
    }
  }

  function limparSessaoLocal() {
    docsVisited.current = false;
    pararTimerAnalise();
    analiseAtual.current = null;
    setAnalysisDoc(null);
    setAnalise(ANALISE_INICIAL);
    setValidationDoc(null);
    setSelectedAtendimento(null);
    setEditingUser(null);
    setUsuarios([]);
    setDocumentos([]);
    setIntegracoes([]);
    setDocOverrides({});
    limparAtendimentos();
    setDocsProntos(false);
    setAtendimentosProntos(false);
    setUsuarioLogado(null);
    setActiveMenu('login');
  }

  async function iniciarSessao(dadosApi) {
    const usuario = {
      id: dadosApi.idUsuario,
      nome: dadosApi.nome,
      email: dadosApi.email,
      cargo: '',
      telefone: '',
      perfil: dadosApi.perfilAcesso,
      ativo: true
    };
    setUser(paraContexto(usuario));
    setUsuarioLogado(usuario);
    setActiveMenu('dashboard');
    carregarDocumentos(false);
    carregarIntegracoes();
    carregarAtendimentos();
    try {
      const me = await meuPerfil();
      const completo = {
        ...usuario,
        nome: me.nome || usuario.nome,
        cargo: me.cargo || '',
        telefone: me.telefone || ''
      };
      setUser(paraContexto(completo));
      setUsuarioLogado(completo);
    } catch (erro) { }
  }

  useEffect(() => {
    registrarAoExpirarSessao(() => {
      limparSessaoLocal();
    });
    return () => registrarAoExpirarSessao(null);
  }, []);

  useEffect(() => {
    let ativo = true;
    restaurarSessao()
      .then(async (dados) => {
        if (!ativo) return;
        if (dados) await iniciarSessao(dados);
      })
      .catch(() => { })
      .finally(() => {
        if (ativo) setSessaoPronta(true);
      });
    return () => {
      ativo = false;
      pararTimerAnalise();
    };
  }, []);

  useEffect(() => {
    if (!logado) return undefined;
    const intervalo = setInterval(() => {
      carregarDocumentos(false, true);
      carregarAtendimentos();
      carregarIntegracoes();
    }, INTERVALO_ATUALIZACAO);
    return () => clearInterval(intervalo);
  }, [logado]);

  if (!fontsLoaded || !sessaoPronta) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  // Tela estreita: usa o app mobile (pages/mobile), com a mesma API.
  if (ehMobile) {
    return <MobileApp />;
  }

  if (activeMenu === 'documentos' || activeMenu === 'analise' || activeMenu === 'importar' || activeMenu === 'validacao') {
    docsVisited.current = true;
  }

  function handleNavigate(key) {
    if (TELAS_ADMIN.includes(key) && !isAdmin) {
      setActiveMenu('dashboard');
      carregarDocumentos(false);
      carregarAtendimentos();
      carregarIntegracoes();
      return;
    }
    if (key === 'administracao') carregarUsuarios();
    if (key === 'documentos') carregarDocumentos();
    if (key === 'dashboard') {
      carregarDocumentos(false);
      carregarAtendimentos();
      carregarIntegracoes();
    }
    if (key === 'atendimentos') carregarAtendimentos();
    setActiveMenu(key);
  }

  function handleOpenProfile() {
    setActiveMenu('perfil');
  }

  function handleOpenNotifications() {
    console.log('Abrir notificações');
  }

  function handleForgotPassword(email) {
    setEmailRedefinicao(email);
  }

  function handleConcluirRedefinicao() {
    setEmailRedefinicao('');
  }

  function handleAddAtendimento() {
    setActiveMenu('novoAtendimento');
  }

  function handleSaveAtendimento() {
    carregarAtendimentos();
    setActiveMenu('atendimentos');
  }

  function handleCancelAtendimento() {
    setActiveMenu('atendimentos');
  }

  function handleOpenAtendimento(atendimento) {
    setSelectedAtendimento(atendimento);
    setActiveMenu('atendimento');
  }

  function handleBackAtendimento() {
    setSelectedAtendimento(null);
    setActiveMenu('atendimentos');
  }

  function handleAddDocument() {
    setActiveMenu('importar');
  }

  async function handleImport(arquivos, tipo) {
    const lista = Array.isArray(arquivos) ? arquivos : arquivos ? [arquivos] : [];
    if (lista.length === 0) {
      setActiveMenu('documentos');
      return;
    }
    setResetFiltrosDocs((n) => n + 1);
    const tipoNome = TIPO_IMPORTACAO[tipo] || 'Outro';
    const falhas = [];
    for (const arq of lista) {
      try {
        const novo = await enviarDocumento(arq, tipoNome);
        setAnalysisDoc(novo);
        setActiveMenu('analise');
        carregarDocumentos(false);
        await executarAnalise(novo);
      } catch (erro) {
        falhas.push(`${arq.name || 'Documento'}: ${mensagemErro(erro, 'falha no envio.')}`);
      }
    }
    if (falhas.length > 0) avisar(falhas.join('\n'));
  }

  function handleOpenValidation(doc) {
    setValidationDoc(doc);
    setActiveMenu('validacao');
  }

  async function handleSaveValidation(doc) {
    if (doc) {
      setDocOverrides((prev) => {
        const resto = { ...prev };
        delete resto[doc.id];
        return resto;
      });
    }
    setValidationDoc(null);
    setActiveMenu('documentos');
    await carregarDocumentos(false);
    carregarIntegracoes();
  }

  async function handleDeleteValidation(doc) {
    setValidationDoc(null);
    setActiveMenu('documentos');
    if (!doc || doc.id == null) return;
    try {
      await excluirDocumento(doc.id);
    } catch (erro) {
      avisar(mensagemErro(erro, 'Não foi possível excluir o documento.'));
    }
    await carregarDocumentos(false);
    carregarIntegracoes();
  }

  function handleOpenAnalysis(doc) {
    pararTimerAnalise();
    analiseAtual.current = null;
    setAnalise(ANALISE_INICIAL);
    setAnalysisDoc(doc);
    setActiveMenu('analise');
  }

  function handleReanalisar(doc) {
    executarAnalise(doc || analysisDoc);
  }

  function handleSaveAnalysis(doc, changes) {
    pararTimerAnalise();
    analiseAtual.current = null;
    setDocOverrides((prev) => ({ ...prev, [doc.id]: { ...(prev[doc.id] || {}), ...changes } }));
    setAnalysisDoc(null);
    setAnalise(ANALISE_INICIAL);
    setActiveMenu('documentos');
  }

  function handleAddUser() {
    if (!isAdmin) return;
    setEditingUser(null);
    setActiveMenu('cadastroUsuario');
  }

  function handleEditUser(usuario) {
    if (!isAdmin) return;
    setEditingUser(usuario);
    setActiveMenu('cadastroUsuario');
  }

  async function handleSaveUser(dados) {
    if (!isAdmin) return;
    const email = String(dados.email || '').trim().toLowerCase();
    try {
      if (editingUser) {
        await atualizarUsuario(editingUser.id, {
          nome: dados.nome,
          email,
          cargo: dados.cargo || '',
          telefone: dados.telefone || ''
        });
        const perfilNovo = dados.perfil;
        const podeAlterarPerfil =
          editingUser.perfil !== PERFIL_ADMIN &&
          editingUser.perfil !== PERFIL_ADMIN_API &&
          perfilNovo &&
          perfilNovo !== PERFIL_ADMIN &&
          perfilNovo !== PERFIL_ADMIN_API &&
          perfilNovo !== editingUser.perfil;
        if (podeAlterarPerfil) await alterarPerfil(editingUser.id, perfilNovo);
      } else {
        await registrar({
          nome: dados.nome,
          email,
          senha: dados.senha,
          cargo: dados.cargo || '',
          telefone: dados.telefone || ''
        });
      }
      await carregarUsuarios();
      setEditingUser(null);
      setActiveMenu('administracao');
    } catch (erro) {
      avisar(mensagemErro(erro, 'Não foi possível salvar o usuário.'));
    }
  }

  function handleCancelUser() {
    setEditingUser(null);
    setActiveMenu('administracao');
  }

  async function handleDeleteUser(id) {
    if (!isAdmin) return;
    if (usuarioLogado && id === usuarioLogado.id) {
      avisar('Você não pode excluir o próprio usuário.');
      return;
    }
    const alvo = usuarios.find((u) => u.id === id);
    if (alvo && (alvo.perfil === PERFIL_ADMIN || alvo.perfil === PERFIL_ADMIN_API)) {
      avisar('Não é possível excluir um administrador.');
      return;
    }
    try {
      await excluirUsuario(id);
      await carregarUsuarios();
    } catch (erro) {
      avisar(mensagemErro(erro, 'Não foi possível excluir o usuário.'));
    }
  }

  async function handleReactivateUser(id) {
    if (!isAdmin) return;
    try {
      await reativarUsuario(id);
      await carregarUsuarios();
    } catch (erro) {
      avisar(mensagemErro(erro, 'Não foi possível reativar o usuário.'));
    }
  }

  async function handleLogout() {
    await logout();
    limparSessaoLocal();
  }

  async function handleLogin(dadosApi, lembrar) {
    await salvarLembrar(!!lembrar);
    await iniciarSessao(dadosApi);
  }

  function renderScreen() {
    if (!usuarioLogado && emailRedefinicao) {
      return (
        <RedefinicaoDeSenha
          email={emailRedefinicao}
          onVoltar={handleConcluirRedefinicao}
          onConcluido={handleConcluirRedefinicao}
        />
      );
    }
    if (!usuarioLogado) {
      return <Login onLogin={handleLogin} onForgotPassword={handleForgotPassword} />;
    }
    const common = { activeMenu, onNavigate: handleNavigate };
    const header = {
      onOpenNotifications: handleOpenNotifications,
      onOpenProfile: handleOpenProfile
    };
    if (TELAS_ADMIN.includes(activeMenu) && !isAdmin) {
      return (
        <Dashboard
          {...common}
          activeMenu="dashboard"
          {...header}
          documentos={documentos}
          atendimentos={atendimentos}
          integracoes={integracoes}
          notificacoes={notificacoes}
          onMarcarTodas={marcarTodas}
          onMarcarLida={marcarLida}
          onLimparNotificacoes={limparNotificacoes}
          onSeeAllActivities={() => handleNavigate('documentos')}
        />
      );
    }
    switch (activeMenu) {
      case 'validacao':
        return (
          <CentralDeValidacao
            key={validationDoc ? validationDoc.id : 'sem-documento'}
            activeMenu="documentos"
            onNavigate={handleNavigate}
            doc={validationDoc}
            onBack={() => handleNavigate('documentos')}
            onSave={handleSaveValidation}
            onDelete={handleDeleteValidation}
          />
        );
      case 'importar':
        return (
          <ImportarDocumentos
            activeMenu="documentos"
            onNavigate={handleNavigate}
            onBack={() => handleNavigate('documentos')}
            onImport={handleImport}
          />
        );
      case 'analise':
        return (
          <AnaliseDeDocumentos
            key={analysisDoc ? analysisDoc.id : 'sem-documento'}
            activeMenu="documentos"
            onNavigate={handleNavigate}
            doc={analysisDoc}
            analise={analise}
            onReanalisar={handleReanalisar}
            onReprocess={handleReanalisar}
            onBack={() => handleNavigate('documentos')}
            onSaveAnalysis={handleSaveAnalysis}
          />
        );
      case 'atendimentos':
        return (
          <CentralDeAtendimentos
            {...common}
            {...header}
            onAddAtendimento={handleAddAtendimento}
            onOpenAtendimento={handleOpenAtendimento}
          />
        );
      case 'atendimento':
        return (
          <Atendimento
            key={selectedAtendimento ? selectedAtendimento.id : 'sem-atendimento'}
            activeMenu="atendimentos"
            onNavigate={handleNavigate}
            {...header}
            atendimento={selectedAtendimento}
            onBack={handleBackAtendimento}
            onVoltar={handleBackAtendimento}
          />
        );
      case 'novoAtendimento':
        return (
          <NovoAtendimento
            activeMenu="atendimentos"
            onNavigate={handleNavigate}
            onVoltar={handleCancelAtendimento}
            onSalvar={handleSaveAtendimento}
          />
        );
      case 'integracoes':
        return <Integracoes {...common} {...header} />;
      case 'administracao':
        return (
          <Administracao
            {...common}
            {...header}
            usuarios={usuarios}
            onAddUser={handleAddUser}
            onEditUser={handleEditUser}
            onDeleteUser={handleDeleteUser}
            onReactivateUser={handleReactivateUser}
          />
        );
      case 'cadastroUsuario':
        return (
          <CadastroUsuario
            key={editingUser ? editingUser.id : 'novo-usuario'}
            usuario={editingUser}
            onSubmit={handleSaveUser}
            onCancel={handleCancelUser}
          />
        );
      case 'perfil':
        return (
          <MeuPerfil
            key={usuarioLogado.id}
            {...common}
            perfil={usuarioLogado.perfil}
            onOpenNotifications={handleOpenNotifications}
            onLogout={handleLogout}
          />
        );
      case 'dashboard':
      default:
        return (
          <Dashboard
            {...common}
            {...header}
            documentos={documentos}
            atendimentos={atendimentos}
            integracoes={integracoes}
            notificacoes={notificacoes}
            onMarcarTodas={marcarTodas}
            onMarcarLida={marcarLida}
            onLimparNotificacoes={limparNotificacoes}
            onSeeAllActivities={() => handleNavigate('documentos')}
          />
        );
    }
  }

  return (
    <>
      <StatusBar style={colors.statusBar} />
      {usuarioLogado && docsVisited.current && (
        <View style={{ flex: 1, display: activeMenu === 'documentos' ? 'flex' : 'none' }}>
          <CentralDeDocumentos
            activeMenu="documentos"
            onNavigate={handleNavigate}
            onAddDocument={handleAddDocument}
            onOpenValidation={handleOpenValidation}
            onOpenAnalysis={handleOpenAnalysis}
            onOpenNotifications={handleOpenNotifications}
            onOpenProfile={handleOpenProfile}
            overrides={docOverrides}
            documentos={documentos}
            carregando={carregandoDocs}
            resetKey={resetFiltrosDocs}
          />
        </View>
      )}
      {(activeMenu !== 'documentos' || !usuarioLogado) && (
        <ErroDeTela chave={activeMenu} activeMenu={activeMenu} onNavigate={handleNavigate}>
          {renderScreen()}
        </ErroDeTela>
      )}
    </>
  );
}

export default function App() {
  return (
        <PreferencesProvider>
          <UserProvider>
            <AtendimentosProvider>
              <AppContent />
            </AtendimentosProvider>
          </UserProvider>
        </PreferencesProvider>
  );
}