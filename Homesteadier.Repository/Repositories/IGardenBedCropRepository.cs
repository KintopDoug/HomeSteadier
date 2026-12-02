using HomeSteadier.Models.Database;
using Homesteadier.Repository;

namespace Homesteadier.Repository.Repositories;

public interface IGardenBedCropRepository : IRepository<GardenBedCrop>
{
    Task<List<GardenBedCrop>> GetByGardenBedIdAsync(int gardenBedId);
}
