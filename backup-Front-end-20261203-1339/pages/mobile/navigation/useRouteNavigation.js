import { useMemo } from "react";
import { useMobileNavigation } from "./MobileNavigationContext";
const rotas = { Login: "login", Cadastro: "cadastro", RecuperarSenha: "recuperar-senha", Dashboard: "Dashboard", Documento: "atendimento", Integrar: "integracoes", Importacao: "Importacao", Analise: "analise", Validacao: "validacao", Dados: "dados", Administracao: "administracao", Perfil: "Perfil", ProcessamentoInteligente: "analise", CadastroAdmin: "cadastroAdmin" };
export default function useRouteNavigation() {
 const nav = useMobileNavigation();
 return useMemo(() => ({ navigate(destino, params) { nav.navigate(rotas[destino] || destino, params); }, replace(destino, params) { nav.replace(rotas[destino] || destino, params); }, goBack() { nav.goBack(); }, isActive(destino) { return nav.route.toLowerCase() === (rotas[destino] || destino).toLowerCase(); } }), [nav]);
}
