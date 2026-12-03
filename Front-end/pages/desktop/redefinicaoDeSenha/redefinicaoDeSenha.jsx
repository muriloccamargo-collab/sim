import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { styles } from './redefinicaoDeSenhaStyle';
import { colors } from '../login/LoginStyle';
import { redefinirSenha } from '../../../services/redefinicaoService';
import { mensagemErro } from '../../../services/api';

const fundoImage = require('../../../assets/Login (icones).png');
const logoImage = require('../../../assets/Logo (branca).png');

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

export default function RedefinicaoDeSenha({ email, onVoltar, onConcluido }) {
  const senhaRef = useRef(null);
  const confirmarRef = useRef(null);

  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
  const [focused, setFocused] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  function validate() {
    const newErrors = {};

    if (!codigo.trim()) {
      newErrors.codigo = 'Informe o código recebido por e-mail.';
    }

    if (!senha) {
      newErrors.senha = 'Informe a nova senha.';
    } else if (senha.length < 8) {
      newErrors.senha = 'A senha deve ter pelo menos 8 caracteres.';
    }

    if (!confirmar) {
      newErrors.confirmar = 'Confirme a nova senha.';
    } else if (confirmar !== senha) {
      newErrors.confirmar = 'As senhas não coincidem.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSalvar() {
    if (loading) return;
    if (!validate()) return;

    setLoading(true);
    setErrors({});

    try {
      await redefinirSenha(email, codigo.trim(), senha);
      setSucesso(true);
    } catch (erro) {
      setErrors({
        geral: mensagemErro(erro, 'Código inválido ou expirado.'),
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.leftPanel}>
        <Image
          source={fundoImage}
          resizeMode="cover"
          style={styles.background}
          pointerEvents="none"
        />

        <View style={styles.brand} pointerEvents="none">
          <Image source={logoImage} resizeMode="contain" style={styles.logo} />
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
          {sucesso ? (
            <View>
              <View style={styles.successIcon}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={56}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.title}>Senha redefinida!</Text>
              <Text style={[styles.subtitle, styles.subtitleSuccess]}>
                Sua senha foi alterada com sucesso. Faça login com a nova senha.
              </Text>
              <Pressable
                onPress={onConcluido}
                accessibilityRole="button"
                style={({ hovered }) => [
                  styles.primaryButton,
                  styles.submitButton,
                  hovered && styles.primaryButtonHover,
                ]}
              >
                <Text style={styles.primaryButtonText}>Ir para o login</Text>
              </Pressable>
            </View>
          ) : (
            <View>
              <Text style={styles.title}>Redefinir senha</Text>
              <Text style={styles.subtitle}>
                {`Enviamos um código para ${email}. Digite-o abaixo e escolha sua nova senha.`}
              </Text>

              <TextInput
                style={[
                  styles.input,
                  focused === 'codigo' && styles.inputFocused,
                  errors.codigo && styles.inputError,
                ]}
                placeholder="Código recebido por e-mail"
                placeholderTextColor={colors.placeholder}
                value={codigo}
                onChangeText={setCodigo}
                onFocus={() => setFocused('codigo')}
                onBlur={() => setFocused(null)}
                onSubmitEditing={() => senhaRef.current?.focus()}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                editable={!loading}
              />
              <Text style={[styles.errorText, styles.fieldGap]}>
                {errors.codigo || ' '}
              </Text>

              <View style={styles.inputWrapper}>
                <TextInput
                  ref={senhaRef}
                  style={[
                    styles.input,
                    styles.inputWithIcon,
                    focused === 'senha' && styles.inputFocused,
                    focused === 'senha' && styles.inputFocusedWithIcon,
                    errors.senha && styles.inputError,
                  ]}
                  placeholder="Nova senha"
                  placeholderTextColor={colors.placeholder}
                  value={senha}
                  onChangeText={setSenha}
                  onFocus={() => setFocused('senha')}
                  onBlur={() => setFocused(null)}
                  onSubmitEditing={() => confirmarRef.current?.focus()}
                  secureTextEntry={!mostrarSenha}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  returnKeyType="next"
                  editable={!loading}
                />
                <Pressable
                  style={styles.eyeButton}
                  onPress={() => setMostrarSenha((valor) => !valor)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'
                  }
                >
                  <Ionicons
                    name={mostrarSenha ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color={colors.primaryLight}
                  />
                </Pressable>
              </View>
              <Text style={[styles.errorText, styles.fieldGap]}>
                {errors.senha || ' '}
              </Text>

              <View style={styles.inputWrapper}>
                <TextInput
                  ref={confirmarRef}
                  style={[
                    styles.input,
                    styles.inputWithIcon,
                    focused === 'confirmar' && styles.inputFocused,
                    focused === 'confirmar' && styles.inputFocusedWithIcon,
                    errors.confirmar && styles.inputError,
                  ]}
                  placeholder="Confirmar nova senha"
                  placeholderTextColor={colors.placeholder}
                  value={confirmar}
                  onChangeText={setConfirmar}
                  onFocus={() => setFocused('confirmar')}
                  onBlur={() => setFocused(null)}
                  onSubmitEditing={handleSalvar}
                  secureTextEntry={!mostrarConfirmar}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  returnKeyType="done"
                  editable={!loading}
                />
                <Pressable
                  style={styles.eyeButton}
                  onPress={() => setMostrarConfirmar((valor) => !valor)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    mostrarConfirmar ? 'Ocultar senha' : 'Mostrar senha'
                  }
                >
                  <Ionicons
                    name={mostrarConfirmar ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color={colors.primaryLight}
                  />
                </Pressable>
              </View>
              <Text style={styles.errorText}>
                {errors.confirmar || errors.geral || ' '}
              </Text>

              <Pressable
                onPress={handleSalvar}
                disabled={loading}
                accessibilityRole="button"
                style={({ hovered }) => [
                  styles.primaryButton,
                  styles.submitButton,
                  hovered && styles.primaryButtonHover,
                  loading && { opacity: 0.6 },
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {loading ? 'Salvando...' : 'Redefinir senha'}
                </Text>
              </Pressable>

              <Pressable
                onPress={onVoltar}
                disabled={loading}
                accessibilityRole="link"
                style={styles.backButton}
              >
                <Ionicons
                  name="arrow-back-outline"
                  size={16}
                  color={colors.primary}
                />
                <Text style={styles.backText}>Voltar ao login</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}