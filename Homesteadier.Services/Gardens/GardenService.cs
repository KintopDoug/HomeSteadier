using HomeSteadier.Models.Database;
using HomeSteadier.Models.Request.Garden;
using Homesteadier.Repository.Repositories;
using Homesteadier.Services.Farms;

namespace Homesteadier.Services.Gardens;

public interface IGardenService
{
    /// <summary>The farm's garden, created ("Main garden") on first request. Members only.</summary>
    Task<GardenResult<Garden>> GetOrCreateForFarmAsync(int userId, int farmId);

    Task<GardenResult<IReadOnlyList<GardenBed>>> GetBedsAsync(int userId, int gardenId);

    Task<GardenResult<GardenBed>> CreateBedAsync(int userId, int gardenId, GardenBedRequest request);

    Task<GardenResult<GardenBed>> UpdateBedAsync(int userId, int gardenId, int bedId, GardenBedRequest request);

    /// <summary>Deletes the bed and its crop links in one transaction.</summary>
    Task<GardenResult<GardenBed>> DeleteBedAsync(int userId, int gardenId, int bedId);
}

internal class GardenService : IGardenService
{
    public const string DefaultGardenName = "Main garden";

    private readonly IGardenRepository _gardens;
    private readonly IGardenBedRepository _beds;
    private readonly IGardenBedCropRepository _bedCrops;
    private readonly IFarmAuthorizationService _authorization;

    public GardenService(
        IGardenRepository gardens,
        IGardenBedRepository beds,
        IGardenBedCropRepository bedCrops,
        IFarmAuthorizationService authorization)
    {
        _gardens = gardens;
        _beds = beds;
        _bedCrops = bedCrops;
        _authorization = authorization;
    }

    public async Task<GardenResult<Garden>> GetOrCreateForFarmAsync(int userId, int farmId)
    {
        if (!await _authorization.IsMemberAsync(userId, farmId))
        {
            return GardenResult<Garden>.Failed(GardenStatus.Forbidden);
        }

        var garden = await _gardens.GetByFarmIdAsync(farmId);
        if (garden is null)
        {
            garden = new Garden { FarmId = farmId, Name = DefaultGardenName };
            await _gardens.AddAsync(garden);
            await _gardens.SaveChangesAsync();
        }

        return GardenResult<Garden>.Succeeded(garden);
    }

    public async Task<GardenResult<IReadOnlyList<GardenBed>>> GetBedsAsync(int userId, int gardenId)
    {
        if (await AuthorizeAsync(userId, gardenId) is null)
        {
            return GardenResult<IReadOnlyList<GardenBed>>.Failed(GardenStatus.Forbidden);
        }

        return GardenResult<IReadOnlyList<GardenBed>>.Succeeded(await _beds.GetByGardenIdAsync(gardenId));
    }

    public async Task<GardenResult<GardenBed>> CreateBedAsync(int userId, int gardenId, GardenBedRequest request)
    {
        if (await AuthorizeAsync(userId, gardenId) is null)
        {
            return GardenResult<GardenBed>.Failed(GardenStatus.Forbidden);
        }

        var (valid, errors) = GardenBedValidator.Validate(request);
        if (valid is null)
        {
            return GardenResult<GardenBed>.Invalid(errors);
        }

        var bed = new GardenBed { GardenId = gardenId };
        Apply(bed, valid);
        await _beds.AddAsync(bed);
        await _beds.SaveChangesAsync();
        return GardenResult<GardenBed>.Succeeded(bed);
    }

    public async Task<GardenResult<GardenBed>> UpdateBedAsync(
        int userId, int gardenId, int bedId, GardenBedRequest request)
    {
        if (await AuthorizeAsync(userId, gardenId) is null)
        {
            return GardenResult<GardenBed>.Failed(GardenStatus.Forbidden);
        }

        var bed = await _beds.GetInGardenAsync(gardenId, bedId);
        if (bed is null)
        {
            return GardenResult<GardenBed>.Failed(GardenStatus.BedNotFound);
        }

        var (valid, errors) = GardenBedValidator.Validate(request);
        if (valid is null)
        {
            return GardenResult<GardenBed>.Invalid(errors);
        }

        Apply(bed, valid);
        bed.UpdatedAt = DateTime.UtcNow;
        await _beds.SaveChangesAsync();
        return GardenResult<GardenBed>.Succeeded(bed);
    }

    public async Task<GardenResult<GardenBed>> DeleteBedAsync(int userId, int gardenId, int bedId)
    {
        if (await AuthorizeAsync(userId, gardenId) is null)
        {
            return GardenResult<GardenBed>.Failed(GardenStatus.Forbidden);
        }

        var bed = await _beds.GetInGardenAsync(gardenId, bedId);
        if (bed is null)
        {
            return GardenResult<GardenBed>.Failed(GardenStatus.BedNotFound);
        }

        // No ON DELETE CASCADE: remove the crop links explicitly. Both deletes are staged on the same
        // DbContext and committed by one SaveChanges, i.e. one transaction (links first, then the bed).
        foreach (var link in await _bedCrops.GetByGardenBedIdAsync(bedId))
        {
            await _bedCrops.DeleteAsync(link);
        }

        await _beds.DeleteAsync(bed);
        await _beds.SaveChangesAsync();
        return GardenResult<GardenBed>.Succeeded(bed);
    }

    /// <summary>The garden if it exists and the user belongs to its farm; otherwise null.</summary>
    private async Task<Garden?> AuthorizeAsync(int userId, int gardenId)
    {
        var garden = await _gardens.GetByIdAsync(gardenId);
        if (garden is null || !await _authorization.IsMemberAsync(userId, garden.FarmId))
        {
            return null;
        }

        return garden;
    }

    private static void Apply(GardenBed bed, ValidBed valid)
    {
        bed.Name = valid.Name;
        bed.ShapeType = valid.ShapeType;
        bed.Geometry = valid.GeometryJson;
        bed.SunlightHours = valid.SunlightHours;
        bed.PositionX = valid.PositionX;
        bed.PositionY = valid.PositionY;
        bed.RotationDeg = valid.RotationDeg;
    }
}
