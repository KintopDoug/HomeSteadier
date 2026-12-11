using HomeSteadier.Models.Response.Crop;
using Homesteadier.Services.Crops;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Homesteadier.API.Controllers;

/// <summary>The crop catalogue, for any signed-in user.</summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public class CropController : ControllerBase
{
    private readonly ICropService _cropService;

    public CropController(ICropService cropService)
    {
        _cropService = cropService;
    }

    /// <summary>Search crops by name (case-insensitive; names starting with the text come first).</summary>
    [HttpGet]
    public async Task<ActionResult<List<CropTypeResponse>>> Search([FromQuery] string? search, [FromQuery] int limit = 20)
    {
        var crops = await _cropService.SearchAsync(search, limit);
        return Ok(crops.Select(CropTypeResponse.FromEntity).ToList());
    }
}
