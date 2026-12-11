using HomeSteadier.Models.Database;

namespace HomeSteadier.Models.Response.Crop;

public class CropTypeResponse
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Genus { get; set; } = string.Empty;

    public string Family { get; set; } = string.Empty;

    public int? SpacingInches { get; set; }

    public decimal? SunlightRequirementHours { get; set; }

    public static CropTypeResponse FromEntity(CropType crop) => new()
    {
        Id = crop.Id,
        Name = crop.Name,
        Genus = crop.Genus,
        Family = crop.Family,
        SpacingInches = crop.SpacingInches,
        SunlightRequirementHours = crop.SunlightRequirementHours,
    };
}
