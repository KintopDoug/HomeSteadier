using System.Text.Json;
using System.Text.Json.Serialization;
using HomeSteadier.Models.Database;
using HomeSteadier.Models.Request.Garden;

namespace HomeSteadier.Models.Response.Garden;

public class GardenBedResponse
{
    private static readonly JsonSerializerOptions GeometryJson = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public int Id { get; set; }

    public int GardenId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string ShapeType { get; set; } = string.Empty;

    public GardenBedGeometry Geometry { get; set; } = new();

    public decimal SunlightHours { get; set; }

    public decimal PositionX { get; set; }

    public decimal PositionY { get; set; }

    public decimal RotationDeg { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public List<PlantingAreaResponse> Plantings { get; set; } = [];

    /// <summary>The JSON stored in garden_bed.geometry for a geometry that has already been validated.</summary>
    public static string SerializeGeometry(GardenBedGeometry geometry) =>
        JsonSerializer.Serialize(geometry, GeometryJson);

    public static GardenBedResponse FromEntity(GardenBed bed) => new()
    {
        Id = bed.Id,
        GardenId = bed.GardenId,
        Name = bed.Name,
        ShapeType = bed.ShapeType,
        Geometry = JsonSerializer.Deserialize<GardenBedGeometry>(bed.Geometry, GeometryJson) ?? new(),
        SunlightHours = bed.SunlightHours,
        PositionX = bed.PositionX,
        PositionY = bed.PositionY,
        RotationDeg = bed.RotationDeg,
        CreatedAt = bed.CreatedAt,
        UpdatedAt = bed.UpdatedAt,
        Plantings = bed.GardenBedCrops.OrderBy(c => c.Id).Select(PlantingAreaResponse.FromEntity).ToList(),
    };
}
