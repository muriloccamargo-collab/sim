using LabFlowAPI.Services.IA;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LabFlowAPI.Controllers;

[Route("api/[controller]")]
[ApiController]
public class IntegracaoController : ControllerBase
{
    [AllowAnonymous]
    [HttpGet]
    public IActionResult Listar()
    {
        return Ok(RegistroIntegracoes.Listar()
            .Select(i => new { i.Nome, i.UltimaSincronizacao }));
    }
}