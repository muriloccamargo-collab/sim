import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createStyles, colors } from './LoginStyle';
import EsqueciSenhaModal from './EsqueciSenhaModal';
import { login } from '../../../services/usuarioService';
import { solicitarRedefinicao } from '../../../services/redefinicaoService';
import { mensagemErro } from '../../../services/api';

const fundoImage = require('../../../assets/Login (icones).png');
const logoImage = require('../../../assets/Logo (branca).png');
const googleLogo = require('../../../assets/Logo (google).webp');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CHAVE_EMAIL = 'labflow_email_lembrado';

function lerEmailSalvo() {
  if (Platform.OS !== 'web') return '';
  try {
    return window.localStorage.getItem(CHAVE_EMAIL) || '';
  } catch (erro) {
    return '';
  }
}

function salvarEmail(valor) {
  if (Platform.OS !== 'web') return;
  try {
    window.localStorage.setItem(CHAVE_EMAIL, valor);
  } catch (erro) { }
}

function limparEmailSalvo() {
  if (Platform.OS !== 'web') return;
  try {
    window.localStorage.removeItem(CHAVE_EMAIL);
  } catch (erro) { }
}

if (
  Platform.OS === 'web' &&
  typeof document !== 'undefined' &&
  !document.getElementById('ocultar-olho-nativo')
) {
  const estilo = document.createElement('style');
  estilo.id = 'ocultar-olho-nativo';
  estilo.textContent =
    'input::-ms-reveal, input::-ms-clear { display: none !important; }';
  document.head.appendChild(estilo);
}

export default function Login({ onLogin, onForgotPassword, onGoogleLogin }) {
  const passwordRef = useRef(null);

  const { width } = useWindowDimensions();
  const mobile = width < 700;

  const styles = useMemo(
    () => createStyles(width),
    [width]
  );
  const fundoMobileImage = require('../../../assets/fundo.png');
  const logoMobileImage = require('../../../assets/Logo-branco.png');
  const [email, setEmail] = useState(() => lerEmailSalvo());
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(() => lerEmailSalvo() !== '');
  const [focused, setFocused] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [modalVisivel, setModalVisivel] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroModal, setErroModal] = useState('');

  function validate() {
    const newErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      newErrors.email = 'Informe seu e-mail.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      newErrors.email = 'E-mail inválido.';
    }

    if (!password) {
      newErrors.password = 'Informe sua senha.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleLogin() {
    if (loading) return;
    if (!validate()) return;

    setLoading(true);
    setErrors({});

    try {
      const usuario = await login(email.trim(), password);
      if (remember) {
        salvarEmail(email.trim());
      } else {
        limparEmailSalvo();
      }
      if (onLogin) onLogin(usuario, remember);
    } catch (erro) {
      setErrors({
        password: mensagemErro(erro, 'Email ou senha inválidos.'),
      });
    } finally {
      setLoading(false);
    }
  }

  function handleEsqueciSenha() {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setErrors({ email: 'Informe seu e-mail para redefinir a senha.' });
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrors({ email: 'E-mail inválido.' });
      return;
    }

    setErrors({});
    setErroModal('');
    setModalVisivel(true);
  }

  async function confirmarEnvio() {
    if (enviando) return;

    setEnviando(true);
    setErroModal('');

    try {
      await solicitarRedefinicao(email.trim());
      setModalVisivel(false);
      if (onForgotPassword) onForgotPassword(email.trim());
    } catch (erro) {
      setErroModal(
        mensagemErro(erro, 'Não foi possível enviar o e-mail. Tente novamente.')
      );
    } finally {
      setEnviando(false);
    }
  }

  function cancelarEnvio() {
    if (enviando) return;
    setModalVisivel(false);
    setErroModal('');
  }

  return (
    <View style={styles.container}>
      <View style={styles.leftPanel}>
        <Image
          source={mobile ? fundoMobileImage : fundoImage}
          resizeMode="cover"
          style={styles.background}
          pointerEvents="none"
        />

        <View style={styles.brand} pointerEvents="none">
          <Image
            source={mobile ? logoMobileImage : logoImage}
            resizeMode="contain"
            style={styles.logo}
          />
          <Text style={styles.tagline}>
            {'Automação inteligente\nde documentos.'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.rightPanel}
        contentContainerStyle={styles.rightContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.form}>
          <Text style={styles.title}>Bem vindo(a) de volta!</Text>
          <Text style={styles.subtitle}>Acesse sua conta para continuar.</Text>

          <TextInput
            style={[
              styles.input,
              focused === 'email' && styles.inputFocused,
              errors.email && styles.inputError,
            ]}
            placeholder="Email"
            placeholderTextColor={colors.placeholder}
            value={email}
            onChangeText={setEmail}
            onFocus={() => setFocused('email')}
            onBlur={() => setFocused(null)}
            onSubmitEditing={() => passwordRef.current?.focus()}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            returnKeyType="next"
            editable={!loading}
          />
          <Text style={[styles.errorText, styles.errorTextEmail]}>
            {errors.email || ' '}
          </Text>

          <View style={styles.inputWrapper}>
            <TextInput
              ref={passwordRef}
              style={[
                styles.input,
                styles.inputWithIcon,
                focused === 'password' && styles.inputFocused,
                focused === 'password' && styles.inputFocusedWithIcon,
                errors.password && styles.inputError,
              ]}
              placeholder="Senha"
              placeholderTextColor={colors.placeholder}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
              onSubmitEditing={handleLogin}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              returnKeyType="done"
              editable={!loading}
            />
            <Pressable
              style={styles.eyeButton}
              onPress={() => setShowPassword((value) => !value)}
              accessibilityRole="button"
              accessibilityLabel={
                showPassword ? 'Ocultar senha' : 'Mostrar senha'
              }
            >
              <Ionicons
                name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color={colors.primaryLight}
              />
            </Pressable>
          </View>
          <Text style={[styles.errorText, styles.errorTextPassword]}>
            {errors.password || ' '}
          </Text>

          <View style={styles.optionsRow}>
            <Pressable
              style={styles.checkboxRow}
              onPress={() => setRemember((value) => !value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: remember }}
            >
              <View
                style={[styles.checkbox, remember && styles.checkboxChecked]}
              >
                {remember && (
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                )}
              </View>
              <Text style={styles.optionText}>Lembrar de mim?</Text>
            </Pressable>

            <Pressable onPress={handleEsqueciSenha} accessibilityRole="link">
              <Text style={styles.forgotText}>Esqueceu a senha?</Text>
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={handleLogin}
              disabled={loading}
              accessibilityRole="button"
              style={({ hovered }) => [
                styles.primaryButton,
                hovered && styles.primaryButtonHover,
                loading && { opacity: 0.6 },
              ]}
            >
              <Text style={styles.primaryButtonText}>
                {loading ? 'Entrando...' : 'Entrar'}
              </Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>ou</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              onPress={onGoogleLogin}
              accessibilityRole="button"
              style={({ hovered }) => [
                styles.googleButton,
                hovered && styles.googleButtonHover,
              ]}
            >
              <Image
                source={googleLogo}
                resizeMode="contain"
                style={styles.googleIcon}
              />
              <Text style={styles.googleText}>Entrar com google</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <EsqueciSenhaModal
        visible={modalVisivel}
        email={email.trim()}
        loading={enviando}
        error={erroModal}
        onCancel={cancelarEnvio}
        onConfirm={confirmarEnvio}
      />
    </View>
  );
}