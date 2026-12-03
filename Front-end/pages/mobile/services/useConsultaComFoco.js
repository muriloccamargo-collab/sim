// Hook de consulta que recarrega sempre que a tela recebe foco.
//
// Usa a mesma camada de Services/consulta.js, mas com o useFocusEffect do
// expo-router: é o comportamento que as telas mobile já tinham (o desktop
// recarrega ao montar/ao trocar filtro). A cara mobile não muda.

import { useCallback, useState } from "react";
import { useFocusEffect } from "./useFocusEffectCompat";

import { useConsulta } from "./consulta";

export function useConsultaComFoco(consulta, dependencias = []) {
  const [foco, setFoco] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFoco((valor) => valor + 1);

      return undefined;
    }, [])
  );

  const resultado = useConsulta(consulta, [
    foco,
    ...dependencias,
  ]);

  return resultado;
}

export default useConsultaComFoco;
