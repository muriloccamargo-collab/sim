import { Platform, StyleSheet } from 'react-native';

const web = (style) => Platform.select({
  web: style,
  default: {},
});

export const createStyles = (c, compacto = false, estreito = false) =>
  StyleSheet.create({
    sidebar: {
      width: estreito ? 62 : compacto ? 76 : 250,
      flexShrink: 0,
      backgroundColor: c.menuBg,
      paddingTop: compacto ? 14 : 20,
      paddingBottom: compacto ? 14 : 28,
      paddingHorizontal: compacto ? 6 : 22,
      justifyContent: 'space-between',
      alignItems: compacto ? 'stretch' : 'initial',
      ...web({
        minHeight: '100vh',
      }),
    },

    logoContainer: {
      alignItems: 'center',
      marginBottom: 52,
    },

    logo: {
      width: 200,
      height: 54,
    },

    menuTop: {
      flex: 1,
    },

    navItem: {
      height: compacto ? 52 : 46,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: compacto ? 'center' : 'flex-start',
      paddingHorizontal: compacto ? 0 : 8,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(255,255,255,0.25)',
      ...web({
        cursor: 'pointer',
        transition: 'background-color 0.2s ease',
      }),
    },

    navItemActive: {
      backgroundColor: c.accent,
      borderTopWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.25)',
    },

    navItemHover: {
      backgroundColor: 'rgba(255,255,255,0.06)',
    },

    navIcon: {
      width: compacto ? '100%' : 28,
      marginRight: compacto ? 0 : 8,
      alignItems: 'center',
      justifyContent: 'center',
    },

    navText: {
      display: compacto ? 'none' : 'flex',
      color: c.onPrimary,
      fontSize: 18,
      fontWeight: '400',
    },

    menuBottom: {
      marginTop: compacto ? 12 : 24,
    },
  });