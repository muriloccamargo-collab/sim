using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using LabFlowAPI.Data;
using LabFlowAPI.DTO;
using LabFlowAPI.Interface;
using LabFlowAPI.Models;
using LabFlowAPI.Utils;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LabFlowAPI.Controllers;

public class DocumentoValidacaoDTO
{
    [Required(ErrorMessage = "Os dados são obrigatórios.")]
    public JsonElement? Dados { get; set; }
}

[Authorize]
[Route("api/Documento/{id:int}/validacao")]
[ApiController]
public class DocumentoValidacaoController : ControllerBase
{
    private readonly LabFlowContext _context;
    private readonly IValidacaoRepository _validacaoRepository;

    public DocumentoValidacaoController(LabFlowContext context, IValidacaoRepository validacaoRepository)
    {
        _context = context;
        _validacaoRepository = validacaoRepository;
    }

    [HttpGet]
    public IActionResult Get(int id)
    {
        var documento = BuscarDocumento(id);

        if (documento == null)
        {
            return NotFound("Documento não encontrado.");
        }

        if (!PodeAcessar(documento.IdUsuario))
        {
            return Forbid();
        }

        var extracao = UltimaExtracao(id);
        var validacao = extracao == null ? null : UltimaValidacao(extracao.IdExtracao);

        return Ok(new
        {
            documento.IdDocumento,
            documento.StatusDocumento,
            IdExtracao = extracao?.IdExtracao,
            NivelConfianca = extracao?.NivelConfianca,
            Dados = LerJson(validacao?.DadosCorrigidos ?? extracao?.DadosEstruturados)
        });
    }

    [HttpPut]
    public IActionResult Put(int id, [FromBody] DocumentoValidacaoDTO dto)
    {
        var idUsuario = User.GetIdUsuario();

        if (idUsuario == null)
        {
            return Unauthorized();
        }

        var documento = BuscarDocumento(id);

        if (documento == null)
        {
            return NotFound("Documento não encontrado.");
        }

        if (!PodeAcessar(documento.IdUsuario))
        {
            return Forbid();
        }

        if (documento.StatusDocumento == "Aprovado")
        {
            return Conflict("Documento já aprovado.");
        }

        var extracao = UltimaExtracao(id);
        var validacao = extracao == null ? null : UltimaValidacao(extracao.IdExtracao);

        if (validacao == null)
        {
            return NotFound("Este documento ainda não tem extração para validar.");
        }

        if (dto.Dados is not { ValueKind: JsonValueKind.Object } dados)
        {
            return BadRequest("Os dados devem ser um objeto JSON.");
        }

        _validacaoRepository.Decidir(
            validacao.IdValidacao,
            idUsuario.Value,
            "Aprovado",
            null,
            dados.GetRawText());

        return NoContent();
    }

    private Documento? BuscarDocumento(int id)
    {
        return _context.Documentos.FirstOrDefault(d => d.IdDocumento == id && !d.Excluido);
    }

    private Extracao? UltimaExtracao(int idDocumento)
    {
        return _context.Extracaos
            .Where(e => e.IdDocumento == idDocumento)
            .OrderByDescending(e => e.DataExtracao)
            .ThenByDescending(e => e.IdExtracao)
            .FirstOrDefault();
    }

    private Validacao? UltimaValidacao(int idExtracao)
    {
        return _context.Validacaos
            .Where(v => v.IdExtracao == idExtracao)
            .OrderByDescending(v => v.IdValidacao)
            .FirstOrDefault();
    }

    private static JsonElement? LerJson(string? texto)
    {
        if (string.IsNullOrWhiteSpace(texto))
        {
            return null;
        }

        try
        {
            using var json = JsonDocument.Parse(texto);
            return json.RootElement.Clone();
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private bool PodeAcessar(int idDonoDocumento)
    {
        return User.PodeVerTodosDocumentos() || User.GetIdUsuario() == idDonoDocumento;
    }
}