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

    public async Task<GardenBedCrop?> GetInBedAsync(int gardenBedId, int plantingId)
    {
        return await _context.Set<GardenBedCrop>()
            .Include(c => c.CropType)
            .FirstOrDefaultAsync(c => c.Id == plantingId && c.GardenBedId == gardenBedId);
    }
}
