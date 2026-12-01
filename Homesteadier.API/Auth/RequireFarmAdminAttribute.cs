using Homesteadier.Services.Farms;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Homesteadier.API.Auth;

/// <summary>
/// Allows the request only when the caller is an Admin of the farm named by the <c>farmId</c> route
/// value. Everything else is 403: not a member, a member without the Admin role, a farm that
/// doesn't exist (so callers can't probe which ids exist), and a route with no usable
/// <c>farmId</c> (fails closed).
///
/// An authorization filter, so it runs before model binding and validation: a non-admin who sends
/// an invalid body gets 403, not the 400 that [ApiController] would otherwise produce first.
/// The check itself lives in <see cref="IFarmAuthorizationService"/>.
/// </summary>
[AttributeUsage(AttributeTargets.Method | AttributeTargets.Class)]
public sealed class RequireFarmAdminAttribute : Attribute, IAsyncAuthorizationFilter
{
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var userId = context.HttpContext.User.UserId();
        if (userId is null)
        {
            context.Result = new UnauthorizedResult();
            return;
        }

        if (!context.RouteData.Values.TryGetValue("farmId", out var raw)
            || !int.TryParse(Convert.ToString(raw, System.Globalization.CultureInfo.InvariantCulture), out var farmId))
        {
            context.Result = new ForbidResult();
            return;
        }

        var authorization = context.HttpContext.RequestServices.GetRequiredService<IFarmAuthorizationService>();
        if (!await authorization.IsAdminAsync(userId.Value, farmId))
        {
            context.Result = new ForbidResult();
        }
    }
}
