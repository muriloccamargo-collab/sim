
import { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  ActivityIndicator,
  RefreshControl,
} from "react-native";

import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";

import styles from "./validacaoStyle";
import Footer from "../footer/Footer";
import Header from "../header/Header";
import { useTema } from "../tema/TemaContext";

import { carregarDocumentos } from "../services/consulta";
import { useConsultaComFoco } from "../services/useConsultaComFoco";

import {
  filtrarPorStatus,
  normalizarDocumentos,
  normalizarTexto,
} from "../services/apresentacao";

const filtros = [
  "Todos",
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
  const [filtro, setFiltro] = useState("Todos");

  const [periodo] = useState("mes");
  const [ordenacao, setOrdenacao] = useState("recentes");

  const [pagina, setPagina] = useState(1);

  const [atualizando, setAtualizando] = useState(false);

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

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: cores.background },
      ]}
    >

      <View style={styles.conteudo}>
        <View style={styles.sim}>
          <Header titulo="Central de Validação" />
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
                setFiltro(item);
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
            { paddingBottom: 75 },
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

      <Footer />
    </View>
  );
}
