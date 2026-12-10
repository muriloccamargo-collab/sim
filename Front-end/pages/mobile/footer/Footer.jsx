
import React, { useState, useRef, useEffect } from "react";

import {
  View,
  Image,
  TouchableOpacity,
  Modal,
  Text,
  Animated,
  ScrollView,
} from "react-native";

import useRouteNavigation from "../navigation/useRouteNavigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import styles from "./FooterStyle";
import { useTema } from "../tema/TemaContext";
import { useAuth } from "../services/AuthContext";

export default function Footer() {
  const icones = [
    {
      nome: "Dashboard",
      destino: "Dashboard",
      imagem: require("../../../assets/Dashboard.png"),
    },
    {
      nome: "Documento",
      destino: "Documento",
      imagem: require("../../../assets/Documento.png"),
    },
    {
      nome: "Integrar",
      destino: "Integrar",
      imagem: require("../../../assets/Integrar.png"),
    },
    {
      nome: "Opcoes",
      imagem: require("../../../assets/Opcoes.png"),
    },
  ];

  const outrasTelas = [
    { nome: "Importação", destino: "Importacao" },
    { nome: "Validação", destino: "Validacao" },
    { nome: "Administração", destino: "Administracao" },
  ];

  const { cores } = useTema();
  const navigation = useRouteNavigation();
  const pathname = "/" + navigation.route;
  const { usuario } = useAuth();
  const insets = useSafeAreaInsets();

  const perfilAcesso = String(usuario?.perfilAcesso || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  const ehAdministrador = perfilAcesso === "administrador";

  const telasDisponiveis = outrasTelas.filter(
    (item) =>
      item.destino !== "Administracao" || ehAdministrador
  );

  const [menuAberto, setMenuAberto] = useState(false);
  const [botaoPressionado, setBotaoPressionado] = useState(null);

  const deslocamento = useRef(
    new Animated.Value(300)
  ).current;

  useEffect(() => {
    if (menuAberto) {
      Animated.timing(deslocamento, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [menuAberto, deslocamento]);

  function fecharMenu() {
    Animated.timing(deslocamento, {
      toValue: 300,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setMenuAberto(false);
    });
  }

  function navegarPara(destino) {
    fecharMenu();
    navigation.navigate(destino);
  }

  const rotas = {
    Dashboard: "/Dashboard",
    Documento: "/atendimento",
    Integrar: "/integracoes",
  };

  const rotasOpcoes = [
    "/importacao",
    "/analise",
    "/validacao",
    "/administracao",
    "/perfil",
  ];

  return (
    <>
      {/* FOOTER */}
      <View
        style={[
          styles.footer,
          {
            // Altura de sempre (75) mais a área segura do aparelho: os
            // ícones ficam na parte de cima, e o espaço de baixo é o que o
            // sistema reserva para a barra de navegação.
            height: 75 + (insets.bottom || 0),
            paddingBottom: insets.bottom || 0,
            backgroundColor: cores.card,
            borderColor: cores.secundario,
          },
        ]}
      >
        {icones.map((icone) => {
          const estaEmUmaOpcao = rotasOpcoes.some((rota) =>
            pathname.toLowerCase().includes(rota)
          );

          const ativo =
            icone.nome === "Opcoes"
              ? menuAberto || estaEmUmaOpcao
              : pathname.toLowerCase() ===
                rotas[icone.nome]?.toLowerCase();

          const pressionado = botaoPressionado === icone.nome;

          return (
            <TouchableOpacity
              key={icone.nome}
              style={styles.botao}
              onPress={() => {
                if (icone.nome === "Opcoes") {
                  if (menuAberto) {
                    fecharMenu();
                  } else {
                    setMenuAberto(true);
                  }
                } else {
                  navigation.navigate(icone.destino);
                }
              }}
              onPressIn={() => setBotaoPressionado(icone.nome)}
              onPressOut={() => setBotaoPressionado(null)}
              activeOpacity={1}
            >
              <View
                style={[
                  styles.areaIcone,

                  // Destaque permanente da tela selecionada
                  ativo && [
                    styles.destaque,
                    {
                      backgroundColor: cores.input,
                      shadowColor: cores.primario,
                    },
                  ],

                  // Cor diferente enquanto o botão é pressionado
                  pressionado && {
                    backgroundColor: cores.primario,
                    borderRadius: 12,
                    shadowColor: cores.primario,
                    shadowOpacity: 0.7,
                    shadowRadius: 6,
                    elevation: 6,
                  },
                ]}
              >
                <Image
                  source={icone.imagem}
                  style={[
                    styles.icone,
                    {
                      tintColor: pressionado
                        ? cores.card
                        : ativo
                        ? cores.primario
                        : cores.textoSecundario,
                    },
                  ]}
                  resizeMode="contain"
                />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* MENU LATERAL */}
      <Modal
        visible={menuAberto}
        transparent
        animationType="none"
        onRequestClose={fecharMenu}
      >
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            justifyContent: "flex-end",
            backgroundColor: "rgba(0,0,0,0.5)",
          }}
        >
          {/* Área externa para fechar */}
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={fecharMenu}
          />

          {/* PAINEL LATERAL */}
          <Animated.View
            style={{
              width: "75%",
              height: "100%",
              backgroundColor: cores.card,
              padding: 20,
              borderLeftWidth: 1,
              borderColor: cores.secundario,
              transform: [{ translateX: deslocamento }],
            }}
          >
            {/* CABEÇALHO */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 20,
              }}
            >
              <Text
                style={{
                  color: cores.texto,
                  fontSize: 22,
                  fontWeight: "bold",
                }}
              >
                Outras opções
              </Text>

              <TouchableOpacity
                onPress={fecharMenu}
                style={{ padding: 5 }}
              >
                <Text
                  style={{
                    color: cores.texto,
                    fontSize: 28,
                  }}
                >
                  ×
                </Text>
              </TouchableOpacity>
            </View>

            {/* LISTA DE TELAS */}
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
            >
              {telasDisponiveis.map((item) => {
                const rotaItem =
                  item.destino === "Importacao"
                    ? "/Importacao"
                    : `/${item.destino.toLowerCase()}`;

                const ativo =
                  pathname.toLowerCase() ===
                  rotaItem.toLowerCase();

                return (
                  <TouchableOpacity
                    key={item.destino}
                    onPress={() => navegarPara(item.destino)}
                    activeOpacity={0.7}
                    style={{
                      paddingVertical: 17,
                      paddingHorizontal: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: cores.secundario,
                      backgroundColor: ativo
                        ? cores.input
                        : "transparent",
                      borderRadius: 6,
                    }}
                  >
                    <Text
                      style={{
                        color: ativo
                          ? cores.primario
                          : cores.texto,
                        fontSize: 16,
                        fontWeight: ativo
                          ? "bold"
                          : "normal",
                      }}
                    >
                      {item.nome}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* PERFIL FIXADO EMBAIXO */}
            <TouchableOpacity
              onPress={() => navegarPara("Perfil")}
              activeOpacity={0.7}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 16,
                paddingHorizontal: 12,
                borderTopWidth: 1,
                borderTopColor: cores.secundario,
                marginTop: 10,
              }}
            >
              <Text
                style={{
                  color:
                    pathname.toLowerCase() === "/perfil"
                      ? cores.primario
                      : cores.texto,
                  fontSize: 17,
                  fontWeight: "bold",
                }}
              >
                Perfil
              </Text>

              <Image
                source={require("../../../assets/Perfil.png")}
                style={{
                  width: 30,
                  height: 30,
                  resizeMode: "contain",
                  tintColor:
                    pathname.toLowerCase() === "/perfil"
                      ? cores.primario
                      : cores.textoSecundario,
                }}
              />
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}
