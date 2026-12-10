
import { StyleSheet } from "react-native";

const styles = StyleSheet.create({
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 75,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingHorizontal: 10,
    zIndex: 1000,
    elevation: 10,
  },

  botao: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },

  areaIcone: {
    width: 76,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },

  icone: {
    width: 32,
    height: 32,
    resizeMode: "contain",
  },

  // Integrar um pouco maior para compensar margens internas da imagem
  iconeIntegrar: {
    width: 40,
    height: 40,
  },
});

export default styles;
