using System.ComponentModel.DataAnnotations;

namespace HomeSteadier.Models.Request.Users;

public class UpdateUnitSystemRequest
{
    /// <summary>"imperial" or "metric".</summary>
    [Required]
    public string UnitSystem { get; set; } = string.Empty;
}
