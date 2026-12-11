using HomeSteadier.Models.Database;
using Homesteadier.Repository;

namespace Homesteadier.Repository.Repositories;

public interface ICropTypeRepository : IRepository<CropType>
{
    /// <summary>
    /// Case-insensitive name search: names starting with the text first, then names containing it, each
    /// alphabetical. A blank search lists crops alphabetically. Untracked.
    /// </summary>
    Task<List<CropType>> SearchAsync(string? search, int limit);
}
