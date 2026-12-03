using Homesteadier.API.Auth;
using HomeSteadier.Models.Request.Users;
using HomeSteadier.Models.Response.Users;
using Homesteadier.Services.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Homesteadier.API.Controllers;

/// <summary>
/// Settings of the signed-in user. The user is always taken from the token's <c>sub</c> claim, so no
/// request can target someone else.
/// </summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly IUserPreferencesService _preferencesService;

    public UsersController(IUserPreferencesService preferencesService)
    {
        _preferencesService = preferencesService;
    }

    [HttpPut("Me/UnitSystem")]
    public async Task<ActionResult<UserResponse>> UpdateUnitSystem(UpdateUnitSystemRequest request)
    {
        var userId = User.UserId();
        if (userId is null)
        {
            return Unauthorized();
        }

        var result = await _preferencesService.SetUnitSystemAsync(userId.Value, request.UnitSystem);

        return result.Status switch
        {
            UserPreferencesStatus.Success => Ok(UserResponse.FromEntity(result.User!)),
            UserPreferencesStatus.InvalidUnitSystem =>
                BadRequest(new { message = "Unit system must be \"imperial\" or \"metric\"." }),
            UserPreferencesStatus.Unauthenticated => Unauthorized(),
        };
    }
}
