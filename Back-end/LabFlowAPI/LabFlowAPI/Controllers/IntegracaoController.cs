using LabFlowAPI.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LabFlowAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class IntegracaoController:ControllerBase
{
    private readonly LabFlowContext _context;

    public IntegracaoController(LabFlowContext context)
    {
        _context=context;
    }

    [HttpGet]
    public async Task<IActionResult> Listar(CancellationToken cancellationToken)
    {
        var integracoes=await _context.Integracaos
            .AsNoTracking()
            .Where(x=>x.NomeEmpresa!=null)
            .OrderByDescending(x=>x.DataEnvio)
            .Select(x=>new
            {
                x.IdIntegracao,
                NomeEmpresa=x.NomeEmpresa!,
                DataUltimaSincronizacao=x.DataEnvio,
                Conectado=x.DataEnvio!=null,
                LogoBase64=x.Logo!=null
                    ?Convert.ToBase64String(x.Logo)
                    :null
            })
            .ToListAsync(cancellationToken);

        return Ok(integracoes);
    }
}