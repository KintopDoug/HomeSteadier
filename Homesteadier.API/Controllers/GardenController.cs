using Homesteadier.API.Auth;
using HomeSteadier.Models.Request.Garden;
using HomeSteadier.Models.Response.Garden;
using Homesteadier.Services.Gardens;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Homesteadier.API.Controllers;

/// <summary>
/// A farm's garden and its beds, for every member of the farm. Non-members (and unknown ids) get 403;
/// a bed id from another garden gets 404.
/// </summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public class GardenController : ControllerBase
{
    private readonly IGardenService _gardenService;

    public GardenController(IGardenService gardenService)
    {
        _gardenService = gardenService;
    }

    /// <summary>The farm's garden; created on the first request.</summary>
    [HttpGet("farm/{farmId:int}")]
    public async Task<ActionResult<GardenResponse>> GetForFarm(int farmId)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _gardenService.GetOrCreateForFarmAsync(userId.Value, farmId);
        return result.Status == GardenStatus.Success ? Ok(GardenResponse.FromEntity(result.Value)) : Map(result);
    }

    [HttpGet("{gardenId:int}/beds")]
    public async Task<ActionResult<List<GardenBedResponse>>> GetBeds(int gardenId)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _gardenService.GetBedsAsync(userId.Value, gardenId);
        return result.Status == GardenStatus.Success
            ? Ok(result.Value.Select(GardenBedResponse.FromEntity).ToList())
            : Map(result);
    }

    [HttpPost("{gardenId:int}/beds")]
    public async Task<ActionResult<GardenBedResponse>> CreateBed(int gardenId, GardenBedRequest request)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _gardenService.CreateBedAsync(userId.Value, gardenId, request);
        return result.Status == GardenStatus.Success
            ? CreatedAtAction(nameof(GetBeds), new { gardenId }, GardenBedResponse.FromEntity(result.Value))
            : Map(result);
    }

    [HttpPut("{gardenId:int}/beds/{bedId:int}")]
    public async Task<ActionResult<GardenBedResponse>> UpdateBed(int gardenId, int bedId, GardenBedRequest request)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _gardenService.UpdateBedAsync(userId.Value, gardenId, bedId, request);
        return result.Status == GardenStatus.Success ? Ok(GardenBedResponse.FromEntity(result.Value)) : Map(result);
    }

    [HttpDelete("{gardenId:int}/beds/{bedId:int}")]
    public async Task<IActionResult> DeleteBed(int gardenId, int bedId)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _gardenService.DeleteBedAsync(userId.Value, gardenId, bedId);
        return result.Status == GardenStatus.Success ? NoContent() : Map(result);
    }

    [HttpPost("{gardenId:int}/beds/{bedId:int}/plantings")]
    public async Task<ActionResult<PlantingAreaResponse>> CreatePlanting(
        int gardenId, int bedId, PlantingAreaRequest request)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _gardenService.CreatePlantingAsync(userId.Value, gardenId, bedId, request);
        return result.Status == GardenStatus.Success
            ? CreatedAtAction(nameof(GetBeds), new { gardenId }, PlantingAreaResponse.FromEntity(result.Value))
            : Map(result);
    }

    [HttpPut("{gardenId:int}/beds/{bedId:int}/plantings/{plantingId:int}")]
    public async Task<ActionResult<PlantingAreaResponse>> UpdatePlanting(
        int gardenId, int bedId, int plantingId, PlantingAreaRequest request)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _gardenService.UpdatePlantingAsync(userId.Value, gardenId, bedId, plantingId, request);
        return result.Status == GardenStatus.Success ? Ok(PlantingAreaResponse.FromEntity(result.Value)) : Map(result);
    }

    [HttpDelete("{gardenId:int}/beds/{bedId:int}/plantings/{plantingId:int}")]
    public async Task<IActionResult> DeletePlanting(int gardenId, int bedId, int plantingId)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _gardenService.DeletePlantingAsync(userId.Value, gardenId, bedId, plantingId);
        return result.Status == GardenStatus.Success ? NoContent() : Map(result);
    }

    private ActionResult Map<T>(GardenResult<T> result) where T : class => result.Status switch
    {
        GardenStatus.Forbidden => Forbid(),
        GardenStatus.BedNotFound => NotFound(new { message = "Bed not found." }),
        GardenStatus.PlantingNotFound => NotFound(new { message = "Planting not found." }),
        GardenStatus.Invalid => ValidationProblem(new ValidationProblemDetails(
            result.Errors.ToDictionary(e => e.Key, e => e.Value))),
        _ => StatusCode(StatusCodes.Status500InternalServerError),
    };
}
