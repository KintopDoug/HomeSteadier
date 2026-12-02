using HomeSteadier.Models.Database;
using Homesteadier.Repository;

namespace Homesteadier.Repository.Repositories;

public interface IGardenBedRepository : IRepository<GardenBed>
{
    Task<List<GardenBed>> GetByGardenIdAsync(int gardenId);

    /// <summary>The bed, only if it belongs to the given garden (tracked, so it can be updated or removed).</summary>
    Task<GardenBed?> GetInGardenAsync(int gardenId, int bedId);
}
