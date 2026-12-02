using HomeSteadier.Models.Database;
using Homesteadier.Repository;
using Microsoft.EntityFrameworkCore;

namespace Homesteadier.Repository.Repositories;

[AutoRegister]
public class GardenRepository : Repository<Garden>, IGardenRepository
{
    public GardenRepository(HomesteadierDbContext context)
        : base(context)
    {
    }

    public async Task<Garden?> GetByFarmIdAsync(int farmId)
    {
        return await _context.Set<Garden>()
            .AsNoTracking()
            .Where(g => g.FarmId == farmId)
            .OrderBy(g => g.Id)
            .FirstOrDefaultAsync();
    }
}
