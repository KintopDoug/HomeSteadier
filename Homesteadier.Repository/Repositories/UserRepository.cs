using HomeSteadier.Models.Database;
using Homesteadier.Repository;
using Microsoft.EntityFrameworkCore;

namespace Homesteadier.Repository.Repositories;

[AutoRegister]
public class UserRepository : Repository<User>, IUserRepository
{
    public UserRepository(HomesteadierDbContext context)
        : base(context)
    {
    }

    public async Task<bool> SetUnitSystemAsync(int userId, string unitSystem)
    {
        // A targeted update rather than saving the whole entity, so a preference change can't
        // overwrite a concurrent write to another column (the password hash, say).
        // updated_at is "timestamp without time zone", which rejects a Utc-kind value.
        var now = DateTime.SpecifyKind(DateTime.UtcNow, DateTimeKind.Unspecified);

        return await _context.Users
            .Where(u => u.Id == userId && u.IsActive)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(u => u.UnitSystem, unitSystem)
                .SetProperty(u => u.UpdatedAt, now)) > 0;
    }
}
