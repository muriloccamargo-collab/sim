import React, { useCallback, useMemo, useState } from "react";

import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
} from "react-native";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { criarIntegracaoStyles } from "./IntegracoesStyles";
import Header from "../header/Header";
import Footer from "../footer/Footer";
import FaixaDaBarraDoCelular from "../footer/FaixaDaBarraDoCelular";
import { useTema } from "../tema/TemaContext";

// Dados reais da API (GET /api/Integracao) — antes esta tela usava um
// array fixo (SAP, TOTVS, Dynamics...), que não vinha de lugar nenhum.
import { listarIntegracoes } from "../../../services/integracoesApi";
import { useConsultaComFoco } from "../services/useConsultaComFoco";

// A API devolve os nomes em PascalCase ou camelCase dependendo do
// serializador, e `conectado` pode vir como booleano ou não vir.
// Mesma normalização que o desktop usa em integracoes.jsx.
function normalizarIntegracao(item) {
    const data = item.dataUltimaSincronizacao ?? item.DataUltimaSincronizacao;
    const status = item.conectado ?? item.Conectado;

    return {
        id:
            item.idIntegracao ??
            item.IdIntegracao ??
            item.id ??
            item.nomeEmpresa,
        nome:
            item.nomeEmpresa ??
            item.NomeEmpresa ??
            item.nome ??
            item.Nome ??
            "Empresa sem nome",
        logo: item.logoBase64 ?? item.LogoBase64 ?? null,
        data,
        // Se o campo booleano não vier, cai para "tem data de sincronização".
        conectado: typeof status === "boolean" ? status : !!data,
    };
}

// "07/12/2026 às 13:48" — mesma formatação do desktop.
function formatarData(data) {
    if (!data) return "Ainda não sincronizado";

    const dataValida = new Date(data);

    if (Number.isNaN(dataValida.getTime())) return "Data indisponível";

    const dia = dataValida.toLocaleDateString("pt-BR");
    const hora = dataValida.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
    });

    return `${dia} às ${hora}`;
}

export default function Integracoes() {
    const [busca, setBusca] = useState("");

    const { cores, modoEscuro } = useTema();

    // Recria os estilos sempre que o tema mudar
    const styles = useMemo(
        () => criarIntegracaoStyles(cores, modoEscuro),
        [cores, modoEscuro]
    );

    // Mesma consulta do desktop: GET /api/Integracao.
    const { dados, carregando, erro, recarregar } = useConsultaComFoco(
        useCallback(() => listarIntegracoes(), [])
    );

    // A lista vem como array direto ou dentro de { items: [...] }.
    const integracoes = useMemo(() => {
        const lista = Array.isArray(dados)
            ? dados
            : Array.isArray(dados?.items)
            ? dados.items
            : [];

        return lista.map(normalizarIntegracao);
    }, [dados]);

    // Pesquisa por nome da empresa + ordenação pela sincronização mais
    // recente, igual ao desktop.
    const lista = useMemo(() => {
        const termo = busca.trim().toLowerCase();

        const filtradas = termo
            ? integracoes.filter((item) =>
                  item.nome.toLowerCase().includes(termo)
              )
            : integracoes;

        return [...filtradas].sort(
            (a, b) =>
                new Date(b.data ?? 0).getTime() -
                new Date(a.data ?? 0).getTime()
        );
    }, [integracoes, busca]);

    const mensagemErro = erro
        ? "Não foi possível carregar as integrações."
        : "";

    return (
        <View style={styles.container}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.conteudo}
            >
                <Header titulo="Integrações Corporativas" />

                <View style={styles.sim}>
                    <Text style={styles.subtitulo}>
                        Empresas identificadas nos documentos processados
                    </Text>
                </View>

                {/* Pesquisa por empresa — igual ao desktop */}
                <View style={styles.searchBox}>
                    <Ionicons
                        name="search"
                        size={18}
                        color={cores.textoSecundario}
                    />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Pesquisar empresa..."
                        placeholderTextColor={cores.textoSecundario}
                        value={busca}
                        onChangeText={setBusca}
                    />
                </View>

                {carregando ? (
                    <View style={styles.estado}>
                        <ActivityIndicator size="large" color={cores.primario} />
                    </View>
                ) : mensagemErro ? (
                    <View style={styles.estado}>
                        <Ionicons
                            name="cloud-offline-outline"
                            size={40}
                            color={cores.textoSecundario}
                        />
                        <Text style={styles.textoEstado}>{mensagemErro}</Text>
                        <TouchableOpacity
                            onPress={recarregar}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.textoAcao}>
                                Tentar novamente
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : lista.length === 0 ? (
                    <View style={styles.estado}>
                        <MaterialCommunityIcons
                            name="domain"
                            size={42}
                            color={cores.textoSecundario}
                        />
                        <Text style={styles.textoEstado}>
                            {busca.trim()
                                ? "Nenhuma empresa encontrada"
                                : "Nenhuma empresa identificada"}
                        </Text>
                    </View>
                ) : (
                    <View style={styles.lista}>
                        {lista.map((item) => (
                            <View key={item.id ?? item.nome} style={styles.card}>
                                {/* Logo da empresa. O desktop usa o ícone
                                    "domain" quando a API não manda
                                    logoBase64 — é o caso hoje. */}
                                <View style={styles.logoContainer}>
                                    <View style={styles.logo}>
                                        <MaterialCommunityIcons
                                            name="domain"
                                            size={26}
                                            color="#FFFFFF"
                                        />
                                    </View>
                                </View>

                                {/* Informações */}
                                <View style={styles.informacoes}>
                                    <Text style={styles.nome} numberOfLines={2}>
                                        {item.nome}
                                    </Text>

                                    <View
                                        style={[
                                            styles.status,
                                            item.conectado
                                                ? styles.statusConectado
                                                : styles.statusAtencao,
                                        ]}
                                    >
                                        <View
                                            style={[
                                                styles.seloPonto,
                                                item.conectado
                                                    ? styles.seloPontoConectado
                                                    : styles.seloPontoAtencao,
                                            ]}
                                        />
                                        <Text
                                            style={[
                                                styles.textoStatus,
                                                item.conectado
                                                    ? styles.textoConectado
                                                    : styles.textoAtencao,
                                            ]}
                                        >
                                            {item.conectado
                                                ? "Conectado"
                                                : "Desconectado"}
                                        </Text>
                                    </View>

                                    <View style={styles.linhaInfo}>
                                        <MaterialCommunityIcons
                                            name="plus"
                                            size={13}
                                            color={cores.textoSecundario}
                                        />
                                        <Text style={styles.textoInfo}>
                                            Notas fiscais e dados cadastrais
                                        </Text>
                                    </View>

                                    <View style={styles.linhaInfo}>
                                        <MaterialCommunityIcons
                                            name="sync"
                                            size={13}
                                            color={cores.textoSecundario}
                                        />
                                        <View style={styles.syncTexto}>
                                            <Text style={styles.rotuloSync}>
                                                Última sincronização
                                            </Text>
                                            <Text style={styles.data}>
                                                {formatarData(item.data)}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            </View>
                        ))}
                    </View>
                )}
            </ScrollView>
      <FaixaDaBarraDoCelular cor={cores.background} />

      <Footer />
    </View>
    );
}
