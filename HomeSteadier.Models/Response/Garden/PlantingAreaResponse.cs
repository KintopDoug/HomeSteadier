using System.Text.Json;
using System.Text.Json.Serialization;
using HomeSteadier.Models.Database;
using HomeSteadier.Models.Request.Garden;

namespace HomeSteadier.Models.Response.Garden;

public class PlantingAreaResponse
{
    private static readonly JsonSerializerOptions GeometryJson = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public int Id { get; set; }

    public int GardenBedId { get; set; }

    public int CropTypeId { get; set; }

    public string CropName { get; set; } = string.Empty;

    public int? SpacingInches { get; set; }

    public string ShapeType { get; set; } = string.Empty;

    public PlantingGeometry Geometry { get; set; } = new();

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public static string SerializeGeometry(PlantingGeometry geometry) =>
        JsonSerializer.Serialize(geometry, GeometryJson);

    public static PlantingAreaResponse FromEntity(GardenBedCrop planting) => new()
    {
        Id = planting.Id,
        GardenBedId = planting.GardenBedId,
        CropTypeId = planting.CropTypeId,
        CropName = planting.CropType?.Name ?? string.Empty,
        SpacingInches = planting.CropType?.SpacingInches,
        ShapeType = planting.ShapeType,
        Geometry = JsonSerializer.Deserialize<PlantingGeometry>(planting.Geometry, GeometryJson) ?? new(),
        CreatedAt = planting.CreatedAt,
        UpdatedAt = planting.UpdatedAt,
    };
}
