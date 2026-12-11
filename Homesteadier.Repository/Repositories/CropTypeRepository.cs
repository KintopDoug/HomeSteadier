using HomeSteadier.Models.Database;
using Homesteadier.Repository;
using Microsoft.EntityFrameworkCore;

namespace Homesteadier.Repository.Repositories;

[AutoRegister]
public class CropTypeRepository : Repository<CropType>, ICropTypeRepository
{
    public CropTypeRepository(HomesteadierDbContext context)
        : base(context)
    {
    }

    public async Task<List<CropType>> SearchAsync(string? search, int limit)
    {
        var query = _context.Set<CropType>().AsNoTracking();
        var term = (search ?? string.Empty).Trim();
        if (term.Length == 0)
        {
            return await query.OrderBy(c => c.Name).Take(limit).ToListAsync();
        }

        // Escape LIKE wildcards so "100%" or "_" are matched literally.
        var escaped = term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
        return await query
            .Where(c => EF.Functions.ILike(c.Name, "%" + escaped + "%"))
            .OrderBy(c => EF.Functions.ILike(c.Name, escaped + "%") ? 0 : 1)
            .ThenBy(c => c.Name)
            .Take(limit)
            .ToListAsync();
    }
}
