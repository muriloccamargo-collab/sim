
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

// Deixa a cor principal levemente transparente
function corOpaca(cor, opacidade = 0.14) {
  if (!cor) {
    return `rgba(40, 127, 125, ${opacidade})`;
  }

  if (cor.startsWith("#")) {
    let hex = cor.replace("#", "");

    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((letra) => letra + letra)
        .join("");
    }

    if (hex.length === 6) {
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);

      return `rgba(${r}, ${g}, ${b}, ${opacidade})`;
    }
  }

  return `rgba(40, 127, 125, ${opacidade})`;
}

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
  const pathname = ("/" + navigation.route).toLowerCase();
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
    Dashboard: "/dashboard",
    Documento: "/atendimento",
    Integrar: "/integracoes",
  };

  // Rotas pertencentes ao menu Opções
  const rotasOpcoes = [
    "/importacao",
    "/analise",
    "/validacao",
    "/administracao",
    "/perfil",
  ];

  const estaEmUmaOpcao = rotasOpcoes.some((rota) =>
    pathname.includes(rota)
  );

  return (
    <>
      {/* FOOTER */}
      <View
        style={[
          styles.footer,
          {
            height: 75 + insets.bottom,
            paddingBottom: insets.bottom,
            backgroundColor: cores.card,
            borderColor: cores.secundario,
          },
        ]}
      >
        {icones.map((icone) => {
          const ativo =
            icone.nome === "Opcoes"
              ? menuAberto || estaEmUmaOpcao
              : pathname === rotas[icone.nome];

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
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.areaIcone,
                  ativo && {
                    backgroundColor: corOpaca(cores.primario, 0.14),
                  },
                ]}
              >
                <Image
                  source={icone.imagem}
                  style={[
                    styles.icone,
                    icone.nome === "Integrar" && styles.iconeIntegrar,
                    {
                      tintColor: cores.textoSecundario,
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
                    ? "/importacao"
                    : `/${item.destino.toLowerCase()}`;

                const ativo = pathname.includes(rotaItem);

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
                        ? corOpaca(cores.primario, 0.14)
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
                backgroundColor: pathname.includes("/perfil")
                  ? corOpaca(cores.primario, 0.14)
                  : "transparent",
                borderRadius: 6,
              }}
            >
              <Text
                style={{
                  color: pathname.includes("/perfil")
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
                  tintColor: cores.textoSecundario,
                }}
              />
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}
