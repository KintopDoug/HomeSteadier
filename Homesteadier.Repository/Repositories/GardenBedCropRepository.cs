using HomeSteadier.Models.Database;
using Homesteadier.Repository;
using Microsoft.EntityFrameworkCore;

namespace Homesteadier.Repository.Repositories;

[AutoRegister]
public class GardenBedCropRepository : Repository<GardenBedCrop>, IGardenBedCropRepository
{
    public GardenBedCropRepository(HomesteadierDbContext context)
        : base(context)
    {
    }

    public async Task<List<GardenBedCrop>> GetByGardenBedIdAsync(int gardenBedId)
    {
        return await _context.Set<GardenBedCrop>()
            .Where(c => c.GardenBedId == gardenBedId)
            .ToListAsync();
    }
}
