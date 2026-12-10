
import React, { useMemo, useState } from "react";

import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
} from "react-native";

import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import useRouteNavigation from "../navigation/useRouteNavigation";

import { criarRecuperarSenhaStyles } from "./RecuperarSenhaStyle";
import { useTema } from "../tema/TemaContext";

import {
  solicitarCodigo,
  redefinirSenha,
  mensagemDeErro,
} from "../services/redefinicaoSenhaService";

export default function RecuperarSenhaScreen() {
  const router = useRouteNavigation();

  const [email, setEmail] = useState("");
  const [carregando, setCarregando] = useState(false);

  // Etapa 1: pedir o código. Etapa 2: informar o código e a nova senha.
  const [etapa, setEtapa] = useState(1);

  const [codigo, setCodigo] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");

  const [mostrarSenha, setMostrarSenha] = useState(false);

  const [erro, setErro] = useState("");

  const { cores, modoEscuro } = useTema();

  const styles = useMemo(
    () => criarRecuperarSenhaStyles(cores, modoEscuro),
    [cores, modoEscuro]
  );

  const coresGradiente = modoEscuro
    ? ["#15423E", "#013535"]
    : ["#003232", "#053734"];

  function voltarLogin() {
    router.replace("Login");
  }

  // ETAPA 1: pede o código para o e-mail informado.
  async function pedirCodigo() {
    const emailLimpo = email.trim().toLowerCase();

    if (!emailLimpo) {
      Alert.alert("Atenção", "Informe seu endereço de e-mail.");
      return;
    }

    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailValido.test(emailLimpo)) {
      Alert.alert(
        "E-mail inválido",
        "Informe um endereço de e-mail válido."
      );
      return;
    }

    setCarregando(true);
    setErro("");

    try {
      await solicitarCodigo(emailLimpo);

      setEmail(emailLimpo);
      setCodigo("");
      setNovaSenha("");
      setConfirmarSenha("");
      setEtapa(2);

      Alert.alert(
        "Código enviado",
        "Se este e-mail estiver cadastrado, você receberá um código de 6 dígitos. Ele vale por 15 minutos."
      );
    } catch (falha) {
      setErro(
        mensagemDeErro(
          falha,
          "Não foi possível enviar o código. Tente novamente."
        )
      );
    } finally {
      setCarregando(false);
    }
  }

  // ETAPA 2: confere o código e grava a nova senha.
  async function trocarSenha() {
    const codigoLimpo = codigo.trim();

    if (!/^\d{6}$/.test(codigoLimpo)) {
      Alert.alert(
        "Código inválido",
        "Digite os 6 dígitos que chegaram no seu e-mail."
      );
      return;
    }

    if (novaSenha.length < 8) {
      Alert.alert(
        "Senha curta",
        "A nova senha precisa ter pelo menos 8 caracteres."
      );
      return;
    }

    if (novaSenha !== confirmarSenha) {
      Alert.alert(
        "Senhas diferentes",
        "A confirmação precisa ser igual à nova senha."
      );
      return;
    }

    setCarregando(true);
    setErro("");

    try {
      await redefinirSenha(email.trim().toLowerCase(), codigoLimpo, novaSenha);

      Alert.alert(
        "Senha alterada",
        "Sua senha foi atualizada. Entre com a nova senha.",
        [{ text: "Ir para o login", onPress: voltarLogin }]
      );
    } catch (falha) {
      setErro(
        mensagemDeErro(
          falha,
          "Código inválido ou expirado. Tente novamente."
        )
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <LinearGradient
      colors={coresGradiente}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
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
          Automação inteligente{"\n"}
          de documentos.
        </Text>
      </View>

      <ScrollView
        style={styles.cartao}
        contentContainerStyle={styles.conteudoCartao}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.formulario}>
          <TouchableOpacity
            style={styles.voltar}
            activeOpacity={0.7}
            onPress={voltarLogin}
          >
            <Ionicons
              name="arrow-back-outline"
              size={20}
              color={cores.primario}
            />

            <Text style={styles.textoVoltar}>
              Voltar para o login
            </Text>
          </TouchableOpacity>

          <View style={styles.iconeContainer}>
            <Ionicons
              name="lock-closed-outline"
              size={35}
              color={cores.primario}
            />
          </View>

          <Text style={styles.boasVindas}>
            Recuperação de acesso
          </Text>

          <Text style={styles.titulo}>
            Esqueceu sua senha?
          </Text>

          <Text style={styles.descricao}>
            Não se preocupe! Informe o e-mail cadastrado na sua
            conta para solicitar a recuperação da sua senha.
          </Text>

          <Text style={styles.label}>
            E-mail cadastrado
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Digite seu e-mail"
            placeholderTextColor={cores.textoSecundario}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
            editable={!carregando && etapa === 1}
            returnKeyType="send"
            onSubmitEditing={etapa === 1 ? pedirCodigo : trocarSenha}
          />

          {/* ETAPA 2: código recebido + nova senha */}
          {etapa === 2 && (
            <>
              <Text style={styles.label}>
                Código recebido por e-mail
              </Text>

              <TextInput
                style={styles.input}
                placeholder="000000"
                placeholderTextColor={cores.textoSecundario}
                keyboardType="number-pad"
                maxLength={6}
                value={codigo}
                onChangeText={(texto) =>
                  setCodigo(texto.replace(/\D/g, ""))
                }
                editable={!carregando}
              />

              <Text style={styles.label}>
                Nova senha
              </Text>

              <View style={styles.campoSenha}>
                <TextInput
                  style={styles.inputSenha}
                  placeholder="Mínimo de 8 caracteres"
                  placeholderTextColor={cores.textoSecundario}
                  secureTextEntry={!mostrarSenha}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={novaSenha}
                  onChangeText={setNovaSenha}
                  editable={!carregando}
                />

                <TouchableOpacity
                  style={styles.olho}
                  activeOpacity={0.7}
                  onPress={() => setMostrarSenha((atual) => !atual)}
                >
                  <Ionicons
                    name={mostrarSenha ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={cores.textoSecundario}
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>
                Confirme a nova senha
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Digite a nova senha de novo"
                placeholderTextColor={cores.textoSecundario}
                secureTextEntry={!mostrarSenha}
                autoCapitalize="none"
                autoCorrect={false}
                value={confirmarSenha}
                onChangeText={setConfirmarSenha}
                editable={!carregando}
                returnKeyType="send"
                onSubmitEditing={trocarSenha}
              />
            </>
          )}

          {!!erro && (
            <Text style={styles.erro}>
              {erro}
            </Text>
          )}

          <TouchableOpacity
            style={[
              styles.botaoEnviar,
              carregando && styles.botaoDesabilitado,
            ]}
            activeOpacity={0.8}
            onPress={etapa === 1 ? pedirCodigo : trocarSenha}
            disabled={carregando}
          >
            <Text style={styles.textoBotao}>
              {carregando
                ? "Aguarde..."
                : etapa === 1
                ? "Enviar código"
                : "Alterar senha"}
            </Text>
          </TouchableOpacity>

          {etapa === 2 && (
            <TouchableOpacity
              style={styles.voltarEtapa}
              activeOpacity={0.7}
              onPress={() => {
                setEtapa(1);
                setErro("");
              }}
              disabled={carregando}
            >
              <Text style={styles.textoVoltarEtapa}>
                Usar outro e-mail
              </Text>
            </TouchableOpacity>
          )}

          <View style={styles.ajudaContainer}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={cores.textoSecundario}
            />

            <Text style={styles.ajudaTexto}>
              {etapa === 1
                ? "Utilize o mesmo e-mail informado no cadastro da sua conta."
                : "O código vale por 15 minutos. Confira também a caixa de spam."}
            </Text>
          </View>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}
