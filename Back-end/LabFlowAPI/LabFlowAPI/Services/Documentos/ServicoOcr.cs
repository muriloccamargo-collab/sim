using System.Text;
using ImageMagick;
using Tesseract;

namespace LabFlowAPI.Services.Documentos;

public class ServicoOcr
{
    private const int LarguraMinima = 3000;
    private const int ResolucaoDpi = 300;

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

            return LerTexto(engine, PrepararImagem(imagem));
        }, cancellationToken);
    }

    public Task<string> ExtrairTextoPdfAsync(byte[] arquivoPdf, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            cancellationToken.ThrowIfCancellationRequested();

            var configuracao = new MagickReadSettings
            {
                Density = new Density(ResolucaoDpi)
            };

            using var paginas = new MagickImageCollection();
            using var entrada = new MemoryStream(arquivoPdf);

            paginas.Read(entrada, configuracao);

            using var engine = new TesseractEngine(_caminhoTessdata, "por", EngineMode.Default);
            var resultado = new StringBuilder();

            foreach (var pagina in paginas)
            {
                cancellationToken.ThrowIfCancellationRequested();

                using var imagem = new MemoryStream();

                pagina.Format = MagickFormat.Png;
                pagina.Write(imagem);

                resultado.AppendLine(LerTexto(engine, PrepararImagem(imagem.ToArray())));
            }

            return resultado.ToString().Trim();
        }, cancellationToken);
    }

    private static string LerTexto(TesseractEngine engine, byte[] imagem)
    {
        using var pix = Pix.LoadFromMemory(imagem);
        using var page = engine.Process(pix, PageSegMode.Auto);

        return page.GetText()?.Trim() ?? string.Empty;
    }

    private static byte[] PrepararImagem(byte[] original)
    {
        using var imagem = new MagickImage(original);

        imagem.AutoOrient();
        imagem.ColorAlpha(MagickColors.White);
        imagem.ColorSpace = ColorSpace.Gray;

        var escala = (double)LarguraMinima / imagem.Width;

        if (escala > 1)
        {
            imagem.FilterType = FilterType.Lanczos;
            imagem.Resize(new Percentage(escala * 100));
        }

        imagem.Deskew(new Percentage(40));
        imagem.Normalize();
        imagem.Sharpen();
        imagem.Density = new Density(ResolucaoDpi);
        imagem.Format = MagickFormat.Png;

        return imagem.ToByteArray();
    }
}