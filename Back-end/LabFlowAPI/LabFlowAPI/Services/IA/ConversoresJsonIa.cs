
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace LabFlowAPI.Services.IA;

public sealed class TextoFlexivelConverter : JsonConverter<string>
{
    public override bool HandleNull => true;

    public override string? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        using var documento = JsonDocument.ParseValue(ref reader);
        return ConverterTexto(documento.RootElement);
    }

    private static string? ConverterTexto(JsonElement elemento)
    {
        switch (elemento.ValueKind)
        {
            case JsonValueKind.Null:
            case JsonValueKind.Undefined:
                return null;
            case JsonValueKind.String:
                return elemento.GetString();
            case JsonValueKind.Number:
                return elemento.GetRawText();
            case JsonValueKind.True:
                return "true";
            case JsonValueKind.False:
                return "false";
            case JsonValueKind.Object:
                if (elemento.TryGetProperty("valor", out var valor))
                    return ConverterTexto(valor);
                return elemento.GetRawText();
            default:
                return elemento.GetRawText();
        }
    }

    public override void Write(Utf8JsonWriter writer, string value, JsonSerializerOptions options)
    {
        writer.WriteStringValue(value);
    }
}

public sealed class CampoFlexivelConverter : JsonConverter<CampoExtraido>
{
    public override bool HandleNull => true;

    public override CampoExtraido? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        using var documento = JsonDocument.ParseValue(ref reader);
        var elemento = documento.RootElement;

        if (elemento.ValueKind == JsonValueKind.Null)
            return null;

        if (elemento.ValueKind != JsonValueKind.Object)
        {
            return new CampoExtraido
            {
                Valor = ConverterTexto(elemento)
            };
        }

        var campo = new CampoExtraido();

        foreach (var propriedade in elemento.EnumerateObject())
        {
            if (propriedade.Name.Equals("valor", StringComparison.OrdinalIgnoreCase))
            {
                campo.Valor = ConverterTexto(propriedade.Value);
            }
            else if (propriedade.Name.Equals("trecho_origem", StringComparison.OrdinalIgnoreCase))
            {
                campo.TrechoOrigem = ConverterTexto(propriedade.Value);
            }
            else if (propriedade.Name.Equals("confianca", StringComparison.OrdinalIgnoreCase))
            {
                campo.Confianca = ConverterConfianca(propriedade.Value);
            }
        }

        return campo;
    }

    private static string? ConverterTexto(JsonElement elemento)
    {
        return elemento.ValueKind switch
        {
            JsonValueKind.Null => null,
            JsonValueKind.String => elemento.GetString(),
            JsonValueKind.Number => elemento.GetRawText(),
            JsonValueKind.True => "true",
            JsonValueKind.False => "false",
            JsonValueKind.Object when elemento.TryGetProperty("valor", out var valor) => ConverterTexto(valor),
            JsonValueKind.Object => elemento.GetRawText(),
            _ => elemento.GetRawText()
        };
    }

    private static double? ConverterConfianca(JsonElement elemento)
    {
        if (elemento.ValueKind == JsonValueKind.Number &&
            elemento.TryGetDouble(out var numero))
            return Math.Clamp(numero, 0, 1);

        if (elemento.ValueKind == JsonValueKind.String &&
            double.TryParse(
                elemento.GetString(),
                NumberStyles.Any,
                CultureInfo.InvariantCulture,
                out numero))
            return Math.Clamp(numero, 0, 1);

        return null;
    }

    public override void Write(Utf8JsonWriter writer, CampoExtraido value, JsonSerializerOptions options)
    {
        if (value is null)
        {
            writer.WriteNullValue();
            return;
        }

        writer.WriteStartObject();
        writer.WriteString("valor", value.Valor);
        writer.WriteString("trecho_origem", value.TrechoOrigem);

        if (value.Confianca.HasValue)
            writer.WriteNumber("confianca", value.Confianca.Value);
        else
            writer.WriteNull("confianca");

        writer.WriteEndObject();
    }
}
