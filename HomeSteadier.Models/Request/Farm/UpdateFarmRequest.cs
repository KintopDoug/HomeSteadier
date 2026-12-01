using System.ComponentModel.DataAnnotations;

namespace HomeSteadier.Models.Request.Farm;

/// <summary>
/// Replaces a farm's details. Every field is sent: an omitted optional field clears it.
/// Lengths match the farms table so an over-long value is a 400, not a database error.
/// </summary>
public class UpdateFarmRequest
{
    [Required]
    [StringLength(255)]
    public string Name { get; set; } = string.Empty;

    [StringLength(255)]
    public string? AddressLine { get; set; }

    [StringLength(100)]
    public string? City { get; set; }

    [StringLength(100)]
    public string? State { get; set; }

    [StringLength(20)]
    public string? PostalCode { get; set; }

    [StringLength(100)]
    public string? Country { get; set; }

    // Nullable so [Required] can tell a missing coordinate apart from 0 (a non-nullable decimal
    // would silently default to 0 and move the farm to the equator).
    [Required]
    [Range(-90.0, 90.0)]
    public decimal? Latitude { get; set; }

    [Required]
    [Range(-180.0, 180.0)]
    public decimal? Longitude { get; set; }
}
