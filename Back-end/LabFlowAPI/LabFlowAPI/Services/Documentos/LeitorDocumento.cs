using System.Text;
using ClosedXML.Excel;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using UglyToad.PdfPig;

namespace LabFlowAPI.Services.Documentos;

public sealed class TextoDocumento
{
    public string Texto { get; init; } = string.Empty;
    public string Tecnologia { get; init; } = string.Empty;
    public bool PrecisaOcr { get; init; }
    public bool Falhou { get; init; }
    public string? MensagemErro { get; init; }

    public static TextoDocumento Ok(string texto, string tecnologia) => new() { Texto = texto, Tecnologia = tecnologia };
    public static TextoDocumento Ocr(string motivo) => new() { Tecnologia = "nenhuma", PrecisaOcr = true, MensagemErro = motivo };
    public static TextoDocumento Erro(string mensagem) => new() { Tecnologia = "nenhuma", Falhou = true, MensagemErro = mensagem };
}

public interface ILeitorDocumento
{
    Task<TextoDocumento> LerAsync(string caminhoCompleto, CancellationToken cancellationToken = default);
}

public class LeitorDocumento : ILeitorDocumento
{
    private const int MinimoCaracteresPdf = 20;

    private readonly ServicoOcr _servicoOcr;

    public LeitorDocumento(ServicoOcr servicoOcr)
    {
        _servicoOcr = servicoOcr;
    }

    public async Task<TextoDocumento> LerAsync(string caminhoCompleto, CancellationToken cancellationToken = default)
    {
        if (!File.Exists(caminhoCompleto))
            return TextoDocumento.Erro("Arquivo físico não encontrado no servidor.");

        var extensao = Path.GetExtension(caminhoCompleto).ToLowerInvariant();

        try
        {
            return extensao switch
            {
                ".pdf" => await LerPdfAsync(caminhoCompleto, cancellationToken),
                ".docx" => LerDocx(caminhoCompleto),
                ".xlsx" => LerXlsx(caminhoCompleto),
                ".txt" => TextoDocumento.Ok(await File.ReadAllTextAsync(caminhoCompleto, cancellationToken), "txt"),
                ".png" or ".jpg" or ".jpeg" or ".tif" or ".tiff" => await LerImagemAsync(caminhoCompleto, cancellationToken),
                _ => TextoDocumento.Erro($"Formato '{extensao}' sem leitor de texto.")
            };
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception erro)
        {
            return TextoDocumento.Erro($"Falha ao ler o arquivo: {erro.Message}");
        }
    }

    private async Task<TextoDocumento> LerPdfAsync(string caminho, CancellationToken cancellationToken)
    {
        var texto = new StringBuilder();

        using (var pdf = PdfDocument.Open(caminho))
        {
            foreach (var pagina in pdf.GetPages())
            {
                cancellationToken.ThrowIfCancellationRequested();
                texto.AppendLine(pagina.Text);
            }
        }

        var conteudo = texto.ToString().Trim();

        if (conteudo.Length >= MinimoCaracteresPdf)
            return TextoDocumento.Ok(conteudo, "pdf");

        var arquivo = await File.ReadAllBytesAsync(caminho, cancellationToken);
        var textoOcr = await _servicoOcr.ExtrairTextoPdfAsync(arquivo, cancellationToken);

        if (string.IsNullOrWhiteSpace(textoOcr))
            return TextoDocumento.Erro("O OCR não conseguiu identificar texto neste PDF.");

        return TextoDocumento.Ok(textoOcr, "tesseract-ocr (pdf)");
    }

    private async Task<TextoDocumento> LerImagemAsync(string caminho, CancellationToken cancellationToken)
    {
        var imagem = await File.ReadAllBytesAsync(caminho, cancellationToken);
        var texto = await _servicoOcr.ExtrairTextoImagemAsync(imagem, cancellationToken);

        if (string.IsNullOrWhiteSpace(texto))
            return TextoDocumento.Erro("O OCR não conseguiu identificar texto nesta imagem.");

        return TextoDocumento.Ok(texto, "tesseract-ocr (imagem)");
    }

    private static TextoDocumento LerDocx(string caminho)
    {
        using var documento = WordprocessingDocument.Open(caminho, false);
        var corpo = documento.MainDocumentPart?.Document?.Body;

        if (corpo is null)
            return TextoDocumento.Erro("DOCX sem conteúdo.");

        // Descendants<Paragraph>() já inclui os parágrafos dentro das células de tabelas,
        // então não é preciso (nem correto) ler as células separadamente.
        var texto = new StringBuilder();

        foreach (var paragrafo in corpo.Descendants<Paragraph>())
        {
            var linha = paragrafo.InnerText;

            if (!string.IsNullOrWhiteSpace(linha))
                texto.AppendLine(linha);
        }

        var conteudo = texto.ToString().Trim();

        return conteudo.Length == 0
            ? TextoDocumento.Erro("DOCX sem texto.")
            : TextoDocumento.Ok(conteudo, "docx");
    }

    private static TextoDocumento LerXlsx(string caminho)
    {
        using var pasta = new XLWorkbook(caminho);
        var texto = new StringBuilder();

        foreach (var planilha in pasta.Worksheets)
        {
            texto.AppendLine($"### {planilha.Name}");

            foreach (var linha in planilha.RowsUsed())
            {
                var celulas = linha.CellsUsed()
                    .Select(c => c.GetFormattedString())
                    .Where(v => !string.IsNullOrWhiteSpace(v));

                var conteudoLinha = string.Join(" | ", celulas);

                if (!string.IsNullOrWhiteSpace(conteudoLinha))
                    texto.AppendLine(conteudoLinha);
            }
        }

        var conteudo = texto.ToString().Trim();

        return conteudo.Length == 0
            ? TextoDocumento.Erro("Planilha sem conteúdo.")
            : TextoDocumento.Ok(conteudo, "xlsx");
    }
}