
using System.Globalization;
using System.Text;
using System.Text.Json;
using LabFlowAPI.Data;
using LabFlowAPI.Models;
using LabFlowAPI.Services.IA;
using Microsoft.EntityFrameworkCore;

namespace LabFlowAPI.Services.Integracoes;

public sealed class IntegracaoService:IIntegracaoService
{
    private readonly LabFlowContext _context;

    public IntegracaoService(LabFlowContext context)
    {
        _context=context;
    }

    public async Task RegistrarAsync(int idExtracao,string? dadosEstruturados,CancellationToken cancellationToken=default)
    {
        if(string.IsNullOrWhiteSpace(dadosEstruturados))
            return;

        ExtracaoIa? dados;

        try
        {
            dados=JsonSerializer.Deserialize<ExtracaoIa>(dadosEstruturados,new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive=true
            });
        }
        catch(JsonException)
        {
            return;
        }

        if(dados is null)
            return;

        var partes=new[]
        {
            dados.Emitente,
            dados.Contratante,
            dados.Destinatario,
            dados.Transportadora
        };

        var parte=partes.FirstOrDefault(x=>!string.IsNullOrWhiteSpace(x?.Nome?.Valor));
        var nome=parte?.Nome?.Valor??dados.Nome?.Valor;
        var cnpj=parte?.Cnpj?.Valor??dados.Cnpj?.Valor;

        nome=nome?.Trim();
        cnpj=NormalizarCnpj(cnpj);

        if(string.IsNullOrWhiteSpace(nome))
            return;

        var nomeNormalizado=NormalizarNome(nome);

        if(string.IsNullOrWhiteSpace(nomeNormalizado))
            return;

        var chaveNome=$"NOME:{nomeNormalizado}";
        var chave=!string.IsNullOrWhiteSpace(cnpj)?$"CNPJ:{cnpj}":chaveNome;

        var integracao=await _context.Integracaos.FirstOrDefaultAsync(x=>
            x.ChaveEmpresa==chave||
            x.ChaveEmpresa==chaveNome||
            (!string.IsNullOrWhiteSpace(cnpj)&&x.Cnpj==cnpj),
            cancellationToken);

        if(integracao is null)
        {
            integracao=new Integracao
            {
                NomeEmpresa=nome,
                Cnpj=cnpj,
                ChaveEmpresa=chave,
                IdExtracao=idExtracao,
                SistemaDestino="LabFlow",
                StatusDocumento="Enviado",
                DataEnvio=DateTime.Now
            };

            _context.Integracaos.Add(integracao);
        }
        else
        {
            integracao.NomeEmpresa=nome;
            integracao.Cnpj=cnpj??integracao.Cnpj;
            integracao.ChaveEmpresa=chave;
            integracao.IdExtracao=idExtracao;
            integracao.DataEnvio=DateTime.Now;
            integracao.StatusDocumento="Enviado";
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    private static string? NormalizarCnpj(string? cnpj)
    {
        if(string.IsNullOrWhiteSpace(cnpj))
            return null;

        var numeros=new string(cnpj.Where(char.IsDigit).ToArray());

        return numeros.Length==14?numeros:null;
    }

    private static string NormalizarNome(string nome)
    {
        var normalizado=nome.Normalize(NormalizationForm.FormD);
        var resultado=new StringBuilder();

        foreach(var caractere in normalizado)
        {
            if(CharUnicodeInfo.GetUnicodeCategory(caractere)!=UnicodeCategory.NonSpacingMark&&char.IsLetterOrDigit(caractere))
                resultado.Append(char.ToUpperInvariant(caractere));
        }

        return resultado.ToString();
    }
}
