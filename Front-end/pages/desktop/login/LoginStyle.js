
import { Platform, StyleSheet } from 'react-native';

export const colors = {
  primary: '#1B7A72',
  primaryLight: '#3E9C94',
  text: '#2F6F6A',
  dark: '#12312E',
  button: '#4A0000',
  buttonHover: '#650808',
  white: '#FFFFFF',
  error: '#C0392B',
  divider: '#6FA8A3',
  placeholder: '#2F8A82',
};

export const fonts = {
  light: 'Poppins_300Light',
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
};

const web = (style) => Platform.select({
  web: style,
  default: {},
});

export const createStyles = (width = 1024) => {
  const mobile = width < 700;
  const narrow = width < 380;

  return StyleSheet.create({
    container: {
      flex: 1,
      flexDirection: mobile ? 'column' : 'row',
      backgroundColor: mobile ? '#003232' : colors.white,
      overflow: 'hidden',
    },

    // PAINEL DA MARCA
    leftPanel: {
      flex: mobile ? 0 : 1,
      flexBasis: mobile ? 'auto' : 0,
      height: mobile ? (narrow ? 145 : 175) : undefined,
      width: mobile ? '100%' : undefined,
      position: 'relative',
      overflow: 'hidden',
      backgroundColor: '#032B28',
      alignItems: 'center',
      justifyContent: 'center',
    },

    background: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
    },

    brand: {
      position: mobile ? 'relative' : 'absolute',
      top: mobile ? undefined : '25%',
      left: 0,
      right: 0,
      alignItems: 'center',
      paddingHorizontal: mobile ? 16 : 24,
      flexDirection: mobile ? 'row' : 'column',
      justifyContent: 'center',
      gap: mobile ? 12 : 0,
    },

    logo: {
      width: mobile ? (narrow ? 145 : 175) : 400,
      maxWidth: '100%',
      height: mobile ? 48 : 103,
    },

    tagline: {
      color: colors.white,
      fontFamily: fonts.light,
      fontSize: mobile ? (narrow ? 13 : 15) : 20,
      lineHeight: mobile ? 21 : 29,
      textAlign: 'center',
      marginTop: mobile ? 0 : 8,
      flexShrink: 1,
    },

    // PAINEL DO FORMULÁRIO
    rightPanel: {
      flex: 1,
      flexBasis: 0,
      width: mobile ? '100%' : undefined,
      backgroundColor: colors.white,

      ...(mobile && {
        marginTop: -18,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        overflow: 'hidden',
      }),
    },

    rightContent: {
      flexGrow: 1,
      justifyContent: mobile ? 'flex-start' : 'center',
      alignItems: 'center',
      paddingHorizontal: mobile ? 25 : 30,
      paddingTop: mobile ? 30 : 32,
      paddingBottom: mobile ? 35 : 32,
    },

    form: {
      width: '100%',
      maxWidth: 374,
    },

    title: {
      color: colors.primary,
      fontFamily: fonts.regular,
      fontSize: mobile ? 24 : 23,
      lineHeight: mobile ? 32 : 32,
    },

    subtitle: {
      color: colors.dark,
      fontFamily: fonts.semiBold,
      fontSize: 11,
      lineHeight: 18,
      marginTop: 2,
      marginBottom: mobile ? 24 : 39,
    },

    inputWrapper: {
      justifyContent: 'center',
      width: '100%',
    },

    input: {
      width: '100%',
      height: 44,
      borderWidth: 1,
      borderColor: colors.primaryLight,
      paddingHorizontal: 12,
      fontFamily: fonts.light,
      fontSize: 15,
      color: colors.primary,
      backgroundColor: colors.white,
      ...web({ outlineStyle: 'none' }),
      borderRadius: 5,
    },

    inputWithIcon: {
      paddingRight: 44,
    },

    inputFocused: {
      borderColor: colors.primary,
      borderWidth: 2,
      paddingHorizontal: 11,
    },

    inputFocusedWithIcon: {
      paddingRight: 43,
    },

    inputError: {
      borderColor: colors.error,
    },

    eyeButton: {
      position: 'absolute',
      right: 0,
      top: 0,
      bottom: 0,
      width: 44,
      alignItems: 'center',
      justifyContent: 'center',
      ...web({ cursor: 'pointer' }),
    },

    errorText: {
      color: colors.error,
      fontFamily: fonts.regular,
      fontSize: 12,
      lineHeight: 14,
      marginTop: 2,
      minHeight: 14,
    },

    errorTextEmail: {
      marginBottom: 17,
    },

    errorTextPassword: {
      marginTop: 0,
      marginBottom: 0,
    },

    // OPÇÕES DO FORMULÁRIO
    optionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      rowGap: 8,
      columnGap: 10,
      marginTop: 2,
    },

    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      ...web({ cursor: 'pointer' }),
    },

    checkbox: {
      width: 18,
      height: 18,
      borderWidth: 1,
      borderColor: colors.primaryLight,
      borderRadius: 3,
      marginRight: 5,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.white,
      flexShrink: 0,
    },

    checkboxChecked: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },

    optionText: {
      color: colors.primary,
      fontFamily: fonts.light,
      fontSize: mobile ? 13 : 15,
    },

    forgotText: {
      paddingBottom: 20,
      color: colors.primary,
      fontFamily: fonts.semiBold,
      fontSize: 12,
      ...web({ cursor: 'pointer' }),
    },

    // BOTÕES
    actions: {
      marginHorizontal: mobile ? 0 : 18,
    },

    primaryButton: {
      height: 44,
      backgroundColor: colors.button,
      borderRadius: 3,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: mobile ? 28 : 50,
      ...web({ cursor: 'pointer' }),
    },

    primaryButtonHover: {
      backgroundColor: colors.buttonHover,
    },

    primaryButtonText: {
      color: colors.white,
      fontFamily: fonts.light,
      fontSize: 20,
    },

    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 20,
      marginTop: 12,
      marginBottom: 8,
    },

    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.divider,
    },

    dividerText: {
      marginHorizontal: 8,
      color: colors.primary,
      fontFamily: fonts.light,
      fontSize: 14,
    },

    googleButton: {
      height: 44,
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.primaryLight,
      borderRadius: 3,
      backgroundColor: colors.white,
      ...web({ cursor: 'pointer' }),
    },

    googleButtonHover: {
      backgroundColor: '#F1FAF9',
    },

    googleIcon: {
      width: 22,
      height: 22,
      marginRight: 6,
    },

    googleText: {
      color: colors.primary,
      fontFamily: fonts.light,
      fontSize: 15,
    },
  });
};

// Mantém compatibilidade caso outro arquivo importe styles.
export const styles = createStyles(1024);
