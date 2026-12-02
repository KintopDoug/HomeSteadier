using HomeSteadier.Models.Database;
using Homesteadier.Repository;

namespace Homesteadier.Repository.Repositories;

public interface IGardenRepository : IRepository<Garden>
{
    /// <summary>The farm's (first) garden, or null if it has none yet.</summary>
    Task<Garden?> GetByFarmIdAsync(int farmId);
}
