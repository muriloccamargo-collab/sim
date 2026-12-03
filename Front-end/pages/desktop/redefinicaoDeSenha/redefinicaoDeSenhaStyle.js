import { Platform, StyleSheet } from 'react-native';
import { styles as loginStyles, colors, fonts } from '../login/LoginStyle';

const web = (style) => Platform.select({ web: style, default: {} });

const extras = StyleSheet.create({
  subtitle: {
    color: colors.dark,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 2,
    marginBottom: 28,
  },
  subtitleSuccess: {
    marginBottom: 8,
  },
  fieldGap: {
    marginBottom: 12,
  },
  submitButton: {
    marginTop: 24,
    marginHorizontal: 18,
  },
  successIcon: {
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    ...web({ cursor: 'pointer' }),
  },
  backText: {
    color: colors.primary,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    marginLeft: 6,
  },
});

export const styles = {
  ...loginStyles,
  ...extras,
};