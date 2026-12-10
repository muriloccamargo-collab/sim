import React, { useEffect, useMemo, useState } from "react";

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
import { storage } from "../../../services/storage";

// "Lembrar de mim": mesma ideia do desktop (pages/desktop/login/Login.jsx),
// que guarda só o E-MAIL em localStorage. Aqui uso o storage do app, que é
// localStorage na web e SecureStore no celular. A senha nunca é guardada.
const CHAVE_EMAIL_LEMBRADO = "labflow_email_lembrado";

export default function Login() {
  const router = useRouteNavigation();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [lembrar, setLembrar] = useState(false);

  const { cores, modoEscuro } = useTema();
  const { entrar: autenticar } = useAuth();
  const { t } = useIdioma();

  const styles = useMemo(
    () => criarLoginStyles(cores, modoEscuro),
    [cores, modoEscuro]
  );

  // Ao abrir a tela, se houver um e-mail lembrado, preenche o campo e
  // deixa a caixa marcada — igual ao desktop.
  useEffect(() => {
    let ativo = true;

    storage
      .get(CHAVE_EMAIL_LEMBRADO)
      .then((salvo) => {
        if (!ativo || !salvo) return;
        setEmail(salvo);
        setLembrar(true);
      })
      .catch(() => {});

    return () => {
      ativo = false;
    };
  }, []);

  async function entrar() {
    if (entrando) return;

    if (!email.trim() || !senha) {
      Alert.alert(t("erro"), t("preencherCampos"));
      return;
    }

    setEntrando(true);

    try {
      // Só o e-mail é lembrado (nunca a senha). Desmarcar a caixa apaga
      // o que estava salvo.
      try {
        if (lembrar) {
          await storage.set(CHAVE_EMAIL_LEMBRADO, email.trim());
        } else {
          await storage.remove(CHAVE_EMAIL_LEMBRADO);
        }
      } catch (erroStorage) {
        // Falha ao gravar não pode impedir o login.
      }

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

        {/* "Lembrar de mim" + "Esqueceu a senha?", na mesma linha que no
            desktop (optionsRow). */}
        <View style={styles.linhaOpcoes}>
          <TouchableOpacity
            style={styles.caixaMarcar}
            activeOpacity={0.7}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: lembrar }}
            onPress={() => setLembrar((valor) => !valor)}
          >
            <View
              style={[
                styles.quadroMarcar,
                lembrar && styles.quadroMarcarAtivo,
              ]}
            >
              {lembrar && (
                <Ionicons name="checkmark" size={12} color="#FFFFFF" />
              )}
            </View>

            <Text style={styles.textoLembrar}>
              {t("lembrarDeMim")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.navigate("RecuperarSenha")}
          >
            <Text style={styles.textoLink}>
              {t("esqueceuSenha")}
            </Text>
          </TouchableOpacity>
        </View>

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
