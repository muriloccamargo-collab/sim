
using System.Text;
using ImageMagick;
using Tesseract;

namespace LabFlowAPI.Services.Documentos;

public class ServicoOcr
{
    private readonly string _caminhoTessdata;

    public ServicoOcr(IWebHostEnvironment environment)
    {
        _caminhoTessdata = Path.Combine(environment.ContentRootPath, "tessdata");

        if (!Directory.Exists(_caminhoTessdata))
            throw new DirectoryNotFoundException($"Pasta tessdata não encontrada: {_caminhoTessdata}");

        var idioma = Path.Combine(_caminhoTessdata, "por.traineddata");

        if (!File.Exists(idioma))
            throw new FileNotFoundException("Arquivo por.traineddata não encontrado.", idioma);
    }

    public Task<string> ExtrairTextoImagemAsync(byte[] imagem, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            cancellationToken.ThrowIfCancellationRequested();

            using var engine = new TesseractEngine(_caminhoTessdata, "por", EngineMode.Default);
            using var pix = Pix.LoadFromMemory(imagem);
            using var page = engine.Process(pix, PageSegMode.Auto);

            return page.GetText()?.Trim() ?? string.Empty;
        }, cancellationToken);
    }

    public Task<string> ExtrairTextoPdfAsync(byte[] arquivoPdf, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            cancellationToken.ThrowIfCancellationRequested();

            using var paginas = new MagickImageCollection();
            using var entrada = new MemoryStream(arquivoPdf);

            paginas.Read(entrada);

            using var engine = new TesseractEngine(_caminhoTessdata, "por", EngineMode.Default);
            var resultado = new StringBuilder();

            foreach (var pagina in paginas)
            {
                cancellationToken.ThrowIfCancellationRequested();

                using var imagem = new MemoryStream();

                pagina.Format = MagickFormat.Png;
                pagina.Write(imagem);

                using var pix = Pix.LoadFromMemory(imagem.ToArray());
                using var texto = engine.Process(pix, PageSegMode.Auto);

                resultado.AppendLine(texto.GetText());
            }

            return resultado.ToString().Trim();
        }, cancellationToken);
    }
}
