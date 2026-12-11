using System.Net;
using HomeSteadier.Models.Database;
using HomeSteadier.Models.Request.Garden;
using HomeSteadier.Models.Response.Garden;
using Homesteadier.Repository;
using Homesteadier.Tests.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Homesteadier.Tests;

public class GardenTests
{
    private sealed record Setup(ApiFactory Factory, ApiSession Owner, int FarmId, GardenResponse Garden);

    private static async Task<Setup> NewGardenAsync()
    {
        var factory = await SharedStack.GetAsync();
        var owner = ApiSession.New(factory);
        await owner.SignUpAsync();
        var farm = await FarmTests.CreateFarmAsync(owner);
        var garden = await ApiSession.ReadAsync<GardenResponse>(await owner.GetAsync($"/api/Garden/farm/{farm.Id}"));
        return new Setup(factory, owner, farm.Id, garden);
    }

    private static GardenBedRequest Rect(string name = "Bed") => new()
    {
        Name = name,
        ShapeType = "rectangle",
        Geometry = new GardenBedGeometry { Width = 1.2m, Length = 3m },
        SunlightHours = 6m,
        PositionX = 2m,
        PositionY = 4m,
        RotationDeg = 15m,
    };

    private static GardenBedRequest Poly(params (decimal X, decimal Y)[] pts) => new()
    {
        Name = "Poly",
        ShapeType = "polygon",
        Geometry = new GardenBedGeometry { Vertices = pts.Select(p => new GardenPoint { X = p.X, Y = p.Y }).ToList() },
        SunlightHours = 4m,
    };

    private static async Task<GardenBedResponse> CreateBedAsync(Setup s, GardenBedRequest request)
    {
        var response = await s.Owner.PostAsync($"/api/Garden/{s.Garden.Id}/beds", request);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ApiSession.ReadAsync<GardenBedResponse>(response);
    }

    private static async Task AssertInvalidAsync(Setup s, GardenBedRequest request, string field)
    {
        var response = await s.Owner.PostAsync($"/api/Garden/{s.Garden.Id}/beds", request);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains($"\"{field}\"", body, StringComparison.OrdinalIgnoreCase);
        // Nothing was stored.
        var beds = await ApiSession.ReadAsync<List<GardenBedResponse>>(await s.Owner.GetAsync($"/api/Garden/{s.Garden.Id}/beds"));
        Assert.Empty(beds);
    }

    [Fact]
    public async Task The_garden_is_created_on_first_request_and_is_the_same_afterwards()
    {
        var s = await NewGardenAsync();
        Assert.Equal("Main garden", s.Garden.Name);
        Assert.Equal(s.FarmId, s.Garden.FarmId);

        var again = await ApiSession.ReadAsync<GardenResponse>(await s.Owner.GetAsync($"/api/Garden/farm/{s.FarmId}"));
        Assert.Equal(s.Garden.Id, again.Id);
    }

    [Fact]
    public async Task Each_shape_can_be_created_listed_and_read_back_with_position_and_rotation()
    {
        var s = await NewGardenAsync();

        var rect = await CreateBedAsync(s, Rect());
        var circle = await CreateBedAsync(s, new GardenBedRequest
        {
            Name = "Round", ShapeType = "circle", Geometry = new GardenBedGeometry { Radius = 1.5m }, SunlightHours = 8m,
        });
        var poly = await CreateBedAsync(s, Poly((0, 0), (4, 0), (4, 3), (2, 5), (0, 3)));

        Assert.Equal(1.2m, rect.Geometry.Width);
        Assert.Equal(3m, rect.Geometry.Length);
        Assert.Equal(2m, rect.PositionX);
        Assert.Equal(4m, rect.PositionY);
        Assert.Equal(15m, rect.RotationDeg);
        Assert.Equal(6m, rect.SunlightHours);
        Assert.Equal(1.5m, circle.Geometry.Radius);
        Assert.Equal(5, poly.Geometry.Vertices!.Count);

        var beds = await ApiSession.ReadAsync<List<GardenBedResponse>>(await s.Owner.GetAsync($"/api/Garden/{s.Garden.Id}/beds"));
        Assert.Equal([rect.Id, circle.Id, poly.Id], beds.Select(b => b.Id).ToArray());
        Assert.Equal("polygon", beds[2].ShapeType);
        Assert.Equal(4m, beds[2].Geometry.Vertices![1].X);
    }

    [Fact]
    public async Task Updating_a_bed_changes_geometry_position_rotation_name_and_sunlight()
    {
        var s = await NewGardenAsync();
        var bed = await CreateBedAsync(s, Rect());

        var response = await s.Owner.SendAsync(HttpMethod.Put, $"/api/Garden/{s.Garden.Id}/beds/{bed.Id}", new GardenBedRequest
        {
            Name = "Renamed", ShapeType = "circle", Geometry = new GardenBedGeometry { Radius = 2m },
            SunlightHours = 10m, PositionX = -1m, PositionY = 7.5m, RotationDeg = 90m,
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var beds = await ApiSession.ReadAsync<List<GardenBedResponse>>(await s.Owner.GetAsync($"/api/Garden/{s.Garden.Id}/beds"));
        var updated = Assert.Single(beds);
        Assert.Equal("Renamed", updated.Name);
        Assert.Equal("circle", updated.ShapeType);
        Assert.Equal(2m, updated.Geometry.Radius);
        Assert.Null(updated.Geometry.Width);
        Assert.Equal(10m, updated.SunlightHours);
        Assert.Equal(-1m, updated.PositionX);
        Assert.Equal(7.5m, updated.PositionY);
        Assert.Equal(90m, updated.RotationDeg);
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(360, 0)]
    [InlineData(-90, 270)]
    [InlineData(725, 5)]
    [InlineData(-720, 0)]
    [InlineData(359.9996, 0)]
    public async Task Rotation_is_normalized_to_0_up_to_360(double given, double expected)
    {
        var s = await NewGardenAsync();
        var request = Rect();
        request.RotationDeg = (decimal)given;
        var bed = await CreateBedAsync(s, request);
        Assert.Equal((decimal)expected, bed.RotationDeg);
    }

    [Fact]
    public async Task Only_members_of_the_farm_can_use_its_garden_and_anonymous_callers_get_401()
    {
        var s = await NewGardenAsync();
        var bed = await CreateBedAsync(s, Rect());
        var outsider = ApiSession.New(s.Factory);
        await outsider.SignUpAsync();

        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.GetAsync($"/api/Garden/farm/{s.FarmId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.GetAsync($"/api/Garden/{s.Garden.Id}/beds")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.PostAsync($"/api/Garden/{s.Garden.Id}/beds", Rect())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.SendAsync(HttpMethod.Put, $"/api/Garden/{s.Garden.Id}/beds/{bed.Id}", Rect())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.SendAsync(HttpMethod.Delete, $"/api/Garden/{s.Garden.Id}/beds/{bed.Id}")).StatusCode);
        // An unknown garden is indistinguishable from someone else's.
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.GetAsync($"/api/Garden/{int.MaxValue}/beds")).StatusCode);
        // An outsider asking for a farm's garden must not create one either.
        var otherFarm = await FarmTests.CreateFarmAsync(s.Owner);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.GetAsync($"/api/Garden/farm/{otherFarm.Id}")).StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.GetAsync($"/api/Garden/farm/{s.FarmId}", anonymous: true)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.GetAsync($"/api/Garden/{s.Garden.Id}/beds", anonymous: true)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.PostAsync($"/api/Garden/{s.Garden.Id}/beds", Rect(), anonymous: true)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.SendAsync(HttpMethod.Delete, $"/api/Garden/{s.Garden.Id}/beds/{bed.Id}", anonymous: true)).StatusCode);

        // Nothing changed for the owner.
        var beds = await ApiSession.ReadAsync<List<GardenBedResponse>>(await s.Owner.GetAsync($"/api/Garden/{s.Garden.Id}/beds"));
        Assert.Equal(bed.Id, Assert.Single(beds).Id);
    }

    [Fact]
    public async Task A_plain_member_of_the_farm_can_read_and_edit_the_garden()
    {
        var s = await NewGardenAsync();
        var member = ApiSession.New(s.Factory);
        var userRole = await FarmMemberTests.RoleAsync(s.Owner, "User");
        await FarmMemberTests.AddMemberAsync(s.Owner, member, s.Factory, s.FarmId, userRole.Id);

        var created = await member.PostAsync($"/api/Garden/{s.Garden.Id}/beds", Rect("By member"));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var beds = await ApiSession.ReadAsync<List<GardenBedResponse>>(await member.GetAsync($"/api/Garden/{s.Garden.Id}/beds"));
        Assert.Equal("By member", Assert.Single(beds).Name);
    }

    [Fact]
    public async Task A_bed_id_from_another_garden_is_404()
    {
        var a = await NewGardenAsync();
        var b = await NewGardenAsync();
        var bedInB = await CreateBedAsync(b, Rect("In B"));

        // The caller owns garden A, but the bed lives in garden B.
        Assert.Equal(HttpStatusCode.NotFound,
            (await a.Owner.SendAsync(HttpMethod.Put, $"/api/Garden/{a.Garden.Id}/beds/{bedInB.Id}", Rect())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await a.Owner.SendAsync(HttpMethod.Delete, $"/api/Garden/{a.Garden.Id}/beds/{bedInB.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await a.Owner.SendAsync(HttpMethod.Delete, $"/api/Garden/{a.Garden.Id}/beds/{int.MaxValue}")).StatusCode);

        var beds = await ApiSession.ReadAsync<List<GardenBedResponse>>(await b.Owner.GetAsync($"/api/Garden/{b.Garden.Id}/beds"));
        Assert.Equal("In B", Assert.Single(beds).Name);
    }

    [Fact]
    public async Task Name_is_required()
    {
        var s = await NewGardenAsync();
        var request = Rect();
        request.Name = "   ";
        await AssertInvalidAsync(s, request, "name");
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(24.01)]
    public async Task Sunlight_hours_must_be_between_0_and_24(double hours)
    {
        var s = await NewGardenAsync();
        var request = Rect();
        request.SunlightHours = (decimal)hours;
        await AssertInvalidAsync(s, request, "sunlightHours");
    }

    [Fact]
    public async Task Sunlight_hours_of_0_and_24_are_accepted()
    {
        var s = await NewGardenAsync();
        var low = Rect(); low.SunlightHours = 0m;
        var high = Rect(); high.SunlightHours = 24m;
        await CreateBedAsync(s, low);
        await CreateBedAsync(s, high);
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(1, 0)]
    [InlineData(-2, 1)]
    [InlineData(100.01, 1)]
    public async Task Rectangle_dimensions_must_be_above_0_and_at_most_100_m(double width, double length)
    {
        var s = await NewGardenAsync();
        var request = Rect();
        request.Geometry = new GardenBedGeometry { Width = (decimal)width, Length = (decimal)length };
        await AssertInvalidAsync(s, request, width is 0 or < 0 or > 100 ? "geometry.width" : "geometry.length");
    }

    [Fact]
    public async Task A_rectangle_of_exactly_100_m_is_accepted()
    {
        var s = await NewGardenAsync();
        var request = Rect();
        request.Geometry = new GardenBedGeometry { Width = 100m, Length = 100m };
        await CreateBedAsync(s, request);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(100.5)]
    public async Task Circle_radius_must_be_above_0_and_at_most_100_m(double radius)
    {
        var s = await NewGardenAsync();
        await AssertInvalidAsync(s, new GardenBedRequest
        {
            Name = "C", ShapeType = "circle", Geometry = new GardenBedGeometry { Radius = (decimal)radius }, SunlightHours = 1m,
        }, "geometry.radius");
    }

    [Fact]
    public async Task A_polygon_needs_3_to_50_vertices()
    {
        var s = await NewGardenAsync();
        await AssertInvalidAsync(s, Poly((0, 0), (1, 0)), "geometry.vertices");
        await AssertInvalidAsync(s, new GardenBedRequest
        {
            Name = "P", ShapeType = "polygon", Geometry = new GardenBedGeometry(), SunlightHours = 1m,
        }, "geometry.vertices");

        // 51 points on a circle: simple, but one too many.
        var tooMany = Enumerable.Range(0, 51)
            .Select(i => ((decimal)Math.Round(10 * Math.Cos(i * 2 * Math.PI / 51), 3), (decimal)Math.Round(10 * Math.Sin(i * 2 * Math.PI / 51), 3)))
            .ToArray();
        await AssertInvalidAsync(s, Poly(tooMany), "geometry.vertices");

        // 50 is fine.
        var fifty = Enumerable.Range(0, 50)
            .Select(i => ((decimal)Math.Round(10 * Math.Cos(i * 2 * Math.PI / 50), 3), (decimal)Math.Round(10 * Math.Sin(i * 2 * Math.PI / 50), 3)))
            .ToArray();
        var bed = await CreateBedAsync(s, Poly(fifty));
        Assert.Equal(50, bed.Geometry.Vertices!.Count);
    }

    [Fact]
    public async Task A_polygon_must_not_intersect_itself()
    {
        var s = await NewGardenAsync();
        // Bow-tie.
        await AssertInvalidAsync(s, Poly((0, 0), (2, 2), (2, 0), (0, 2)), "geometry.vertices");
        // A vertex touching a non-adjacent edge.
        await AssertInvalidAsync(s, Poly((0, 0), (4, 0), (4, 4), (2, 0), (0, 4)), "geometry.vertices");
        // Three collinear points enclose nothing.
        await AssertInvalidAsync(s, Poly((0, 0), (1, 0), (2, 0)), "geometry.vertices");
        // A repeated vertex.
        await AssertInvalidAsync(s, Poly((0, 0), (0, 0), (2, 0), (1, 2)), "geometry.vertices");

        // A concave but simple polygon is fine.
        await CreateBedAsync(s, Poly((0, 0), (4, 0), (4, 4), (2, 1), (0, 4)));
    }

    [Fact]
    public async Task Geometry_must_match_the_shape_type()
    {
        var s = await NewGardenAsync();
        // Right shape type, missing fields.
        await AssertInvalidAsync(s, new GardenBedRequest
        {
            Name = "x", ShapeType = "rectangle", Geometry = new GardenBedGeometry { Radius = 1m }, SunlightHours = 1m,
        }, "geometry.width");
        await AssertInvalidAsync(s, new GardenBedRequest
        {
            Name = "x", ShapeType = "circle", Geometry = new GardenBedGeometry { Width = 1m, Length = 1m }, SunlightHours = 1m,
        }, "geometry.radius");
        // Extra fields from another shape.
        await AssertInvalidAsync(s, new GardenBedRequest
        {
            Name = "x", ShapeType = "circle", Geometry = new GardenBedGeometry { Radius = 1m, Width = 1m }, SunlightHours = 1m,
        }, "geometry");
        await AssertInvalidAsync(s, new GardenBedRequest
        {
            Name = "x", ShapeType = "polygon", Geometry = new GardenBedGeometry { Radius = 1m }, SunlightHours = 1m,
        }, "geometry.vertices");
        // Unknown shape.
        await AssertInvalidAsync(s, new GardenBedRequest
        {
            Name = "x", ShapeType = "hexagon", Geometry = new GardenBedGeometry { Radius = 1m }, SunlightHours = 1m,
        }, "shapeType");
    }

    [Fact]
    public async Task An_invalid_update_changes_nothing()
    {
        var s = await NewGardenAsync();
        var bed = await CreateBedAsync(s, Rect("Original"));
        var bad = Rect("Changed");
        bad.Geometry = new GardenBedGeometry { Width = -1m, Length = 1m };

        var response = await s.Owner.SendAsync(HttpMethod.Put, $"/api/Garden/{s.Garden.Id}/beds/{bed.Id}", bad);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var beds = await ApiSession.ReadAsync<List<GardenBedResponse>>(await s.Owner.GetAsync($"/api/Garden/{s.Garden.Id}/beds"));
        Assert.Equal("Original", Assert.Single(beds).Name);
    }

    [Fact]
    public async Task Deleting_a_bed_removes_its_crop_links_and_leaves_other_beds_alone()
    {
        var s = await NewGardenAsync();
        var bed = await CreateBedAsync(s, Rect("Doomed"));
        var other = await CreateBedAsync(s, Rect("Survivor"));

        using (var scope = s.Factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<HomesteadierDbContext>();
            var crop = new CropType { Name = $"Crop {Guid.NewGuid():N}", Genus = "G", Family = "F" };
            db.CropTypes.Add(crop);
            await db.SaveChangesAsync();
            db.GardenBedCrops.Add(new GardenBedCrop { GardenBedId = bed.Id, CropTypeId = crop.Id, ShapeType = "rectangle", Geometry = "{\"width\":1,\"length\":1,\"x\":0,\"y\":0}" });
            db.GardenBedCrops.Add(new GardenBedCrop { GardenBedId = other.Id, CropTypeId = crop.Id, ShapeType = "rectangle", Geometry = "{\"width\":1,\"length\":1,\"x\":0,\"y\":0}" });
            await db.SaveChangesAsync();
        }

        var response = await s.Owner.SendAsync(HttpMethod.Delete, $"/api/Garden/{s.Garden.Id}/beds/{bed.Id}");
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        using var check = s.Factory.Services.CreateScope();
        var verify = check.ServiceProvider.GetRequiredService<HomesteadierDbContext>();
        Assert.False(await verify.GardenBeds.AnyAsync(b => b.Id == bed.Id));
        Assert.False(await verify.GardenBedCrops.AnyAsync(c => c.GardenBedId == bed.Id));
        Assert.True(await verify.GardenBeds.AnyAsync(b => b.Id == other.Id));
        Assert.True(await verify.GardenBedCrops.AnyAsync(c => c.GardenBedId == other.Id));

        Assert.Equal(HttpStatusCode.NotFound,
            (await s.Owner.SendAsync(HttpMethod.Delete, $"/api/Garden/{s.Garden.Id}/beds/{bed.Id}")).StatusCode);
    }

    [Fact]
    public async Task The_database_refuses_to_delete_a_bed_that_still_has_crop_links()
    {
        var s = await NewGardenAsync();
        var bed = await CreateBedAsync(s, Rect());
        using var scope = s.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<HomesteadierDbContext>();
        var crop = new CropType { Name = $"Crop {Guid.NewGuid():N}", Genus = "G", Family = "F" };
        db.CropTypes.Add(crop);
        await db.SaveChangesAsync();
        db.GardenBedCrops.Add(new GardenBedCrop { GardenBedId = bed.Id, CropTypeId = crop.Id, ShapeType = "rectangle", Geometry = "{\"width\":1,\"length\":1,\"x\":0,\"y\":0}" });
        await db.SaveChangesAsync();

        // Raw SQL, so no EF cascade semantics are involved: the FK itself is RESTRICT.
        await Assert.ThrowsAnyAsync<Exception>(() =>
            db.Database.ExecuteSqlRawAsync("DELETE FROM garden_bed WHERE id = {0}", bed.Id));
    }
}
