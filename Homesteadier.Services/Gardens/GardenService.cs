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

    Task<GardenResult<GardenBedCrop>> CreatePlantingAsync(int userId, int gardenId, int bedId, PlantingAreaRequest request);

    Task<GardenResult<GardenBedCrop>> UpdatePlantingAsync(
        int userId, int gardenId, int bedId, int plantingId, PlantingAreaRequest request);

    Task<GardenResult<GardenBedCrop>> DeletePlantingAsync(int userId, int gardenId, int bedId, int plantingId);
}

internal class GardenService : IGardenService
{
    public const string DefaultGardenName = "Main garden";

    private readonly IGardenRepository _gardens;
    private readonly IGardenBedRepository _beds;
    private readonly IGardenBedCropRepository _bedCrops;
    private readonly ICropTypeRepository _crops;
    private readonly IFarmAuthorizationService _authorization;

    public GardenService(
        IGardenRepository gardens,
        IGardenBedRepository beds,
        IGardenBedCropRepository bedCrops,
        ICropTypeRepository crops,
        IFarmAuthorizationService authorization)
    {
        _gardens = gardens;
        _beds = beds;
        _bedCrops = bedCrops;
        _crops = crops;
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

    public async Task<GardenResult<GardenBedCrop>> CreatePlantingAsync(
        int userId, int gardenId, int bedId, PlantingAreaRequest request)
    {
        var (bed, failure) = await AuthorizeBedAsync(userId, gardenId, bedId);
        if (bed is null)
        {
            return GardenResult<GardenBedCrop>.Failed(failure);
        }

        var checkedPlanting = await ValidateAsync(request, bed);
        if (checkedPlanting.Errors is not null)
        {
            return GardenResult<GardenBedCrop>.Invalid(checkedPlanting.Errors);
        }

        var planting = new GardenBedCrop { GardenBedId = bedId };
        Apply(planting, checkedPlanting.Valid!, checkedPlanting.Crop!);
        await _bedCrops.AddAsync(planting);
        await _bedCrops.SaveChangesAsync();
        return GardenResult<GardenBedCrop>.Succeeded(planting);
    }

    public async Task<GardenResult<GardenBedCrop>> UpdatePlantingAsync(
        int userId, int gardenId, int bedId, int plantingId, PlantingAreaRequest request)
    {
        var (bed, failure) = await AuthorizeBedAsync(userId, gardenId, bedId);
        if (bed is null)
        {
            return GardenResult<GardenBedCrop>.Failed(failure);
        }

        var planting = await _bedCrops.GetInBedAsync(bedId, plantingId);
        if (planting is null)
        {
            return GardenResult<GardenBedCrop>.Failed(GardenStatus.PlantingNotFound);
        }

        var checkedPlanting = await ValidateAsync(request, bed);
        if (checkedPlanting.Errors is not null)
        {
            return GardenResult<GardenBedCrop>.Invalid(checkedPlanting.Errors);
        }

        Apply(planting, checkedPlanting.Valid!, checkedPlanting.Crop!);
        planting.UpdatedAt = DateTime.UtcNow;
        await _bedCrops.SaveChangesAsync();
        return GardenResult<GardenBedCrop>.Succeeded(planting);
    }

    public async Task<GardenResult<GardenBedCrop>> DeletePlantingAsync(
        int userId, int gardenId, int bedId, int plantingId)
    {
        var (bed, failure) = await AuthorizeBedAsync(userId, gardenId, bedId);
        if (bed is null)
        {
            return GardenResult<GardenBedCrop>.Failed(failure);
        }

        var planting = await _bedCrops.GetInBedAsync(bedId, plantingId);
        if (planting is null)
        {
            return GardenResult<GardenBedCrop>.Failed(GardenStatus.PlantingNotFound);
        }

        await _bedCrops.DeleteAsync(planting);
        await _bedCrops.SaveChangesAsync();
        return GardenResult<GardenBedCrop>.Succeeded(planting);
    }

    private async Task<(GardenBed? Bed, GardenStatus Failure)> AuthorizeBedAsync(int userId, int gardenId, int bedId)
    {
        if (await AuthorizeAsync(userId, gardenId) is null)
        {
            return (null, GardenStatus.Forbidden);
        }

        var bed = await _beds.GetInGardenAsync(gardenId, bedId);
        return bed is null ? (null, GardenStatus.BedNotFound) : (bed, GardenStatus.Success);
    }

    private async Task<(ValidPlanting? Valid, CropType? Crop, Dictionary<string, string[]>? Errors)> ValidateAsync(
        PlantingAreaRequest request, GardenBed bed)
    {
        var (valid, errors) = PlantingAreaValidator.Validate(request, bed);
        var crop = await _crops.GetByIdAsync(request.CropTypeId);
        if (crop is null)
        {
            errors["cropTypeId"] = ["Crop not found."];
        }

        return errors.Count > 0 || valid is null ? (null, null, errors) : (valid, crop, null);
    }

    private static void Apply(GardenBedCrop planting, ValidPlanting valid, CropType crop)
    {
        planting.CropTypeId = crop.Id;
        planting.CropType = crop;
        planting.ShapeType = valid.ShapeType;
        planting.Geometry = valid.GeometryJson;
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
