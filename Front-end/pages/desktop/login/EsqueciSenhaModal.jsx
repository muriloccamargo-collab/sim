import React from 'react';
import { Modal, View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { styles } from './EsqueciSenhaModalStyle';
import { colors } from './LoginStyle';

export default function EsqueciSenhaModal({
  visible,
  email,
  loading,
  error,
  onCancel,
  onConfirm,
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="mail-outline" size={28} color={colors.primary} />
          </View>

          <Text style={styles.title}>Redefinição de senha</Text>
          <Text style={styles.message}>
            Vamos enviar um e-mail com as instruções para redefinir sua senha
            para:
          </Text>
          <Text style={styles.email}>{email}</Text>

          {!!error && <Text style={styles.error}>{error}</Text>}

          <View style={styles.buttonsRow}>
            <Pressable
              onPress={onCancel}
              disabled={loading}
              accessibilityRole="button"
              style={({ hovered }) => [
                styles.cancelButton,
                hovered && styles.cancelButtonHover,
              ]}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>

            <Pressable
              onPress={onConfirm}
              disabled={loading}
              accessibilityRole="button"
              style={({ hovered }) => [
                styles.confirmButton,
                hovered && styles.confirmButtonHover,
                loading && { opacity: 0.6 },
              ]}
            >
              <Text style={styles.confirmText}>
                {loading ? 'Enviando...' : 'Continuar'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}