import React from "react";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Pinta a faixa da barra de navegação do Android (a área de baixo, fora do
// app) com o fundo do tema. Sem isso o sistema desenha um retângulo branco
// ali no modo escuro, logo abaixo do Footer.
//
// Fica ancorada no fundo, com a altura exata do inset da barra, e o Footer
// tem de ficar ACIMA dela (ver "alturaDoFooter" no Footer.jsx). Ficar no
// mesmo lugar do Footer, só que por cima, deixava a faixa escondida e o
// branco do sistema aparecia embaixo.
export default function FaixaDaBarraDoCelular({ cor }) {
  const insets = useSafeAreaInsets();

  // Só no Android: no iOS o próprio sistema já pinta a área segura, e na
  // web não existe barra de navegação.
  if (Platform.OS !== "android") return null;

  if (!cor || !insets.bottom) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: insets.bottom,
        backgroundColor: cor,
        zIndex: 1001,
      }}
    />
  );
}
