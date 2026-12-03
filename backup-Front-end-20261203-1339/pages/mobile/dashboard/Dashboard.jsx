
import React, { useMemo, useState } from "react";

import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  Pressable,
} from "react-native";

import { StatusBar } from "expo-status-bar";

import { Ionicons, MaterialCommunityIcons} from "@expo/vector-icons";

import { dashboardStyles as styles } from "./DashboardStyles";
import Footer from "../footer/Footer";
import { useTema } from "../tema/TemaContext";

import { carregarResumoDashboard } from "../services/consulta";
import { useConsultaComFoco } from "../services/useConsultaComFoco";

import {
  calcularIndicadores,
  calcularSerieMensal,
  documentosRecentes,
  escalaDaSerie,
} from "../services/apresentacao";

export default function Dashboard({ navigation }) {
  const { cores, modoEscuro } = useTema();

  // Controle do período do gráfico
  const [periodoGrafico, setPeriodoGrafico] = useState(6);
  const [menuPeriodoAberto, setMenuPeriodoAberto] = useState(false);

  const opcoesPeriodo = [
    { valor: 3, texto: "Últimos 3 meses" },
    { valor: 6, texto: "Últimos 6 meses" },
    { valor: 12, texto: "Últimos 12 meses" },
  ];

  // Carrega os dados sempre que o Dashboard recebe foco.
  // A consulta vive em Services/consulta.js; aqui só se consome o resultado.
  const { dados, carregando, erro } = useConsultaComFoco(
    () => carregarResumoDashboard({ tamanho: 100 })
  );

  const documentos = dados?.documentos ?? [];
  const pendentes = dados?.pendentes ?? 0;
  const mensagemErro = erro ?? "";

  // Indicadores calculados com os documentos da API
  const indicadores = useMemo(
    () => calcularIndicadores(documentos, pendentes),
    [documentos, pendentes]
  );

  // Gráfico de documentos enviados no período selecionado
  const meses = useMemo(
    () => calcularSerieMensal(documentos, periodoGrafico),
    [documentos, periodoGrafico]
  );

  const escalaGrafico = escalaDaSerie(meses);

  // Últimos três documentos enviados
  const arquivos = useMemo(
    () => documentosRecentes(documentos, 3),
    [documentos]
  );

  function abrirDocumento(arquivo) {
    navigation?.navigate?.("Analise", {
      idDocumento: arquivo.id,
      nomeDocumento: arquivo.nome,
    });
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: cores.background },
      ]}
    >
      <StatusBar
        style={modoEscuro ? "light" : "dark"}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.conteudo}
      >
        {/* Título */}
        <Text
          style={[
            styles.titulo,
            { color: cores.texto },
          ]}
        >
          Dashboard
        </Text>

        {/* Indicadores */}
        <View style={styles.gradeIndicadores}>
          {indicadores.map((item) => {
            const corIcone = modoEscuro
              ? item.corDark
              : item.corLight;

            return (
              <View
                key={item.tipo}
                style={[
                  styles.cardIndicador,
                  {
                    backgroundColor: cores.card,
                    borderColor: cores.borda,
                  },
                ]}
              >
                <View style={styles.linhaIndicador}>
                  {item.tipo === "precisao" ? (
                    <MaterialCommunityIcons
                      name="bullseye-arrow"
                      size={35}
                      color={corIcone}
                    />
                  ) : (
                    <Ionicons
                      name={item.icone}
                      size={35}
                      color={corIcone}
                    />
                  )}

                  <Text
                    style={[
                      styles.valorIndicador,
                      { color: cores.texto },
                    ]}
                  >
                    {item.titulo}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.descricaoIndicador,
                    { color: cores.textoSecundario },
                  ]}
                >
                  {item.descricao}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Gráfico */}
        <View
          style={[
            styles.cardGrafico,
            {
              backgroundColor: cores.card,
              borderColor: cores.borda,
            },
          ]}
        >
          {/* Cabeçalho do gráfico */}
          <View style={styles.cabecalhoGrafico}>
            <Text
              style={[
                styles.tituloGrafico,
                { color: cores.texto },
              ]}
            >
              Documentos enviados
            </Text>

            <Pressable
              onPress={() => setMenuPeriodoAberto(true)}
              style={[
                styles.seletorPeriodo,
                { borderColor: cores.borda },
              ]}
            >
              <Text
                style={[
                  styles.textoPeriodo,
                  { color: cores.textoSecundario },
                ]}
              >
                Últimos {periodoGrafico} meses
              </Text>

              <Ionicons
                name="chevron-down"
                size={12}
                color={cores.textoSecundario}
              />
            </Pressable>
          </View>

          {/* Área das barras */}
          <View style={styles.grafico}>
            <View style={styles.eixoY}>
              {[4, 3, 2, 1, 0].map((divisao) => (
                <Text
                  key={divisao}
                  style={[
                    styles.textoEixo,
                    { color: cores.textoSecundario },
                  ]}
                >
                  {Math.round(
                    escalaGrafico * divisao / 4
                  )}
                </Text>
              ))}
            </View>

            <View style={styles.areaBarras}>
              {[0, 1, 2, 3, 4].map((linha) => (
                <View
                  key={linha}
                  style={[
                    styles.linhaGrade,
                    {
                      bottom: `${linha * 25}%`,
                      backgroundColor: modoEscuro
                        ? "#2E3A38"
                        : "#E9EFEE",
                    },
                  ]}
                />
              ))}

              <View style={styles.barras}>
                {meses.map((item, index) => {
                  let corBarra;

                  if (index === meses.length - 1) {
                    corBarra = modoEscuro
                      ? "#4AF272"
                      : "#00645F";
                  } else if (index >= 3) {
                    corBarra = "#299D91";
                  } else {
                    corBarra = modoEscuro
                      ? "#1B4741"
                      : "#8CCFC4";
                  }

                  return (
                    <View
                      key={`${item.mes}-${index}`}
                      style={styles.colunaBarra}
                    >
                      <View
                        style={[
                          styles.barra,
                          {
                            height: `${item.valor}%`,
                            backgroundColor: corBarra,
                          },
                        ]}
                      />

                      <Text
                        style={[
                          styles.textoMes,
                          { color: cores.textoSecundario },
                        ]}
                      >
                        {item.mes}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        </View>

        {/* Modal para escolher o período */}
        <Modal
          visible={menuPeriodoAberto}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuPeriodoAberto(false)}
        >
          <Pressable
            onPress={() => setMenuPeriodoAberto(false)}
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.35)",
              justifyContent: "center",
              alignItems: "center",
              padding: 25,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 300,
                backgroundColor: cores.card,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: cores.borda,
                padding: 12,
              }}
            >
              <Text
                style={{
                  color: cores.texto,
                  fontSize: 16,
                  fontWeight: "600",
                  marginBottom: 12,
                }}
              >
                Período do gráfico
              </Text>

              {opcoesPeriodo.map((opcao) => (
                <Pressable
                  key={opcao.valor}
                  onPress={() => {
                    setPeriodoGrafico(opcao.valor);
                    setMenuPeriodoAberto(false);
                  }}
                  style={{
                    paddingVertical: 13,
                    paddingHorizontal: 10,
                    borderRadius: 8,
                    backgroundColor:
                      periodoGrafico === opcao.valor
                        ? cores.background
                        : "transparent",
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: cores.texto }}>
                    {opcao.texto}
                  </Text>

                  {periodoGrafico === opcao.valor && (
                    <Ionicons
                      name="checkmark"
                      size={18}
                      color={cores.vinho || "#650000"}
                    />
                  )}
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Modal>

        {/* Arquivos recentes */}
        <Text
          style={[
            styles.tituloRecentes,
            { color: cores.texto },
          ]}
        >
          Arquivos Recentes
        </Text>

        <View style={styles.listaArquivos}>
          {carregando && (
            <Text
              style={[
                styles.tamanhoArquivo,
                {
                  color: cores.textoSecundario,
                  textAlign: "center",
                },
              ]}
            >
              Carregando documentos...
            </Text>
          )}

          {!carregando && mensagemErro !== "" && (
            <Text
              style={[
                styles.tamanhoArquivo,
                {
                  color: cores.textoSecundario,
                  textAlign: "center",
                },
              ]}
            >
              {mensagemErro}
            </Text>
          )}

          {!carregando &&
            mensagemErro === "" &&
            arquivos.length === 0 && (
              <Text
                style={[
                  styles.tamanhoArquivo,
                  {
                    color: cores.textoSecundario,
                    textAlign: "center",
                  },
                ]}
              >
                Nenhum documento enviado ainda.
              </Text>
            )}

          {arquivos.map((arquivo) => (
            <TouchableOpacity
              key={arquivo.id}
              style={[
                styles.cardArquivo,
                {
                  backgroundColor: cores.card,
                  borderColor: cores.borda,
                },
              ]}
              activeOpacity={0.75}
              onPress={() => abrirDocumento(arquivo)}
            >
              <MaterialCommunityIcons
                name="file-pdf-box"
                size={30}
                color={cores.vinho || "#650000"}
              />

              <View style={styles.infoArquivo}>
                <Text
                  style={[
                    styles.nomeArquivo,
                    { color: cores.texto },
                  ]}
                  numberOfLines={1}
                >
                  {arquivo.nome}
                </Text>

                <Text
                  style={[
                    styles.tamanhoArquivo,
                    { color: cores.textoSecundario },
                  ]}
                >
                  {arquivo.formato} {arquivo.tamanho}
                </Text>
              </View>

              <View
                style={[
                  styles.statusConcluido,
                  {
                    backgroundColor:
                      `${arquivo.status.cor}22`,
                  },
                ]}
              >
                <Ionicons
                  name={
                    arquivo.status.rotulo === "Aprovados"
                      ? "checkmark-circle"
                      : arquivo.status.rotulo === "Erros"
                      ? "alert-circle"
                      : "time-outline"
                  }
                  size={12}
                  color={arquivo.status.cor}
                />

                <Text
                  style={[
                    styles.textoConcluido,
                    { color: arquivo.status.cor },
                  ]}
                >
                  {arquivo.status.rotulo}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <Footer />
    </View>
  );
}
