import React, { useEffect, useMemo, useState } from "react";
import { View, ActivityIndicator, BackHandler, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "./services/AuthContext";
import { TemaProvider, useTema } from "./tema/TemaContext";
import { IdiomaProvider } from "./idioma/IdiomaContext";
import { MobileNavigationProvider } from "./navigation/MobileNavigationContext";
import Login from "./login/Login";
import Cadastro from "./cadastro/Cadastro";
import RecuperarSenha from "./recuperarSenha/RecuperarSenha";
import Dashboard from "./dashboard/Dashboard";
import Atendimento from "./atendimento/Atendimento";
import Integracoes from "./integracoes/Integracoes";
import Importacao from "./importacao/Importacao";
import Analise from "./analise/Analise";
import Validacao from "./Validacao/validacao";
import Administracao from "./administracao/Administracao";
import CadastroAdmin from "./administracao/CadastroAdmin";
import Perfil from "./perfil/Perfil";
import Header from "./header/Header";
const telas = { login: Login, cadastro: Cadastro, "recuperar-senha": RecuperarSenha, Dashboard, atendimento: Atendimento, integracoes: Integracoes, Importacao, analise: Analise, validacao: Validacao, dados: Analise, administracao: Administracao, Perfil, cadastroAdmin: CadastroAdmin };
// Aceita tanto "cadastroAdmin" quanto "CadastroAdmin" (o mapa de aliases usa a forma capitalizada).
const telasMinusculas = Object.fromEntries(Object.entries(telas).map(([k, v]) => [k.toLowerCase(), v]));
function resolverTela(nome) { return telas[nome] || telasMinusculas[String(nome).toLowerCase()] || Dashboard; }
// Esconde a barra de navegação do Android (o triângulo "voltar", o círculo
// "início" e o quadrado "recentes") enquanto o app está em uso.
//
// Só existe no Android, por isso o require condicional: no iOS e na web o
// módulo não é carregado.
//
// Duas armadilhas que deixavam os botões aparecendo:
//   1. setBehaviorAsync("overlay-swipe") NÃO existe mais no
//      expo-navigation-bar 58 (a API mudou para NavigationBar.setHidden);
//      o erro estourava dentro do try e nada era escondido.
//   2. O Android volta a mostrar a barra sozinho (troca de tela, teclado,
//      "modo imersivo pegajoso"). Por isso escondemos de novo no listener
//      de visibilidade e sempre que a tela muda.
function useEsconderBarraDoCelular(rota) {
  useEffect(() => {
    if (Platform.OS !== "android") return;

    let assinatura;

    try {
      const NavigationBar = require("expo-navigation-bar");

      NavigationBar.NavigationBar.setHidden(true);

      // `setStyle("light")` = fundo ESCURO na barra (o nome é invertido:
      // "light" descreve o conteúdo dos botões). É o que evita o véu claro
      // do sistema no modo escuro.
      NavigationBar.NavigationBar.setStyle("light");

      assinatura = NavigationBar.addVisibilityListener((evento) => {
        if (evento?.visibility === "visible") {
          NavigationBar.NavigationBar.setHidden(true);
        }
      });
    } catch (erro) {
      // Pacote ausente: o app segue normal, só com a barra visível.
    }

    return () => {
      try {
        assinatura?.remove?.();
        require("expo-navigation-bar").NavigationBar.setHidden(false);
      } catch (erro) {}
    };
  }, [rota]);
}

function MobileContent() {
 const { usuario, carregando } = useAuth(); const { cores } = useTema(); const [route, setRoute] = useState("login"); const [history, setHistory] = useState(["login"]); const [params, setParams] = useState({});
 const navigate = (destino, p) => { setRoute(destino); setParams(p || {}); setHistory(h => [...h, destino]); };
 const replace = (destino, p) => { setRoute(destino); setParams(p || {}); setHistory(h => [...h.slice(0, -1), destino]); };
 const goBack = () => { setHistory(h => { if (h.length > 1) { setRoute(h[h.length - 2]); return h.slice(0, -1); } setRoute("login"); return ["login"]; }); };
 useEffect(() => { if (usuario && ["login", "cadastro", "recuperar-senha"].includes(route)) { setRoute("Dashboard"); setHistory(["Dashboard"]); } if (!usuario && !["login", "cadastro", "recuperar-senha"].includes(route)) { setRoute("login"); setHistory(["login"]); } }, [usuario]);
 useEffect(() => { if (Platform.OS !== "web") { const sub = BackHandler.addEventListener("hardwareBackPress", () => { goBack(); return true; }); return () => sub.remove(); } }, [history]);

 // Mantém a barra do sistema escondida também a cada troca de tela.
 useEsconderBarraDoCelular(route);
 const nav = useMemo(() => ({ route, params, navigate, replace, goBack }), [route, params]);
 if (carregando) return <View style={{ flex:1, justifyContent:"center", alignItems:"center", backgroundColor:cores.background }}><ActivityIndicator size="large" color={cores.primario}/></View>;
 const Screen = resolverTela(route);
 // A tela recebe "route" (padrão das telas que leem route.params) e
 // "routeParams" (padrão antigo), para que os parâmetros cheguem à Análise.
 const rotaObj = { params };
 return <MobileNavigationProvider value={nav}><View style={{ flex:1, backgroundColor:cores.background }}><Screen navigation={nav} route={rotaObj} routeParams={params}/></View></MobileNavigationProvider>;
}
export default function MobileApp() {
  return (
    <SafeAreaProvider>
      <TemaProvider>
        <IdiomaProvider>
          <AuthProvider>
            <MobileContent />
          </AuthProvider>
        </IdiomaProvider>
      </TemaProvider>
    </SafeAreaProvider>
  );
}
