using System.ComponentModel.DataAnnotations;

namespace HomeSteadier.Models.Request.Garden;

/// <summary>Body for creating or replacing a bed. All lengths are in metres, rotation in degrees.</summary>
public class GardenBedRequest
{
    [Required]
    public string Name { get; set; } = string.Empty;

    /// <summary>"rectangle", "circle" or "polygon".</summary>
    [Required]
    public string ShapeType { get; set; } = string.Empty;

    [Required]
    public GardenBedGeometry Geometry { get; set; } = new();

    public decimal SunlightHours { get; set; }

    public decimal PositionX { get; set; }

    public decimal PositionY { get; set; }

    /// <summary>Any angle; stored normalized to [0, 360).</summary>
    public decimal RotationDeg { get; set; }
}
