import React, { useMemo } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { usePreferences } from '../../context/PreferencesContext';
import { useUser } from '../../context/UserContext';
import { createStyles } from './MenuGlobalStyle';

const logoImage = require('../../assets/Logo (branca).png');

const MENU_TOP = [
  { key: 'dashboard', labelKey: 'menu.dashboard', icon: 'grid-outline' },
  { key: 'documentos', labelKey: 'menu.documentos', icon: 'document-text-outline' },
  { key: 'atendimentos', labelKey: 'menu.atendimentos', icon: 'headset-outline' },
  { key: 'integracoes', labelKey: 'menu.integracoes', icon: 'power-plug-outline' },
];

const MENU_BOTTOM = [
  {
    key: 'administracao',
    labelKey: 'menu.administracao',
    icon: 'settings-outline',
    adminOnly: true,
  },
  {
    key: 'perfil',
    labelKey: 'menu.perfil',
    icon: 'person-circle-outline',
  },
];

function MenuItem({
  item,
  activeMenu,
  onNavigate,
  styles,
  colors,
  t,
}) {
  const active = activeMenu === item.key;

  return (
    <Pressable
      onPress={() => onNavigate?.(item.key)}
      accessibilityRole="button"
      accessibilityLabel={t(item.labelKey)}
      style={({ hovered }) => [
        styles.navItem,
        active && styles.navItemActive,
        hovered && !active && styles.navItemHover,
      ]}
    >
      <View style={styles.navIcon}>
        <Ionicons
          name={item.icon}
          size={21}
          color={colors.onPrimary}
        />
      </View>

      <Text style={styles.navText}>
        {t(item.labelKey)}
      </Text>
    </Pressable>
  );
}

export default function MenuGlobal({
  activeMenu = 'dashboard',
  onNavigate,
}) {
  const { width } = useWindowDimensions();

  const { colors, t } = usePreferences();
  const { isAdmin } = useUser();

  // Abaixo de 1000px, o menu passa a mostrar somente os ícones.
  const compacto = width < 1000;

  // Em celulares estreitos, reduzimos ainda mais a largura do menu.
  const estreito = width < 600;

  const styles = useMemo(
    () => createStyles(colors, compacto, estreito),
    [colors, compacto, estreito]
  );

  const menuBottomVisivel = useMemo(
    () => MENU_BOTTOM.filter(
      (item) => !item.adminOnly || isAdmin
    ),
    [isAdmin]
  );

  return (
    <View style={styles.sidebar}>
      {!compacto && (
        <View style={styles.logoContainer}>
          <Image
            source={logoImage}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
      )}

      <View style={styles.menuTop}>
        {MENU_TOP.map((item) => (
          <MenuItem
            key={item.key}
            item={item}
            activeMenu={activeMenu}
            onNavigate={onNavigate}
            styles={styles}
            colors={colors}
            t={t}
          />
        ))}
      </View>

      <View style={styles.menuBottom}>
        {menuBottomVisivel.map((item) => (
          <MenuItem
            key={item.key}
            item={item}
            activeMenu={activeMenu}
            onNavigate={onNavigate}
            styles={styles}
            colors={colors}
            t={t}
          />
        ))}
      </View>
    </View>
  );
}