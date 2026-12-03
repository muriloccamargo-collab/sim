using System.ComponentModel.DataAnnotations;

namespace LabFlowAPI.DTO;

public class EsqueciSenhaDTO
{
    [Required(ErrorMessage = "O email é obrigatório.")]
    [EmailAddress(ErrorMessage = "Email inválido.")]
    [StringLength(250)]
    public string? Email { get; set; }
}

public class RedefinirSenhaDTO
{
    [Required(ErrorMessage = "O email é obrigatório.")]
    [EmailAddress(ErrorMessage = "Email inválido.")]
    [StringLength(250)]
    public string? Email { get; set; }

    [Required(ErrorMessage = "O código é obrigatório.")]
    [RegularExpression(@"^\d{6}$", ErrorMessage = "O código deve ter 6 dígitos.")]
    public string? Codigo { get; set; }

    [Required(ErrorMessage = "A nova senha é obrigatória.")]
    [StringLength(72, MinimumLength = 8, ErrorMessage = "A nova senha deve ter de 8 a 72 caracteres.")]
    public string? NovaSenha { get; set; }
}