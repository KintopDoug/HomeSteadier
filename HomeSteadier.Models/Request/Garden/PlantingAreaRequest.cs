using System.ComponentModel.DataAnnotations;

namespace HomeSteadier.Models.Request.Garden;

/// <summary>
/// A planting area's shape in bed-local metres (the same frame as the bed's own geometry). Rectangle →
/// width + length + x/y of its centre (axis-aligned in the bed frame); polygon → vertices.
/// </summary>
public class PlantingGeometry
{
    public decimal? Width { get; set; }

    public decimal? Length { get; set; }

    /// <summary>Rectangle centre, bed-local metres.</summary>
    public decimal? X { get; set; }

    /// <summary>Rectangle centre, bed-local metres.</summary>
    public decimal? Y { get; set; }

    public List<GardenPoint>? Vertices { get; set; }
}

/// <summary>Body for creating or replacing a planting area inside a bed.</summary>
public class PlantingAreaRequest
{
    public int CropTypeId { get; set; }

    /// <summary>"rectangle" or "polygon".</summary>
    [Required]
    public string ShapeType { get; set; } = string.Empty;

    [Required]
    public PlantingGeometry Geometry { get; set; } = new();
}
