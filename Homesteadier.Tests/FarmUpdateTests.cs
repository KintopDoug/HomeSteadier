using System.Net;
using HomeSteadier.Models.Request.Farm;
using HomeSteadier.Models.Response.Farm;
using Homesteadier.Tests.Infrastructure;

namespace Homesteadier.Tests;

public class FarmUpdateTests
{
    private static UpdateFarmRequest ValidUpdate() => new()
    {
        Name = $"Renamed Farm {Guid.NewGuid():N}",
        AddressLine = "12 Orchard Lane",
        City = "Lancaster",
        State = "PA",
        PostalCode = "17601",
        Country = "USA",
        Latitude = 40.037875m,
        Longitude = -76.305514m,
    };

    private static async Task<FarmResponse> ReadFarmAsync(ApiSession viewer, int farmId)
    {
        var farms = await ApiSession.ReadAsync<List<FarmResponse>>(await viewer.GetAsync("/api/Farm"));
        return farms.Single(f => f.Id == farmId);
    }

    [Fact]
    public async Task An_admin_can_update_the_farm_and_the_change_is_persisted()
    {
        var factory = await SharedStack.GetAsync();
        var admin = ApiSession.New(factory);
        await admin.SignUpAsync();
        var farm = await FarmTests.CreateFarmAsync(admin);
        var update = ValidUpdate();

        var response = await admin.SendAsync(HttpMethod.Put, $"/api/Farm/{farm.Id}", update);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var returned = await ApiSession.ReadAsync<FarmResponse>(response);
        Assert.Equal(farm.Id, returned.Id);
        Assert.Equal(update.Name, returned.Name);
        Assert.Equal("Admin", returned.RoleName);

        var stored = await ReadFarmAsync(admin, farm.Id);
        Assert.Equal(update.Name, stored.Name);
        Assert.Equal(update.AddressLine, stored.AddressLine);
        Assert.Equal(update.City, stored.City);
        Assert.Equal(update.State, stored.State);
        Assert.Equal(update.PostalCode, stored.PostalCode);
        Assert.Equal(update.Country, stored.Country);
        Assert.Equal(update.Latitude, stored.Latitude);
        Assert.Equal(update.Longitude, stored.Longitude);
        Assert.Equal(farm.CreatedAt, stored.CreatedAt);
        Assert.True(stored.UpdatedAt > farm.UpdatedAt, "updated_at should move forward on an update");

        // Every field is replaced, so omitting an optional one clears it.
        update.AddressLine = null;
        Assert.Equal(HttpStatusCode.OK, (await admin.SendAsync(HttpMethod.Put, $"/api/Farm/{farm.Id}", update)).StatusCode);
        Assert.Null((await ReadFarmAsync(admin, farm.Id)).AddressLine);
    }

    [Fact]
    public async Task Members_without_the_admin_role_outsiders_and_anonymous_callers_cannot_update()
    {
        var factory = await SharedStack.GetAsync();
        var admin = ApiSession.New(factory);
        await admin.SignUpAsync();
        var farm = await FarmTests.CreateFarmAsync(admin);

        var member = ApiSession.New(factory);
        var userRole = await FarmMemberTests.RoleAsync(admin, "User");
        await FarmMemberTests.AddMemberAsync(admin, member, factory, farm.Id, userRole.Id);

        var outsider = ApiSession.New(factory);
        await outsider.SignUpAsync();

        Assert.Equal(HttpStatusCode.Forbidden,
            (await member.SendAsync(HttpMethod.Put, $"/api/Farm/{farm.Id}", ValidUpdate())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await outsider.SendAsync(HttpMethod.Put, $"/api/Farm/{farm.Id}", ValidUpdate())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await admin.SendAsync(HttpMethod.Put, $"/api/Farm/{farm.Id}", ValidUpdate(), anonymous: true)).StatusCode);
        // An unknown farm id looks the same as someone else's farm.
        Assert.Equal(HttpStatusCode.Forbidden,
            (await admin.SendAsync(HttpMethod.Put, $"/api/Farm/{int.MaxValue}", ValidUpdate())).StatusCode);

        var stored = await ReadFarmAsync(admin, farm.Id);
        Assert.Equal(farm.Name, stored.Name);
        Assert.Equal(farm.Latitude, stored.Latitude);
        Assert.Equal(farm.UpdatedAt, stored.UpdatedAt);
    }

    [Fact]
    public async Task Invalid_updates_are_rejected_and_change_nothing()
    {
        var factory = await SharedStack.GetAsync();
        var admin = ApiSession.New(factory);
        await admin.SignUpAsync();
        var farm = await FarmTests.CreateFarmAsync(admin);
        var path = $"/api/Farm/{farm.Id}";

        var blankName = ValidUpdate();
        blankName.Name = "   ";
        var longName = ValidUpdate();
        longName.Name = new string('x', 256);
        var badLatitude = ValidUpdate();
        badLatitude.Latitude = 91m;
        // Just past the limit: an int-typed [Range] would round 90.4 to 90 and accept it.
        var fractionalBadLatitude = ValidUpdate();
        fractionalBadLatitude.Latitude = 90.4m;
        var badLongitude = ValidUpdate();
        badLongitude.Longitude = -181m;
        var longPostalCode = ValidUpdate();
        longPostalCode.PostalCode = new string('9', 21);

        foreach (var invalid in new[] { blankName, longName, badLatitude, fractionalBadLatitude, badLongitude, longPostalCode })
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await admin.SendAsync(HttpMethod.Put, path, invalid)).StatusCode);
        }

        // A missing coordinate must be a 400, not silently stored as 0.
        var missingLatitude = await admin.SendAsync(HttpMethod.Put, path, new { name = "No latitude", longitude = 1.5m });
        Assert.Equal(HttpStatusCode.BadRequest, missingLatitude.StatusCode);

        var stored = await ReadFarmAsync(admin, farm.Id);
        Assert.Equal(farm.Name, stored.Name);
        Assert.Equal(farm.Latitude, stored.Latitude);
        Assert.Equal(farm.UpdatedAt, stored.UpdatedAt);
    }
}
