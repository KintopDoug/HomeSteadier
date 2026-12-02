using HomeSteadier.Models.Database;
using Homesteadier.Repository;
using Microsoft.EntityFrameworkCore;

namespace Homesteadier.Repository.Repositories;

[AutoRegister]
public class GardenBedRepository : Repository<GardenBed>, IGardenBedRepository
{
    public GardenBedRepository(HomesteadierDbContext context)
        : base(context)
    {
    }

    public async Task<List<GardenBed>> GetByGardenIdAsync(int gardenId)
    {
        return await _context.Set<GardenBed>()
            .AsNoTracking()
            .Where(b => b.GardenId == gardenId)
            .OrderBy(b => b.Id)
            .ToListAsync();
    }

    public async Task<GardenBed?> GetInGardenAsync(int gardenId, int bedId)
    {
        return await _context.Set<GardenBed>()
            .FirstOrDefaultAsync(b => b.Id == bedId && b.GardenId == gardenId);
    }
}
