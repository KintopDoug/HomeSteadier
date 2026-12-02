using HomeSteadier.Models.Database;

namespace HomeSteadier.Models.Response.Garden;

public class GardenResponse
{
    public int Id { get; set; }

    public int FarmId { get; set; }

    public string Name { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public static GardenResponse FromEntity(HomeSteadier.Models.Database.Garden garden) => new()
    {
        Id = garden.Id,
        FarmId = garden.FarmId,
        Name = garden.Name,
        CreatedAt = garden.CreatedAt,
        UpdatedAt = garden.UpdatedAt,
    };
}
