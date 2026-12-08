using LabFlowAPI.Data;
using LabFlowAPI.DTO;
using LabFlowAPI.Interface;
using LabFlowAPI.Models;

namespace LabFlowAPI.Repositories;

public class ValidacaoRepository : IValidacaoRepository
{
    private readonly LabFlowContext _context;

    public ValidacaoRepository(LabFlowContext context)
    {
        _context = context;
    }

    public List<ValidacaoPendenteDTO> ListarPendentes()
    {
        // Última decisão registrada para cada documento (a validação mais
        // recente que já saiu de "Pendente"). A fila só devolve as
        // "Pendente", então sem isso o app não teria como saber que o
        // revisor já pediu correção.
        var decisoes = (
            from v in _context.Validacaos
            join e in _context.Extracaos on v.IdExtracao equals e.IdExtracao
            where v.Resultado != "Pendente"
            select new
            {
                e.IdDocumento,
                v.IdValidacao,
                v.Resultado,
                v.Observacoes,
                v.DataValidacao
            })
            .ToList()
            .GroupBy(x => x.IdDocumento)
            .ToDictionary(
                g => g.Key,
                g => g.OrderByDescending(x => x.IdValidacao).First());

        var pendentes = (
            from v in _context.Validacaos
            join e in _context.Extracaos on v.IdExtracao equals e.IdExtracao
            join d in _context.Documentos on e.IdDocumento equals d.IdDocumento
            where v.Resultado == "Pendente"
            orderby e.DataExtracao
            select new ValidacaoPendenteDTO
            {
                IdValidacao = v.IdValidacao,
                IdExtracao = e.IdExtracao,
                IdDocumento = d.IdDocumento,
                NomeArquivo = d.NomeArquivo,
                TipoDocumento = d.TipoDocumento,
                NivelConfianca = e.NivelConfianca,
                DataExtracao = e.DataExtracao
            }).ToList();

        foreach (var pendente in pendentes)
        {
            if (decisoes.TryGetValue(pendente.IdDocumento, out var decisao))
            {
                pendente.UltimoResultado = decisao.Resultado;
                pendente.UltimasObservacoes = decisao.Observacoes;
                pendente.DataUltimaDecisao = decisao.DataValidacao;
            }
        }

        return pendentes;
    }

    public Validacao? BuscarPorId(int id)
    {
        return _context.Validacaos.Find(id);
    }

    public Validacao Decidir(
        int idValidacao,
        int idRevisor,
        string resultado,
        string? observacoes,
        string? dadosCorrigidos)
    {
        var validacao = _context.Validacaos.Find(idValidacao)
            ?? throw new InvalidOperationException("Validação não encontrada.");

        var extracao = _context.Extracaos.Find(validacao.IdExtracao)!;
        var documento = _context.Documentos.Find(extracao.IdDocumento)!;

        validacao.IdRevisor = idRevisor;
        validacao.Resultado = resultado;
        validacao.Observacoes = observacoes;
        validacao.DadosCorrigidos = dadosCorrigidos;
        validacao.DataValidacao = DateTime.Now;

        // Status do documento conforme a decisão (limitado aos valores do CHECK):
        //   Aprovado            -> Aprovado
        //   Correcao necessaria -> Revisao
        //   Reprovado           -> Erro
        documento.StatusDocumento = resultado switch
        {
            "Aprovado" => "Aprovado",
            "Correcao necessaria" => "Revisao",
            _ => "Erro"
        };

        _context.HistoricoAtividades.Add(new Historico
        {
            IdDocumento = documento.IdDocumento,
            IdUsuario = idRevisor,
            Acao = $"Validação: {resultado}",
            Detalhes = observacoes,
            DataHora = DateTime.Now
        });

        // Um único SaveChanges já é uma transação: validação, documento e histórico
        // são gravados juntos ou nenhum é.
        _context.SaveChanges();

        return validacao;
    }
}
