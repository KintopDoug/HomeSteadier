using HomeSteadier.Models.Database;
using Homesteadier.Repository.Repositories;

namespace Homesteadier.Services.Crops;

public interface ICropService
{
    /// <summary>Crops matching the text (prefix matches first). <paramref name="limit"/> is clamped to 1–50.</summary>
    Task<IReadOnlyList<CropType>> SearchAsync(string? search, int limit);
}

internal class CropService : ICropService
{
    public const int MaxLimit = 50;

    private readonly ICropTypeRepository _crops;

    public CropService(ICropTypeRepository crops)
    {
        _crops = crops;
    }

    public async Task<IReadOnlyList<CropType>> SearchAsync(string? search, int limit)
    {
        var term = search is { Length: > 100 } ? search[..100] : search;
        return await _crops.SearchAsync(term, Math.Clamp(limit, 1, MaxLimit));
    }
}
