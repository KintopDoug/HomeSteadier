using System.Net;
using System.Security.Claims;
using HomeSteadier.Models.Request.Farm;
using Homesteadier.API.Auth;
using Homesteadier.Services.Farms;
using Homesteadier.Tests.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Homesteadier.Tests;

public class RequireFarmAdminTests
{
    [Fact]
    public async Task A_non_admin_sending_an_invalid_body_gets_403_before_validation_and_nothing_changes()
    {
        var factory = await SharedStack.GetAsync();
        var admin = ApiSession.New(factory);
        await admin.SignUpAsync();
        var farm = await FarmTests.CreateFarmAsync(admin);
        var member = ApiSession.New(factory);
        var userRole = await FarmMemberTests.RoleAsync(admin, "User");
        await FarmMemberTests.AddMemberAsync(admin, member, factory, farm.Id, userRole.Id);

        // Blank name and out-of-range latitude would be a 400 for an admin.
        var invalid = new UpdateFarmRequest { Name = " ", Latitude = 500m, Longitude = 0m };
        Assert.Equal(HttpStatusCode.Forbidden,
            (await member.SendAsync(HttpMethod.Put, $"/api/Farm/{farm.Id}", invalid)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await member.SendAsync(HttpMethod.Put, $"/api/Farm/{farm.Id}/members/1", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest,
            (await admin.SendAsync(HttpMethod.Put, $"/api/Farm/{farm.Id}", invalid)).StatusCode);
    }

    [Fact]
    public async Task Unknown_farm_ids_are_403_on_every_admin_endpoint_for_a_signed_in_caller()
    {
        var factory = await SharedStack.GetAsync();
        var caller = ApiSession.New(factory);
        await caller.SignUpAsync();
        var missing = int.MaxValue;

        Assert.Equal(HttpStatusCode.Forbidden, (await caller.GetAsync($"/api/Farm/{missing}/members")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await caller.SendAsync(HttpMethod.Delete, $"/api/Farm/{missing}/members/1")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await caller.SendAsync(HttpMethod.Put, $"/api/Farm/{missing}/members/1",
            new UpdateFarmMemberRoleRequest { FarmRoleTypeId = 1 })).StatusCode);
    }

    private sealed class FakeAuthorization(bool isAdmin) : IFarmAuthorizationService
    {
        public Task<bool> IsAdminAsync(int userId, int farmId) => Task.FromResult(isAdmin);

        public Task<bool> IsMemberAsync(int userId, int farmId) => Task.FromResult(isAdmin);
    }

    private static AuthorizationFilterContext ContextFor(object? farmId, bool signedIn, bool isAdmin)
    {
        var services = new ServiceCollection().AddSingleton<IFarmAuthorizationService>(new FakeAuthorization(isAdmin));
        var http = new DefaultHttpContext { RequestServices = services.BuildServiceProvider() };
        if (signedIn)
        {
            http.User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", "7")], "test"));
        }
        var route = new RouteData();
        if (farmId is not null)
        {
            route.Values["farmId"] = farmId;
        }
        return new AuthorizationFilterContext(new ActionContext(http, route, new ActionDescriptor()), []);
    }

    [Fact]
    public async Task The_filter_fails_closed_without_a_usable_farmId_and_allows_only_an_admin()
    {
        var filter = new RequireFarmAdminAttribute();

        var noFarmId = ContextFor(null, signedIn: true, isAdmin: true);
        await filter.OnAuthorizationAsync(noFarmId);
        Assert.IsType<ForbidResult>(noFarmId.Result);

        var junkFarmId = ContextFor("abc", signedIn: true, isAdmin: true);
        await filter.OnAuthorizationAsync(junkFarmId);
        Assert.IsType<ForbidResult>(junkFarmId.Result);

        var anonymous = ContextFor("3", signedIn: false, isAdmin: true);
        await filter.OnAuthorizationAsync(anonymous);
        Assert.IsType<UnauthorizedResult>(anonymous.Result);

        var notAdmin = ContextFor("3", signedIn: true, isAdmin: false);
        await filter.OnAuthorizationAsync(notAdmin);
        Assert.IsType<ForbidResult>(notAdmin.Result);

        var admin = ContextFor("3", signedIn: true, isAdmin: true);
        await filter.OnAuthorizationAsync(admin);
        Assert.Null(admin.Result);
    }
}
