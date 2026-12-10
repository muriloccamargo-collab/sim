# Onde configurar o envio de e-mail (recuperação de senha)

O código de recuperação de senha só chega no e-mail se o backend tiver as
credenciais do servidor de e-mail. Sem elas, o app responde
"Se o e-mail estiver cadastrado, você receberá um código" e **o e-mail nunca
chega** — o motivo aparece apenas no log da API.

Você só precisa preencher **um** destes lugares.

---

## Opção 1 — `appsettings.Development.json` (mais simples)

Arquivo: `Back-end/LabFlowAPI/LabFlowAPI/appsettings.Development.json`

As chaves já estão lá, vazias. Preencha:

```json
"Email": {
  "Host": "smtp.gmail.com",
  "Porta": 587,
  "Usuario": "seuemail@gmail.com",
  "Senha": "abcdefghijklmnop",
  "Remetente": ""
}
```

| Campo | O que é |
|---|---|
| `Host` | endereço do servidor SMTP do seu provedor |
| `Porta` | 587 (padrão, com STARTTLS) |
| `Usuario` | login do provedor (no Gmail, é o e-mail completo) |
| `Senha` | **senha de app**, não a senha da conta |
| `Remetente` | opcional — só quando o login não é um e-mail válido |

### Valores por provedor

| Provedor | Host | Porta | Usuario | Senha |
|---|---|---|---|---|
| **Gmail** | `smtp.gmail.com` | 587 | seuemail@gmail.com | senha de app (16 letras) |
| **Outlook / Hotmail** | `smtp-mail.outlook.com` | 587 | seuemail@outlook.com | senha da conta |
| **SendGrid** | `smtp.sendgrid.net` | 587 | `apikey` | a própria API key |

**Gmail — como gerar a senha de app:**
1. Ative a verificação em duas etapas na sua conta Google
2. Conta Google → Segurança → **Senhas de app**
3. Gere uma para "Outro" e copie as 16 letras (sem espaços)

---

## Opção 2 — User Secrets (não vai para o Git)

A pasta do projeto é `Back-end/LabFlowAPI/LabFlowAPI`. Rode lá:

```bash
dotnet user-secrets set "Email:Host" "smtp.gmail.com"
dotnet user-secrets set "Email:Porta" "587"
dotnet user-secrets set "Email:Usuario" "seuemail@gmail.com"
dotnet user-secrets set "Email:Senha" "abcdefghijklmnop"
```

Conferir o que está gravado:

```bash
dotnet user-secrets list
```

O projeto já tem um `UserSecretsId` no `.csproj`, então funciona direto.

---

## Opção 3 — Variáveis de ambiente

Útil em servidor ou Docker. Use **dois underscores** no lugar dos dois-pontos:

```
Email__Host=smtp.gmail.com
Email__Porta=587
Email__Usuario=seuemail@gmail.com
Email__Senha=abcdefghijklmnop
```

---

## Como testar sem abrir o app

Com a API rodando na porta 5239:

```bash
curl -X POST http://localhost:5239/api/Usuario/esqueci-senha ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"seuemail@gmail.com\"}"
```

- **Resposta esperada:** `Se o e-mail estiver cadastrado, você receberá um código.`
- Confira a caixa de entrada **e o spam** em até 1 minuto.

### Se o e-mail não chegar

Olhe o console da API. Uma destas linhas vai aparecer:

| Mensagem no log | Significado |
|---|---|
| `configuração ausente: Email:Host, Email:Usuario, Email:Senha` | as chaves não foram preenchidas |
| `nenhum usuário com o e-mail informado` | o e-mail não está cadastrado no banco |
| `usuário {id} está inativo` | a conta está desativada |
| `usa o provedor de login '{X}' (só 'Local' pode redefinir)` | a conta foi criada por login social |

O log de sucesso não mostra o código (ele é um segredo) — se o envio
aconteceu, a linha de erro não aparece.

---

## Detalhes do funcionamento

- O código tem **6 dígitos** e vale por **15 minutos**
- São no máximo **5 tentativas** por código; ao estourar, o código é apagado
- São no máximo **3 pedidos por hora** por e-mail (proteção contra abuso)
- A resposta é sempre a mesma, exista ou não o e-mail — de propósito, para não
  revelar quais contas existem
