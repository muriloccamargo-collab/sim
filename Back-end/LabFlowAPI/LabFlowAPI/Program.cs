
using System.Text;
using ImageMagick;
using LabFlowAPI.Data;
using LabFlowAPI.Interface;
using LabFlowAPI.Repositories;
using LabFlowAPI.Services.Documentos;
using LabFlowAPI.Services.Integracoes;
using LabFlowAPI.Services.IA;
using LabFlowAPI.Services.Processamento;
using LabFlowAPI.Utils;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

// ---------------------------------------------------------------------
// Configuração local de cada máquina, sem alterar código.
//
// O appsettings.json fica no git e é igual para todos. O que é de cada
// pessoa (chave da IA, senha do banco) vai num arquivo .env ao lado
// deste projeto, que NÃO vai para o git.
//
// Formato do .env (uma variável por linha, sem export, sem aspas):
//
//     IA__Groq__ApiKey=gsk_...
//     ConnectionStrings__LabFlow=Server=.\SQLEXPRESS;...
//     Jwt__Key=uma-chave-sua-bem-longa
//
// O nome da chave é o caminho do appsettings.json com "__" no lugar dos
// ":" — assim IA:Groq:ApiKey vira IA__Groq__ApiKey.
//
// Variáveis de ambiente têm prioridade sobre o appsettings.json, então
// quem não criar o .env continua usando o que está no arquivo — nada
// quebra para quem já tem tudo funcionando.
// ---------------------------------------------------------------------
var arquivoEnv = Path.Combine(builder.Environment.ContentRootPath, ".env");

if (File.Exists(arquivoEnv))
{
    builder.Configuration.AddInMemoryCollection(LerArquivoEnv(arquivoEnv));
}

builder.Services.AddHttpClient<GroqService>(client =>
{
    var groqUrl = builder.Configuration["IA:Groq:BaseUrl"] ?? "https://api.groq.com/openai/v1";
    client.BaseAddress = new Uri(groqUrl);
    client.Timeout = TimeSpan.FromMinutes(3);
});

builder.Services.AddScoped<ILanguageModelService, LhamaIAChatService>();

builder.Services.AddHttpClient<ILhamaIa, LhamaIaService>(client =>
{
    client.Timeout = TimeSpan.FromMinutes(3);
});

builder.Services.AddScoped<ILeitorDocumento, LeitorDocumento>();
builder.Services.AddScoped<ServicoOcr>();
builder.Services.AddScoped<IConferenciaExtracao, ConferenciaExtracaoService>();
builder.Services.AddScoped<IProcessadorDocumento, ProcessadorDocumento>();
builder.Services.AddScoped<IIntegracaoService,IntegracaoService>();

var syncfusionKey = builder.Configuration["Syncfusion:LicenseKey"];

if (!string.IsNullOrWhiteSpace(syncfusionKey))
{
    Syncfusion.Licensing.SyncfusionLicenseProvider.RegisterLicense(syncfusionKey);
}
else
{
    Console.WriteLine("AVISO: Syncfusion:LicenseKey não configurada. PDFs convertidos terão marca de avaliação.");
}

ResourceLimits.Memory = 512UL * 1024 * 1024;
ResourceLimits.Width = 20000;
ResourceLimits.Height = 20000;
ResourceLimits.Time = 60;

// Ghostscript é o que o ImageMagick usa para rasterizar PDFs (OCR de
// documento escaneado). Ele é procurado pelo nome "gswin64c", então a
// pasta bin da cópia local em tools/gs precisa estar no PATH do processo.
// Isso evita depender de uma instalação na máquina de quem clona o projeto.
var pastaGhostscript = Path.Combine(
    builder.Environment.ContentRootPath,
    "tools", "gs", "bin");

if (Directory.Exists(pastaGhostscript))
{
    var pathAtual = Environment.GetEnvironmentVariable("PATH") ?? string.Empty;

    if (!pathAtual.Contains(pastaGhostscript, StringComparison.OrdinalIgnoreCase))
    {
        Environment.SetEnvironmentVariable(
            "PATH",
            pastaGhostscript + Path.PathSeparator + pathAtual);
    }
}
else
{
    Console.WriteLine(
        "AVISO: tools/gs/bin não encontrada. OCR de PDF escaneado vai falhar " +
        "(instale o Ghostscript ou restaure a pasta tools/gs).");
}

builder.Services.AddScoped<IConversorDocumentos, ConversorDocumentos>();

var connectionString = builder.Configuration.GetConnectionString("LabFlow")
    ?? throw new InvalidOperationException("Connection string 'LabFlow' não configurada em appsettings.json.");

builder.Services.AddDbContext<LabFlowContext>(options =>
    options.UseSqlServer(connectionString));

builder.Services.AddScoped<IUsuarioRepository, UsuarioRepository>();
builder.Services.AddScoped<IDocumentoRepository, DocumentoRepository>();
builder.Services.AddScoped<IExtracaoRepository, ExtracaoRepository>();
builder.Services.AddScoped<IValidacaoRepository, ValidacaoRepository>();
builder.Services.AddScoped<IHistoricoRepository, HistoricoRepository>();

builder.Services.AddMemoryCache();
builder.Services.AddSingleton<CodigoEmailService>();

var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Jwt:Key não configurada em appsettings.json.");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = GeradorToken.Emissor,
            ValidateAudience = true,
            ValidAudience = GeradorToken.Destinatario,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(2),
            NameClaimType = "name",
            RoleClaimType = "role"
        };

        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = contexto =>
            {
                var idUsuario = contexto.Principal?.GetIdUsuario();
                var repositorio = contexto.HttpContext.RequestServices.GetRequiredService<IUsuarioRepository>();
                var usuario = idUsuario == null ? null : repositorio.BuscarPorId(idUsuario.Value);

                if (usuario == null || usuario.Ativo != true)
                {
                    contexto.Fail("Usuário inativo ou inexistente.");
                }

                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "LabFlow API",
        Version = "v1"
    });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Name = "Authorization",
        Description = "Cole apenas o token retornado por api/Usuario/login."
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = []
    });
});

const string PoliticaCors = "LabFlowCors";

builder.Services.AddCors(options =>
{
    options.AddPolicy(PoliticaCors, policy =>
        policy.AllowAnyOrigin()
            .AllowAnyHeader()
            .AllowAnyMethod());
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHsts();
}

app.UseCors(PoliticaCors);
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();

// ---------------------------------------------------------------------
// Leitor do arquivo .env (formato chave=valor).
//
// Aceita linhas em branco, comentários com # e valores entre aspas.
// O nome da chave usa o mesmo formato do appsettings.json, com dois
// underscores no lugar dos dois-pontos:
//
//     IA:Groq:ApiKey   ->   IA__Groq__ApiKey
//
// ---------------------------------------------------------------------
static Dictionary<string, string?> LerArquivoEnv(string caminho)
{
    var valores = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);

    foreach (var linhaCrua in File.ReadAllLines(caminho))
    {
        var linha = linhaCrua.Trim();

        if (linha.Length == 0 || linha.StartsWith('#'))
            continue;

        var separador = linha.IndexOf('=');

        if (separador <= 0)
            continue;

        var chave = linha[..separador].Trim();
        var valor = linha[(separador + 1)..].Trim();

        // Remove aspas em volta do valor, se houver.
        if (valor.Length >= 2 &&
            ((valor[0] == '"' && valor[^1] == '"') ||
             (valor[0] == '\'' && valor[^1] == '\'')))
        {
            valor = valor[1..^1];
        }

        if (chave.Length > 0)
            valores[chave] = valor;
    }

    return valores;
}
