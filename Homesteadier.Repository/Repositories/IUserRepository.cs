using HomeSteadier.Models.Database;
using Homesteadier.Repository;

namespace Homesteadier.Repository.Repositories;

public interface IUserRepository : IRepository<User>
{
    /// <summary>Updates only the unit system. False if there is no active user with that id.</summary>
    Task<bool> SetUnitSystemAsync(int userId, string unitSystem);
}
