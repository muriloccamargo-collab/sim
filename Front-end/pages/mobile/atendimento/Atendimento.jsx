
import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { atendimentoStyles as styles } from "./AtendimentoStyles";
import Footer from "../footer/Footer";
import Header from "../header/Header";
import { useTema } from "../tema/TemaContext";

import { carregarDocumentos } from "../services/consulta";
import { useConsultaComFoco } from "../services/useConsultaComFoco";
import {
  listarValidacoesPendentes,
  buscarValidacao,
} from "../services/validacaoService";

import {
  filtrarPorStatus,
  normalizarDocumentos,
} from "../services/apresentacao";

import {
  formatarDataHora,
  statusParaInterface,
} from "../services/formatadores";

export default function Atendimento({ navigation }) {
  const [filtro, setFiltro] = useState("Todos");
  const { cores } = useTema();

  // Documentos vindos da API, normalizados em um lugar só.
  const { dados, carregando, erro, recarregar } =
    useConsultaComFoco(() => carregarDocumentos({ tamanho: 100 }));

  const documentos = useMemo(
    () => normalizarDocumentos(dados?.documentos ?? []),
    [dados]
  );

  // Correção pendente de cada documento.
  //
  // A fila /Validacao/pendentes só devolve o idValidacao. Para saber o
  // resultado e a observação do revisor é preciso buscar cada validação
  // em /Validacao/{id}. Fazemos isso só para os documentos em revisão,
  // que são poucos, e em paralelo. Se a rota responder 403 (Funcionário
  // não tem fila) o mapa fica vazio e o card segue sem essa linha.
  const [correcoes, setCorrecoes] = useState({});

  const idsEmRevisao = useMemo(
    () =>
      documentos
        .filter((documento) => documento.rotulo === "Revisando")
        .map((documento) => documento.idDocumento)
        .join(","),
    [documentos]
  );

  useEffect(() => {
    let ativo = true;

    async function carregarCorrecoes() {
      try {
        const fila = await listarValidacoesPendentes();

        if (!Array.isArray(fila) || fila.length === 0) {
          if (ativo) setCorrecoes({});
          return;
        }

        // A fila vem ordenada: o último id de cada documento vale.
        const idPorDocumento = new Map();

        for (const item of fila) {
          if (item?.idDocumento != null && item?.idValidacao != null) {
            idPorDocumento.set(
              String(item.idDocumento),
              item.idValidacao
            );
          }
        }

        const entradas = await Promise.all(
          [...idPorDocumento.entries()].map(
            async ([idDocumento, idValidacao]) => {
              try {
                const detalhe = await buscarValidacao(idValidacao);
                return [idDocumento, detalhe];
              } catch {
                return null;
              }
            }
          )
        );

        if (!ativo) return;

        const mapa = {};

        for (const entrada of entradas) {
          if (entrada) mapa[entrada[0]] = entrada[1];
        }

        setCorrecoes(mapa);
      } catch {
        // Sem fila (403): o card continua sem a linha de correção.
        if (ativo) setCorrecoes({});
      }
    }

    if (idsEmRevisao) {
      carregarCorrecoes();
    }

    return () => {
      ativo = false;
    };
  }, [idsEmRevisao]);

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

              // Correção registrada pelo revisor, se houver.
              const correcao = correcoes[String(documento.idDocumento)];

              const temCorrecao = Boolean(
                correcao?.resultado &&
                  correcao.resultado !== "Pendente" &&
                  correcao.resultado !== "Ignorada"
              );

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
                          backgroundColor: statusInfo.fundo,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.textoStatus,
                          { color: statusInfo.cor },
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
                            { color: statusInfo.cor },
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

      <Footer />
    </View>
  );
}
