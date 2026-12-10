
import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { atendimentoStyles as styles } from "./AtendimentoStyles";
import Header from "../header/Header";
import Footer from "../footer/Footer";
import FaixaDaBarraDoCelular from "../footer/FaixaDaBarraDoCelular";
import { useTema } from "../tema/TemaContext";

import { carregarDocumentos } from "../services/consulta";
import { useConsultaComFoco } from "../services/useConsultaComFoco";

import {
  filtrarPorStatus,
  normalizarDocumentos,
  normalizarTexto,
} from "../services/apresentacao";

import {
  formatarDataHora,
  statusParaInterface,
} from "../services/formatadores";

export default function Atendimento({ navigation }) {
  const [filtro, setFiltro] = useState("Todos");
  const { cores, modoEscuro } = useTema();

  // Documentos vindos da API, normalizados em um lugar só.
  const { dados, carregando, erro, recarregar } =
    useConsultaComFoco(() => carregarDocumentos({ tamanho: 100 }));

  const documentos = useMemo(
    () => normalizarDocumentos(dados?.documentos ?? []),
    [dados]
  );

  // A decisão do revisor já vem no próprio documento (ultimoResultado /
  // ultimasObservacoes). Antes eu tentava tirá-la da fila de
  // /Validacao/pendentes, mas essa fila só tem validações "Pendente":
  // assim que o revisor decide, o documento sai dela e a informação
  // se perdia. Por isso não é mais preciso consultar a fila aqui.
  const correcoes = useMemo(() => {
    const mapa = {};

    for (const documento of documentos) {
      if (documento?.idDocumento == null) continue;

      mapa[String(documento.idDocumento)] = {
        resultado: documento.ultimoResultado ?? null,
        observacoes: documento.ultimasObservacoes ?? null,
        data: documento.dataUltimaDecisao ?? null,
      };
    }

    return mapa;
  }, [documentos]);

  const filtros = [
    "Todos",
    "Processando",
    "Revisando",
    "Aprovados",
    "Erros",
  ];

  const documentosFiltrados = useMemo(
    () => filtrarPorStatus(documentos, filtro),
    [documentos, filtro]
  );

  function abrirAnalise(documento) {
    navigation?.navigate?.("Analise", {
      idDocumento: documento.idDocumento,
      nomeDocumento: documento.nomeArquivo,
    });
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: cores.background },
      ]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.conteudo}
      >
        <Header titulo="Central de Atendimentos" />

        <Text
          style={[
            styles.titulo,
            { color: cores.textoSecundario },
          ]}
        >
          Consulte Seus Documentos E Acesse Suas Análises
        </Text>

        <View style={styles.filtros}>
          {filtros.map((item) => {
            const isAtivo = filtro === item;

            return (
              <TouchableOpacity
                key={item}
                style={styles.filtro}
                onPress={() => setFiltro(item)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.textoFiltro,
                    { color: cores.texto },
                    isAtivo && [
                      styles.filtroAtivo,
                      { color: cores.vinho || "#650000" },
                    ],
                  ]}
                >
                  {item}
                </Text>

                {isAtivo && (
                  <View
                    style={[
                      styles.linhaAtiva,
                      {
                        backgroundColor:
                          cores.vinho || "#650000",
                      },
                    ]}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.lista}>
          {carregando ? (
            <ActivityIndicator
              size="large"
              color={cores.primario}
              style={{ marginTop: 30 }}
            />
          ) : erro ? (
            <View style={{ alignItems: "center", marginTop: 25 }}>
              <Text
                style={[
                  styles.semResultados,
                  { color: cores.textoSecundario },
                ]}
              >
                {erro}
              </Text>

              <TouchableOpacity
                onPress={recarregar}
                style={{
                  marginTop: 15,
                  padding: 10,
                }}
              >
                <Text style={{ color: cores.primario }}>
                  Tentar Novamente
                </Text>
              </TouchableOpacity>
            </View>
          ) : documentosFiltrados.length > 0 ? (
            documentosFiltrados.map((documento) => {
              // normalizarDocumentos() já devolve o status resolvido
              // (rotulo, descricao, cor, fundo). O documento normalizado
              // não tem a chave `statusDocumento` — o valor cru fica em
              // `statusApi`.
              const statusInfo = documento.rotulo
                ? documento
                : statusParaInterface(documento.statusApi);

              // Paleta explícita por status para evitar cores invertidas
              // ou herdadas incorretamente do formatador no modo claro.
              const statusNormalizado = normalizarTexto(
                `${statusInfo.rotulo || ""} ${documento.statusApi || ""}`
              );

              let tipoStatus = "outro";

              if (
                statusNormalizado.includes("revis") ||
                statusNormalizado.includes("valid")
              ) {
                tipoStatus = "revisando";
              } else if (statusNormalizado.includes("process")) {
                tipoStatus = "processando";
              } else if (
                statusNormalizado.includes("aprov") ||
                statusNormalizado.includes("concluido")
              ) {
                tipoStatus = "aprovado";
              } else if (
                statusNormalizado.includes("erro") ||
                statusNormalizado.includes("falh") ||
                statusNormalizado.includes("rejeit")
              ) {
                tipoStatus = "erro";
              }

              const paletaStatus = {
                claro: {
                  processando: { fundo: "#DCEFF7", cor: "#176B87" },
                  revisando: { fundo: "#FDEBD3", cor: "#C05621" },
                  aprovado: { fundo: "#DDF3E4", cor: "#237A45" },
                  erro: { fundo: "#FCE2E2", cor: "#B42318" },
                },
                escuro: {
                  processando: { fundo: "#193B45", cor: "#8ED9E8" },
                  revisando: { fundo: "#4A3520", cor: "#F0A868" },
                  aprovado: { fundo: "#183D2B", cor: "#8BE0A8" },
                  erro: { fundo: "#4A2428", cor: "#FF9B9B" },
                },
              };

              const statusVisual =
                tipoStatus === "outro"
                  ? { fundo: statusInfo.fundo, cor: statusInfo.cor }
                  : (modoEscuro ? paletaStatus.escuro : paletaStatus.claro)[
                      tipoStatus
                    ];

              // Correção registrada pelo revisor, se houver.
              const correcao = correcoes[String(documento.idDocumento)];

              // O selo só faz sentido quando o revisor PEDIU correção.
              // Um documento já aprovado também tem `ultimoResultado`
              // preenchido ("Aprovado") e não pode exibir o aviso.
              const pedeCorrecao = correcao?.resultado
                ? normalizarTexto(correcao.resultado)
                : "";

              const temCorrecao =
                pedeCorrecao !== "" &&
                pedeCorrecao !== "aprovado" &&
                pedeCorrecao !== "pendente" &&
                pedeCorrecao !== "ignorada" &&
                pedeCorrecao.includes("correcao");

              return (
                <TouchableOpacity
                  key={documento.idDocumento}
                  style={[
                    styles.card,
                    {
                      backgroundColor: cores.card,
                      borderColor: cores.borda,
                    },
                  ]}
                  activeOpacity={0.8}
                  onPress={() => abrirAnalise(documento)}
                >
                  <View style={styles.informacoes}>
                    <Text
                      style={[
                        styles.numero,
                        { color: cores.texto },
                      ]}
                    >
                      {documento.nome || "Documento Sem Nome"}
                    </Text>

                    <Text
                      style={[
                        styles.descricao,
                        { color: cores.textoSecundario },
                      ]}
                    >
                      {documento.formato
                        ? documento.formato.toUpperCase()
                        : "Arquivo"}{" "}
                      {documento.nivelConfianca != null
                        ? `• Confiança: ${documento.nivelConfianca}%`
                        : ""}
                    </Text>
                  </View>

                  <View style={styles.etiquetas}>
                    <View
                      style={[
                        styles.status,
                        {
                          backgroundColor: statusVisual.fundo,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.textoStatus,
                          { color: statusVisual.cor },
                        ]}
                      >
                        {statusInfo.rotulo}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.rodapeCard}>
                    <View style={styles.rodapeEsquerda}>
                      <Text
                        style={[
                          styles.data,
                          { color: cores.textoSecundario },
                        ]}
                      >
                        {formatarDataHora(documento.dataOriginal)}
                      </Text>

                      {/* Correção registrada pelo revisor. A observação
                          aparece entre aspas porque é texto livre. */}
                      {temCorrecao && (
                        <Text
                          style={[
                            styles.correcao,
                            { color: statusVisual.cor },
                          ]}
                        >
                          {correcao.resultado}
                          {correcao.observacoes
                            ? `: “${correcao.observacoes}”`
                            : ""}
                        </Text>
                      )}
                    </View>

                    <View style={styles.rodapeDireita}>
                      {/* Aviso de correção pendente, acima de "Ver
                          Análise": o documento precisa de atenção
                          antes de ser aprovado. */}
                      {temCorrecao && (
                        <View
                          style={[
                            styles.avisoCorrecao,
                            { borderColor: statusInfo.cor },
                          ]}
                        >
                          <Ionicons
                            name="alert"
                            size={12}
                            color={statusInfo.cor}
                          />
                          <Text
                            style={[
                              styles.textoAvisoCorrecao,
                              { color: statusInfo.cor },
                            ]}
                          >
                            Correção
                          </Text>
                        </View>
                      )}

                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <Text
                          style={{
                            color: cores.primario,
                            fontSize: 10,
                          }}
                        >
                          Ver Análise
                        </Text>

                        <Ionicons
                          name="chevron-forward"
                          size={20}
                          color={cores.primario}
                        />
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <Text
              style={[
                styles.semResultados,
                { color: cores.textoSecundario },
              ]}
            >
              {documentos.length === 0
                ? "Nenhum documento enviado ainda."
                : "Nenhum documento encontrado nesse filtro."}
            </Text>
          )}
        </View>
      </ScrollView>

      <FaixaDaBarraDoCelular cor={cores.background} />

      <Footer />
    </View>
  );
}
