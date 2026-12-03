using System.Net;
using HomeSteadier.Models.Request.Users;
using HomeSteadier.Models.Response.Users;
using Homesteadier.Repository;
using Homesteadier.Tests.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Homesteadier.Tests;

public class UserPreferencesTests
{
    private const string Path = "/api/Users/Me/UnitSystem";

    private static async Task<ApiSession> SignedUpAsync()
    {
        var person = ApiSession.New(await SharedStack.GetAsync());
        Assert.Equal(HttpStatusCode.Created, (await person.SignUpAsync()).StatusCode);
        return person;
    }

    private static Task<HttpResponseMessage> SetAsync(ApiSession person, string unitSystem, bool anonymous = false) =>
        person.SendAsync(HttpMethod.Put, Path, new UpdateUnitSystemRequest { UnitSystem = unitSystem }, anonymous);

    private static async Task<string> UnitSystemOfAsync(ApiSession person)
    {
        var response = await person.GetAsync("/api/Auth/Me");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ApiSession.ReadAsync<UserResponse>(response)).UnitSystem;
    }

    [Fact]
    public async Task A_new_user_defaults_to_imperial()
    {
        var person = await SignedUpAsync();

        Assert.Equal("imperial", await UnitSystemOfAsync(person));
    }

    [Fact]
    public async Task An_update_is_read_back()
    {
        var person = await SignedUpAsync();

        var response = await SetAsync(person, "metric");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("metric", (await ApiSession.ReadAsync<UserResponse>(response)).UnitSystem);
        Assert.Equal("metric", await UnitSystemOfAsync(person));

        Assert.Equal(HttpStatusCode.OK, (await SetAsync(person, "imperial")).StatusCode);
        Assert.Equal("imperial", await UnitSystemOfAsync(person));
    }

    [Fact]
    public async Task One_users_update_does_not_change_another_users_preference()
    {
        var first = await SignedUpAsync();
        var second = await SignedUpAsync();

        Assert.Equal(HttpStatusCode.OK, (await SetAsync(first, "metric")).StatusCode);

        Assert.Equal("imperial", await UnitSystemOfAsync(second));
    }

    [Fact]
    public async Task An_unauthenticated_update_is_rejected_and_changes_nothing()
    {
        var person = await SignedUpAsync();

        var response = await SetAsync(person, "metric", anonymous: true);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("imperial", await UnitSystemOfAsync(person));
    }

    [Fact]
    public async Task A_deactivated_user_cannot_update()
    {
        var factory = await SharedStack.GetAsync();
        var person = await SignedUpAsync();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<HomesteadierDbContext>();
        Assert.Equal(1, await db.Users.Where(u => u.Email == person.Email)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.IsActive, false)));

        var response = await SetAsync(person, "metric");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("imperial", (await db.Users.AsNoTracking().SingleAsync(u => u.Email == person.Email)).UnitSystem);
    }

    [Theory]
    [InlineData("")]
    [InlineData("nautical")]
    [InlineData("Metric")]
    public async Task An_invalid_value_is_rejected_and_changes_nothing(string unitSystem)
    {
        var person = await SignedUpAsync();

        var response = await SetAsync(person, unitSystem);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("imperial", await UnitSystemOfAsync(person));
    }
}
