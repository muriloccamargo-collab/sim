
import { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
  Platform,
} from "react-native";

import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";

import styles from "./validacaoStyle";
import Header from "../header/Header";
import Footer from "../footer/Footer";
import { useTema } from "../tema/TemaContext";

import { carregarDocumentos } from "../services/consulta";
import { useConsultaComFoco } from "../services/useConsultaComFoco";
import {
  decidirValidacao,
  listarValidacoesPendentes,
} from "../services/validacaoService";

import {
  filtrarPorStatus,
  normalizarDocumentos,
  normalizarTexto,
} from "../services/apresentacao";

// "Todos" não aparece como botão: nenhum filtro ativo já significa todos.
const filtros = [
  "Processando",
  "Revisando",
  "Aprovados",
  "Erros",
];

function subtrairUmMes(data) {
  const resultado = new Date(data);
  const diaOriginal = resultado.getDate();

  resultado.setDate(1);
  resultado.setMonth(resultado.getMonth() - 1);

  const ultimoDiaMes = new Date(
    resultado.getFullYear(),
    resultado.getMonth() + 1,
    0
  ).getDate();

  resultado.setDate(Math.min(diaOriginal, ultimoDiaMes));

  return resultado;
}

export default function Validacao({ navigation }) {
  const [pesquisa, setPesquisa] = useState("");
  // null = nenhum filtro ativo, ou seja, mostra todos.
  const [filtro, setFiltro] = useState(null);

  const [periodo] = useState("mes");
  const [ordenacao, setOrdenacao] = useState("recentes");

  const [pagina, setPagina] = useState(1);

  const [atualizando, setAtualizando] = useState(false);

  // Menu de ações (os "três pontinhos" de cada documento em revisão).
  const [menuAberto, setMenuAberto] = useState(null);
  const [enviando, setEnviando] = useState(false);

  // Observação opcional quando a retirada é por correção.
  const [correcaoAberta, setCorrecaoAberta] = useState(false);
  const [observacao, setObservacao] = useState("");

  const { cores, modoEscuro } = useTema();

  const corDestaque = modoEscuro
    ? cores.secundario
    : cores.primario;

  const [fontesCarregadas] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  // Consulta central: normaliza, trata erro e recarrega ao ganhar foco.
  const { dados, carregando, erro, recarregar } =
    useConsultaComFoco(() => carregarDocumentos({ tamanho: 100 }));

  // A lista de documentos não traz o idValidacao (ela vem de /Documento).
  // A fila de revisão traz, então usamos ela para saber qual validação
  // corresponde a cada documento.
  //
  // Importante: aqui NÃO se usa useConsultaComFoco. Esse hook passa a
  // consulta pelo useConsulta, que chama a função como consulta(() => ativo)
  // e guarda o RETORNO em `dados` — ou seja, `dados` viraria uma função, não
  // a lista. Para a fila usamos uma busca direta, que devolve o array.
  // Se o usuário não for revisor/admin a rota responde 403 e a lista fica
  // vazia — a tela continua funcionando.
  const [fila, setFila] = useState([]);

  useEffect(() => {
    let ativo = true;

    async function carregarFila() {
      try {
        const lista = await listarValidacoesPendentes();

        if (ativo) {
          setFila(Array.isArray(lista) ? lista : []);
        }
      } catch {
        // Sem fila (403 para Funcionário): o menu avisa ao usuário.
        if (ativo) setFila([]);
      }
    }

    carregarFila();

    return () => {
      ativo = false;
    };
  }, []);

  const validacoesPorDocumento = useMemo(() => {
    const lista = Array.isArray(fila) ? fila : [];
    const mapa = new Map();

    for (const item of lista) {
      const idDocumento = item?.idDocumento;

      // A fila vem ordenada por data de extração: a última vale.
      if (idDocumento != null) {
        mapa.set(String(idDocumento), item);
      }
    }

    return mapa;
  }, [fila]);

  const documentos = useMemo(
    () => normalizarDocumentos(dados?.documentos ?? []),
    [dados]
  );

  function atualizar() {
    setAtualizando(true);
    recarregar();
  }

  const hoje = new Date();
  const dataLimite = subtrairUmMes(hoje);

  const listaFiltrada = useMemo(() => {
    const termo = normalizarTexto(pesquisa);

    const porStatus = filtrarPorStatus(documentos, filtro);

    const porPeriodo = porStatus.filter((doc) => {
      const dataDocumento = doc.dataOriginal
        ? new Date(doc.dataOriginal)
        : null;

      const dataValida =
        dataDocumento && !Number.isNaN(dataDocumento.getTime());

      if (periodo === "mes") {
        return dataValida && dataDocumento >= dataLimite;
      }

      if (periodo === "antigos") {
        return dataValida && dataDocumento < dataLimite;
      }

      return true;
    });

    const porNome = termo
      ? porPeriodo.filter((doc) =>
          normalizarTexto(doc.nome).includes(termo)
        )
      : porPeriodo;

    return [...porNome].sort((a, b) => {
      if (ordenacao === "nome") {
        return a.nome.localeCompare(b.nome);
      }

      const dataA = new Date(a.dataOriginal || 0).getTime();
      const dataB = new Date(b.dataOriginal || 0).getTime();

      if (ordenacao === "antigos") {
        return dataA - dataB;
      }

      return dataB - dataA;
    });
  }, [documentos, filtro, periodo, dataLimite, pesquisa, ordenacao]);

  if (!fontesCarregadas) return null;

  const quantidadePorPagina = 4;

  const totalPaginas = Math.max(
    1,
    Math.ceil(listaFiltrada.length / quantidadePorPagina)
  );

  const documentosPagina = listaFiltrada.slice(
    (pagina - 1) * quantidadePorPagina,
    pagina * quantidadePorPagina
  );

  function alterarOrdenacao() {
    setOrdenacao((atual) => {
      if (atual === "recentes") return "antigos";
      if (atual === "antigos") return "nome";
      return "recentes";
    });

    setPagina(1);
  }

  function abrirDocumento(item) {
    navigation?.navigate?.("Analise", {
      idDocumento: item.idDocumento,
      nomeDocumento: item.nome,
    });
  }

  // Só documento em revisão tem a ação de retirar da fila.
  function estaEmRevisao(item) {
    return item?.rotulo === "Revisando";
  }

  function avisar(titulo, mensagem) {
    if (Platform.OS === "web") {
      // No navegador o Alert nativo só mostra o título.
      // eslint-disable-next-line no-alert
      window.alert(`${titulo}\n\n${mensagem}`);
      return;
    }

    Alert.alert(titulo, mensagem);
  }

  // Envia a decisão do revisor. O documento sai do estado "Revisando".
  async function enviarDecisao(item, resultado, textoObservacao = "") {
    // O id da validação vem da fila de revisão, não da lista de documentos.
    const validacao = validacoesPorDocumento.get(String(item.idDocumento));

    if (!validacao?.idValidacao) {
      setMenuAberto(null);
      setCorrecaoAberta(false);
      setObservacao("");

      avisar(
        "Documento fora da fila de revisão",
        "Não há uma revisão pendente para este documento. " +
          "Se o problema continuar, verifique se a sua conta tem perfil de Revisor ou Administrador."
      );

      return;
    }

    setEnviando(true);

    try {
      const resposta = await decidirValidacao(validacao.idValidacao, {
        resultado,
        observacoes: textoObservacao || null,
      });

      // Descarta o id, caso o backend devolva um idValidacao novo.
      void resposta;

      setMenuAberto(null);
      setCorrecaoAberta(false);
      setObservacao("");

      recarregar();

      avisar(
        "Documento retirado da revisão",
        `"${item.nome}" agora está como ${resultado}.`
      );
    } catch (e) {
      avisar(
        "Não foi possível concluir",
        e?.response?.data?.mensagem ||
          e?.message ||
          "Tente novamente em instantes."
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: cores.background },
      ]}
    >

      <View style={styles.conteudo}>
        <Header titulo="Central de Validação" />

        <View style={styles.sim}>
          <Text
            style={[
              styles.subtitulo,
              { color: cores.textoSecundario },
            ]}
          >
            Gerencie e acompanhe seus documentos
          </Text>
        </View>
        <TextInput
          style={[
            styles.pesquisa,
            {
              backgroundColor: cores.input,
              borderColor: cores.borda,
              color: cores.texto,
            },
          ]}
          placeholder="Pesquisar documento..."
          placeholderTextColor={cores.textoSecundario}
          value={pesquisa}
          onChangeText={(texto) => {
            setPesquisa(texto);
            setPagina(1);
          }}
        />

        <View style={styles.filtros}>
          {filtros.map((item) => (
            <TouchableOpacity
              key={item}
              style={[
                styles.filtro,
                {
                  backgroundColor:
                    filtro === item ? corDestaque : cores.input,
                  borderColor: cores.borda,
                },
              ]}
              onPress={() => {
                // Tocar no filtro já ativo desliga ele e volta a
                // mostrar todos os documentos.
                setFiltro((atual) => (atual === item ? null : item));
                setPagina(1);
              }}
            >
              <Text
                style={[
                  styles.textoFiltro,
                  {
                    color:
                      filtro === item ? "#FFFFFF" : cores.texto,
                  },
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.linhaOrdenacao}>
          <Text
            style={[
              styles.total,
              { color: cores.textoSecundario },
            ]}
          >
            {listaFiltrada.length} documento(s)
          </Text>

          <TouchableOpacity onPress={alterarOrdenacao}>
            <Text
              style={[
                styles.ordenacao,
                {
                  backgroundColor: cores.input,
                  borderColor: cores.borda,
                  color: cores.texto,
                },
              ]}
            >
              {ordenacao === "recentes"
                ? "Mais recentes ↓"
                : ordenacao === "antigos"
                  ? "Mais antigos ↑"
                  : "Nome A-Z"}
            </Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={documentosPagina}
          keyExtractor={(item) => item.id}
          style={styles.lista}
          contentContainerStyle={[
            styles.listaConteudo,
            // Reserva o espaço do Footer (75 de altura + folga).
            { paddingBottom: 100 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={atualizar}
              tintColor={cores.primario}
            />
          }
          ListEmptyComponent={
            carregando ? (
              <ActivityIndicator
                style={{ marginTop: 24 }}
                color={cores.primario}
              />
            ) : (
              <View style={{ alignItems: "center", marginTop: 24 }}>
                <Text
                  style={[
                    styles.vazio,
                    { color: cores.textoSecundario },
                  ]}
                >
                  {erro ||
                    (periodo === "mes"
                      ? "Nenhum documento enviado no último mês."
                      : periodo === "antigos"
                        ? "Nenhum documento antigo encontrado."
                        : "Nenhum documento encontrado.")}
                </Text>

                {erro ? (
                  <TouchableOpacity
                    onPress={recarregar}
                    style={{ padding: 12 }}
                  >
                    <Text style={{ color: cores.primario }}>
                      Tentar novamente
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => abrirDocumento(item)}
              style={[
                styles.cardDocumento,
                {
                  backgroundColor: cores.card,
                  borderColor: cores.borda,
                },
              ]}
            >
              <View style={styles.linhaDocumento}>
                <View
                  style={[
                    styles.documentoIcone,
                    { backgroundColor: cores.input },
                  ]}
                >
                  <Image
                    source={require("../../../assets/Documento.png")}
                    style={[
                      styles.iconeDocumento,
                      { tintColor: cores.primario },
                    ]}
                  />
                </View>

                <View style={styles.informacoes}>
                  <Text
                    style={[
                      styles.nomeDocumento,
                      { color: cores.texto },
                    ]}
                  >
                    {item.nome}
                  </Text>

                  <Text
                    style={[
                      styles.tamanho,
                      { color: cores.textoSecundario },
                    ]}
                  >
                    {item.formato || "ARQUIVO"} • {item.tamanho}
                  </Text>

                  <Text
                    style={[
                      styles.descricaoDocumento,
                      { color: cores.textoSecundario },
                    ]}
                  >
                    {item.data}
                  </Text>

                  <Text
                    style={[
                      styles.descricaoDocumento,
                      { color: cores.textoSecundario },
                    ]}
                  >
                    {item.descricao}
                  </Text>
                </View>

                <View
                  style={[
                    styles.status,
                    { backgroundColor: item.cor },
                  ]}
                >
                  <Text style={styles.textoStatus}>
                    {item.rotulo}
                  </Text>
                </View>

                {estaEmRevisao(item) ? (
                  <TouchableOpacity
                    style={styles.botaoMenu}
                    activeOpacity={0.7}
                    accessibilityLabel="Ações do documento"
                    onPress={() => setMenuAberto(item)}
                  >
                    <Text
                      style={[
                        styles.pontosMenu,
                        { color: cores.textoSecundario },
                      ]}
                    >
                      ⋯
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View
                style={[
                  styles.fundoProgresso,
                  { backgroundColor: cores.borda },
                ]}
              >
                <View
                  style={[
                    styles.progresso,
                    {
                      width: `${item.progresso}%`,
                      backgroundColor: item.cor,
                    },
                  ]}
                />
              </View>

              <Text
                style={[
                  styles.porcentagem,
                  { color: cores.textoSecundario },
                ]}
              >
                {item.progresso}% concluído
              </Text>
            </TouchableOpacity>
          )}
        />

        <View
          style={[
            styles.paginacao,
            { backgroundColor: cores.background },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.botaoPagina,
              { backgroundColor: corDestaque },
              pagina === 1 && styles.botaoDesativado,
            ]}
            disabled={pagina === 1}
            onPress={() => setPagina((atual) => atual - 1)}
          >
            <Text style={styles.textoPagina}>Anterior</Text>
          </TouchableOpacity>

          <Text
            style={[
              styles.numeroPagina,
              { color: cores.texto },
            ]}
          >
            {pagina} / {totalPaginas}
          </Text>

          <TouchableOpacity
            style={[
              styles.botaoPagina,
              { backgroundColor: corDestaque },
              pagina >= totalPaginas && styles.botaoDesativado,
            ]}
            disabled={pagina >= totalPaginas}
            onPress={() => setPagina((atual) => atual + 1)}
          >
            <Text style={styles.textoPagina}>Próxima</Text>
          </TouchableOpacity>
        </View>
      </View>


      <Modal
        visible={!!menuAberto}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuAberto(null)}
      >
        <TouchableOpacity
          style={styles.fundoModal}
          activeOpacity={1}
          onPress={() => setMenuAberto(null)}
        >
          <View
            style={[
              styles.caixaModal,
              {
                backgroundColor: cores.card,
                borderColor: cores.borda,
              },
            ]}
          >
            <Text
              style={[styles.tituloModal, { color: cores.texto }]}
              numberOfLines={2}
            >
              {menuAberto?.nome}
            </Text>

            <Text
              style={[
                styles.subtituloModal,
                { color: cores.textoSecundario },
              ]}
            >
              O que fazer com este documento?
            </Text>

            <TouchableOpacity
              style={styles.acaoModal}
              disabled={enviando}
              onPress={() =>
                enviarDecisao(menuAberto, "Aprovado")
              }
            >
              <Text
                style={[
                  styles.textoAcao,
                  { color: cores.texto },
                ]}
              >
                ✅ Aprovar e sair da revisão
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.acaoModal}
              disabled={enviando}
              onPress={() => setCorrecaoAberta(true)}
            >
              <Text
                style={[
                  styles.textoAcao,
                  { color: cores.texto },
                ]}
              >
                ✏️ Retirar para correção
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.acaoModal}
              disabled={enviando}
              onPress={() => {
                const item = menuAberto;
                setMenuAberto(null);
                abrirDocumento(item);
              }}
            >
              <Text
                style={[
                  styles.textoAcao,
                  { color: cores.texto },
                ]}
              >
                🔍 Abrir documento
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.acaoModal, styles.acaoCancelar]}
              onPress={() => setMenuAberto(null)}
            >
              <Text
                style={[
                  styles.textoAcao,
                  { color: cores.textoSecundario },
                ]}
              >
                Cancelar
              </Text>
            </TouchableOpacity>

            {enviando ? (
              <ActivityIndicator
                style={{ marginTop: 10 }}
                color={cores.primario}
              />
            ) : null}
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={correcaoAberta}
        transparent
        animationType="fade"
        onRequestClose={() => setCorrecaoAberta(false)}
      >
        <View style={styles.fundoModal}>
          <View
            style={[
              styles.caixaModal,
              {
                backgroundColor: cores.card,
                borderColor: cores.borda,
              },
            ]}
          >
            <Text
              style={[styles.tituloModal, { color: cores.texto }]}
            >
              Retirar para correção
            </Text>

            <Text
              style={[
                styles.subtituloModal,
                { color: cores.textoSecundario },
              ]}
            >
              O documento sai de "Revisando" e volta para correção.
              A observação é opcional.
            </Text>

            <TextInput
              style={[
                styles.pesquisa,
                styles.campoObservacao,
                {
                  backgroundColor: cores.input,
                  borderColor: cores.borda,
                  color: cores.texto,
                },
              ]}
              placeholder="O que precisa ser corrigido?"
              placeholderTextColor={cores.textoSecundario}
              value={observacao}
              multiline
              onChangeText={setObservacao}
            />

            <TouchableOpacity
              style={styles.acaoModal}
              disabled={enviando}
              onPress={() =>
                enviarDecisao(
                  menuAberto,
                  "Correcao necessaria",
                  observacao.trim()
                )
              }
            >
              <Text
                style={[
                  styles.textoAcao,
                  { color: cores.texto },
                ]}
              >
                Confirmar retirada
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.acaoModal, styles.acaoCancelar]}
              onPress={() => {
                setCorrecaoAberta(false);
                setObservacao("");
              }}
            >
              <Text
                style={[
                  styles.textoAcao,
                  { color: cores.textoSecundario },
                ]}
              >
                Cancelar
              </Text>
            </TouchableOpacity>

            {enviando ? (
              <ActivityIndicator
                style={{ marginTop: 10 }}
                color={cores.primario}
              />
            ) : null}
          </View>
        </View>
      </Modal>
      <Footer />
    </View>
  );
}
