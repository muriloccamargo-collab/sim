
import React from "react";
import {
  View,
  ActivityIndicator,
} from "react-native";

import { useAuth } from "../services/AuthContext";
import { useTema } from "../tema/TemaContext";

// Protege uma tela do mobile: sem sessão, a navegação do MobileApp
// já volta para o login (ver MobileApp.jsx). Este componente só evita
// renderizar a tela enquanto a sessão ainda está sendo restaurada.
export default function ProtectedRoute({ children }) {
  const { usuario, carregando } = useAuth();
  const { cores } = useTema();

  if (carregando) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: cores.background,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color={cores.primario} />
      </View>
    );
  }

  if (!usuario) {
    return null;
  }

  return children;
}
