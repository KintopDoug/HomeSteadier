using HomeSteadier.Models.Database;
using Homesteadier.Repository;

namespace Homesteadier.Repository.Repositories;

public interface IGardenBedCropRepository : IRepository<GardenBedCrop>
{
    Task<List<GardenBedCrop>> GetByGardenBedIdAsync(int gardenBedId);

    /// <summary>The planting area, only if it belongs to the given bed (tracked, with its crop).</summary>
    Task<GardenBedCrop?> GetInBedAsync(int gardenBedId, int plantingId);
}
