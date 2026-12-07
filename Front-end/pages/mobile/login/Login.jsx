import React, { useMemo, useState } from "react";

import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";

import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import useRouteNavigation from "../navigation/useRouteNavigation";

import { criarLoginStyles } from "./LoginStyles";
import { useTema } from "../tema/TemaContext";
import { useAuth } from "../services/AuthContext";

import { useIdioma } from "../idioma/IdiomaContext";
import SeletorIdioma from "../idioma/SeletorIdioma";

export default function Login() {
  const router = useRouteNavigation();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [entrando, setEntrando] = useState(false);

  const { cores, modoEscuro } = useTema();
  const { entrar: autenticar } = useAuth();
  const { t } = useIdioma();

  const styles = useMemo(
    () => criarLoginStyles(cores, modoEscuro),
    [cores, modoEscuro]
  );

  async function entrar() {
    if (entrando) return;

    if (!email.trim() || !senha) {
      Alert.alert(t("erro"), t("preencherCampos"));
      return;
    }

    setEntrando(true);

    try {
      await autenticar(email.trim(), senha);
    } catch (erro) {
      Alert.alert(t("erro"), erro.message);
    } finally {
      setEntrando(false);
    }
  }

  const coresGradiente = modoEscuro
    ? ["#15423E", "#013535"]
    : ["#014846", "#053734"];

  return (
    <LinearGradient
      colors={coresGradiente}
      start={{ x: 0, y: 0 }}
      end={{ x: 2, y: 0 }}
      style={styles.container}
    >
      <StatusBar style="light" />

      <View style={styles.banner}>
        <Image
          source={require("../../../assets/fundo.png")}
          style={styles.formaBanner}
          resizeMode="cover"
        />

        <Image
          source={require("../../../assets/Logo-branco.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={styles.slogan}>
          {t("automacao")}{"\n"}
          {t("documentos")}
        </Text>
      </View>

      <ScrollView
        style={styles.cartao}
        contentContainerStyle={styles.conteudoCartao}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ marginBottom: 22 }}>
          <SeletorIdioma />
        </View>

        <Text style={styles.boasVindas}>
          {t("boasVindas")}
        </Text>

        <Text style={styles.titulo}>
          {t("tituloLogin")}
        </Text>

        <TextInput
          style={styles.input}
          placeholder={t("email")}
          placeholderTextColor={cores.textoSecundario}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          value={email}
          onChangeText={setEmail}
        />

        <View style={styles.senhaContainer}>
          <TextInput
            style={styles.inputSenha}
            placeholder={t("senha")}
            placeholderTextColor={cores.textoSecundario}
            secureTextEntry={!mostrarSenha}
            value={senha}
            onChangeText={setSenha}
          />

          <TouchableOpacity
            style={styles.iconeSenha}
            onPress={() => setMostrarSenha(!mostrarSenha)}
          >
            <Ionicons
              name={mostrarSenha ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={cores.textoSecundario}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.esqueciSenha}
          onPress={() => router.navigate("RecuperarSenha")}
        >
          <Text style={styles.textoLink}>
            {t("esqueceuSenha")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.botaoEntrar,
            entrando && styles.botaoEntrarCarregando,
          ]}
          activeOpacity={0.8}
          disabled={entrando}
          onPress={entrar}
        >
          {entrando ? (
            <View style={styles.conteudoBotaoEntrar}>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={styles.textoBotaoEntrar}>
                {t("entrando")}
              </Text>
            </View>
          ) : (
            <Text style={styles.textoBotaoEntrar}>
              {t("login")}
            </Text>
          )}
        </TouchableOpacity>

        {/* O cadastro é feito apenas por um administrador, dentro de
            Administração → "+ Novo". Por isso não há link de "Criar uma
            conta" aqui: um usuário comum não pode se autocadastrar. */}
      </ScrollView>

      {/* Véu de carregamento: cobre a tela enquanto a sessão é aberta,
          evitando que o usuário toque em algo durante a autenticação. */}
      {entrando && (
        <View style={styles.veuCarregamento}>
          <View style={styles.caixaCarregamento}>
            <ActivityIndicator size="large" color={cores.primario} />
            <Text style={styles.textoCarregamento}>
              {t("entrando")}
            </Text>
          </View>
        </View>
      )}
    </LinearGradient>
  );
}
