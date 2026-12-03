import { Platform, StyleSheet } from 'react-native';
import { colors, fonts } from './LoginStyle';

const web = (style) => Platform.select({ web: style, default: {} });

export const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 49, 46, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingHorizontal: 28,
    paddingVertical: 28,
    alignItems: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E6F4F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: colors.primary,
    fontFamily: fonts.regular,
    fontSize: 20,
    lineHeight: 28,
    marginBottom: 8,
  },
  message: {
    color: colors.dark,
    fontFamily: fonts.light,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  email: {
    color: colors.primary,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 4,
  },
  error: {
    color: colors.error,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 12,
  },
  buttonsRow: {
    flexDirection: 'row',
    width: '100%',
    marginTop: 24,
  },
  cancelButton: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    backgroundColor: colors.white,
    ...web({ cursor: 'pointer' }),
  },
  cancelButtonHover: {
    backgroundColor: '#F1FAF9',
  },
  cancelText: {
    color: colors.primary,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  confirmButton: {
    flex: 1,
    height: 42,
    backgroundColor: colors.button,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    ...web({ cursor: 'pointer' }),
  },
  confirmButtonHover: {
    backgroundColor: colors.buttonHover,
  },
  confirmText: {
    color: colors.white,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
});