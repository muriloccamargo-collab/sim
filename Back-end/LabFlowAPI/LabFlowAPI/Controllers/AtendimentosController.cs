using LabFlowAPI.Data;
using LabFlowAPI.DTO;
using LabFlowAPI.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LabFlowAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AtendimentosController : ControllerBase
{
    private static readonly string[] Categorias = { "plataforma", "documento" };
    private static readonly string[] Prioridades = { "baixa", "media", "alta" };
    private static readonly string[] Statuses = { "aberto", "andamento", "concluido", "cancelado" };

    private readonly LabFlowContext _db;

    public AtendimentosController(LabFlowContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<AtendimentoResponseDTO>>> Listar()
    {
        var itens = await _db.Atendimentos
            .AsNoTracking()
            .OrderByDescending(a => a.CriadoEm)
            .ToListAsync();

        return itens.Select(AtendimentoResponseDTO.De).ToList();
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<AtendimentoResponseDTO>> Obter(int id)
    {
        var item = await _db.Atendimentos
            .AsNoTracking()
            .Include(a => a.AtendimentoHistoricos)
            .FirstOrDefaultAsync(a => a.IdAtendimento == id);

        if (item == null) return NotFound(new { erro = "Atendimento não encontrado." });

        return AtendimentoResponseDTO.De(item);
    }

    [HttpPost]
    public async Task<ActionResult<AtendimentoResponseDTO>> Criar([FromBody] CriarAtendimentoDTO dto)
    {
        var assunto = dto.Assunto?.Trim() ?? string.Empty;
        var descricao = dto.Descricao?.Trim() ?? string.Empty;
        var categoria = (dto.Categoria ?? string.Empty).Trim().ToLowerInvariant();
        var prioridade = (dto.Prioridade ?? string.Empty).Trim().ToLowerInvariant();
        var documento = dto.Documento?.Trim();

        if (assunto.Length == 0 || assunto.Length > 200)
            return BadRequest(new { erro = "Informe um assunto de até 200 caracteres." });

        if (descricao.Length < 10)
            return BadRequest(new { erro = "A descrição precisa ter ao menos 10 caracteres." });

        if (!Categorias.Contains(categoria))
            return BadRequest(new { erro = "Categoria inválida." });

        if (!Prioridades.Contains(prioridade))
            return BadRequest(new { erro = "Prioridade inválida." });

        if (categoria == "documento" && string.IsNullOrEmpty(documento))
            return BadRequest(new { erro = "Informe o documento relacionado." });

        var agora = DateTime.UtcNow;

        var atendimento = new Atendimento
        {
            Protocolo = await GerarProtocolo(dto.Protocolo),
            Assunto = assunto,
            Categoria = categoria,
            Tipo = categoria == "documento" ? "Documento" : "Suporte",
            Prioridade = prioridade,
            Documento = categoria == "documento" ? documento : null,
            Descricao = descricao,
            Solicitante = string.IsNullOrWhiteSpace(dto.Solicitante) ? "Não informado" : dto.Solicitante.Trim(),
            Email = string.IsNullOrWhiteSpace(dto.Email) ? null : dto.Email.Trim(),
            Responsavel = string.IsNullOrWhiteSpace(dto.Responsavel) ? null : dto.Responsavel.Trim(),
            Status = "aberto",
            CriadoEm = agora,
            AtualizadoEm = agora,
            AtendimentoHistoricos = new List<AtendimentoHistorico>
            {
                new() { Chave = ChaveHistorico("aberto"), DataHora = agora }
            }
        };

        _db.Atendimentos.Add(atendimento);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(Obter), new { id = atendimento.IdAtendimento }, AtendimentoResponseDTO.De(atendimento));
    }

    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<AtendimentoResponseDTO>> AtualizarStatus(int id, [FromBody] AtualizarStatusAtendimentoDTO dto)
    {
        var status = (dto.Status ?? string.Empty).Trim().ToLowerInvariant();

        if (!Statuses.Contains(status))
            return BadRequest(new { erro = "Status inválido." });

        var item = await _db.Atendimentos
            .Include(a => a.AtendimentoHistoricos)
            .FirstOrDefaultAsync(a => a.IdAtendimento == id);

        if (item == null) return NotFound(new { erro = "Atendimento não encontrado." });

        if (item.Status == "concluido" || item.Status == "cancelado")
            return Conflict(new { erro = "Este atendimento já foi finalizado." });

        if (item.Status == status) return AtendimentoResponseDTO.De(item);

        var agora = DateTime.UtcNow;
        item.Status = status;
        item.AtualizadoEm = agora;
        item.AtendimentoHistoricos.Add(new AtendimentoHistorico { Chave = ChaveHistorico(status), DataHora = agora });

        await _db.SaveChangesAsync();

        return AtendimentoResponseDTO.De(item);
    }

    private async Task<string> GerarProtocolo(string? sugerido)
    {
        var candidato = sugerido?.Trim();

        if (!string.IsNullOrEmpty(candidato)
            && candidato.Length <= 30
            && !await _db.Atendimentos.AnyAsync(a => a.Protocolo == candidato))
        {
            return candidato;
        }

        while (true)
        {
            var novo = $"ATD-{DateTime.UtcNow.Year}-{Random.Shared.Next(10000, 100000)}";
            if (!await _db.Atendimentos.AnyAsync(a => a.Protocolo == novo)) return novo;
        }
    }

    private static string ChaveHistorico(string status) => status switch
    {
        "andamento" => "atend.hist.andamento",
        "concluido" => "atend.hist.concluido",
        "cancelado" => "atend.hist.cancelado",
        _ => "atend.hist.aberto"
    };
}