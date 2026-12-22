using System.Net;
using HomeSteadier.Models.Request.Garden;
using HomeSteadier.Models.Response.Crop;
using HomeSteadier.Models.Response.Garden;
using Homesteadier.Repository;
using Homesteadier.Tests.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Homesteadier.Tests;

public class PlantingTests
{
    private sealed record Setup(ApiFactory Factory, ApiSession Owner, int FarmId, GardenResponse Garden, GardenBedResponse Bed)
    {
        public string Plantings => $"/api/Garden/{Garden.Id}/beds/{Bed.Id}/plantings";
    }

    private static async Task<Setup> NewBedAsync(GardenBedRequest? bed = null)
    {
        var factory = await SharedStack.GetAsync();
        var owner = ApiSession.New(factory);
        await owner.SignUpAsync();
        var farm = await FarmTests.CreateFarmAsync(owner);
        var garden = await ApiSession.ReadAsync<GardenResponse>(await owner.GetAsync($"/api/Garden/farm/{farm.Id}"));
        var created = await owner.PostAsync($"/api/Garden/{garden.Id}/beds", bed ?? new GardenBedRequest
        {
            Name = "Bed",
            ShapeType = "rectangle",
            Geometry = new GardenBedGeometry { Width = 2m, Length = 4m },
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        return new Setup(factory, owner, farm.Id, garden, await ApiSession.ReadAsync<GardenBedResponse>(created));
    }

    private static async Task<CropTypeResponse> TomatoAsync(ApiSession session)
    {
        var crops = await ApiSession.ReadAsync<List<CropTypeResponse>>(await session.GetAsync("/api/Crop?search=tomato"));
        return crops.First(c => c.Name == "Tomato");
    }

    private static PlantingAreaRequest RectArea(int cropId, decimal w = 0.5m, decimal l = 1m, decimal x = 0m, decimal y = 0m) => new()
    {
        CropTypeId = cropId,
        ShapeType = "rectangle",
        Geometry = new PlantingGeometry { Width = w, Length = l, X = x, Y = y },
    };

    private static PlantingAreaRequest PolyArea(int cropId, params (decimal X, decimal Y)[] pts) => new()
    {
        CropTypeId = cropId,
        ShapeType = "polygon",
        Geometry = new PlantingGeometry { Vertices = pts.Select(p => new GardenPoint { X = p.X, Y = p.Y }).ToList() },
    };

    private static async Task<List<GardenBedResponse>> BedsAsync(Setup s) =>
        await ApiSession.ReadAsync<List<GardenBedResponse>>(await s.Owner.GetAsync($"/api/Garden/{s.Garden.Id}/beds"));

    private static async Task AssertInvalidAsync(Setup s, PlantingAreaRequest request, string field, int expectedExisting = 0)
    {
        var response = await s.Owner.PostAsync(s.Plantings, request);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains($"\"{field}\"", await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(expectedExisting, Assert.Single(await BedsAsync(s)).Plantings.Count);
    }

    [Fact]
    public async Task Searching_returns_matches_with_prefix_matches_first_and_needs_a_token()
    {
        var factory = await SharedStack.GetAsync();
        var user = ApiSession.New(factory);
        await user.SignUpAsync();

        var response = await user.GetAsync("/api/Crop?search=tom");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var crops = await ApiSession.ReadAsync<List<CropTypeResponse>>(response);
        var tomato = Assert.Single(crops, c => c.Name == "Tomato");
        Assert.Equal("Solanum", tomato.Genus);
        Assert.Equal(24, tomato.SpacingInches);
        Assert.All(crops, c => Assert.Contains("tom", c.Name, StringComparison.OrdinalIgnoreCase));
        // Every name that starts with the text comes before every name that merely contains it.
        var firstContains = crops.FindIndex(c => !c.Name.StartsWith("tom", StringComparison.OrdinalIgnoreCase));
        if (firstContains >= 0)
        {
            Assert.DoesNotContain(crops.Skip(firstContains), c => c.Name.StartsWith("tom", StringComparison.OrdinalIgnoreCase));
        }

        // Case-insensitive, and the limit is honoured.
        Assert.Contains(await ApiSession.ReadAsync<List<CropTypeResponse>>(await user.GetAsync("/api/Crop?search=TOMATO")), c => c.Name == "Tomato");
        Assert.Single(await ApiSession.ReadAsync<List<CropTypeResponse>>(await user.GetAsync("/api/Crop?limit=1")));
        Assert.Empty(await ApiSession.ReadAsync<List<CropTypeResponse>>(await user.GetAsync("/api/Crop?search=zzzzqqq")));

        Assert.Equal(HttpStatusCode.Unauthorized, (await user.GetAsync("/api/Crop?search=tom", anonymous: true)).StatusCode);
    }

    [Fact]
    public async Task A_planting_can_be_created_updated_listed_with_the_bed_and_deleted()
    {
        var s = await NewBedAsync();
        var tomato = await TomatoAsync(s.Owner);

        var created = await s.Owner.PostAsync(s.Plantings, RectArea(tomato.Id, 0.5m, 1m, 0.25m, -0.5m));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var planting = await ApiSession.ReadAsync<PlantingAreaResponse>(created);
        Assert.Equal(s.Bed.Id, planting.GardenBedId);
        Assert.Equal("Tomato", planting.CropName);
        Assert.Equal(24, planting.SpacingInches);
        Assert.Equal(0.25m, planting.Geometry.X);
        Assert.Equal(-0.5m, planting.Geometry.Y);

        var listed = Assert.Single(await BedsAsync(s)).Plantings;
        Assert.Equal(planting.Id, Assert.Single(listed).Id);

        var triangle = PolyArea(tomato.Id, (-0.5m, -1m), (0.5m, -1m), (0m, 1m));
        var updated = await s.Owner.SendAsync(HttpMethod.Put, $"{s.Plantings}/{planting.Id}", triangle);
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var after = Assert.Single((await BedsAsync(s))[0].Plantings);
        Assert.Equal("polygon", after.ShapeType);
        Assert.Equal(3, after.Geometry.Vertices!.Count);

        Assert.Equal(HttpStatusCode.NoContent, (await s.Owner.SendAsync(HttpMethod.Delete, $"{s.Plantings}/{planting.Id}")).StatusCode);
        Assert.Empty((await BedsAsync(s))[0].Plantings);
    }

    [Fact]
    public async Task Updating_the_bed_response_still_includes_its_plantings()
    {
        var s = await NewBedAsync();
        var tomato = await TomatoAsync(s.Owner);
        Assert.Equal(HttpStatusCode.Created, (await s.Owner.PostAsync(s.Plantings, RectArea(tomato.Id))).StatusCode);

        var put = await s.Owner.SendAsync(HttpMethod.Put, $"/api/Garden/{s.Garden.Id}/beds/{s.Bed.Id}", new GardenBedRequest
        {
            Name = "Renamed",
            ShapeType = "rectangle",
            // Shrinking below the planting is allowed: the front end clips and warns.
            Geometry = new GardenBedGeometry { Width = 0.2m, Length = 0.2m },
        });
        Assert.Equal(HttpStatusCode.OK, put.StatusCode);
        Assert.Single((await ApiSession.ReadAsync<GardenBedResponse>(put)).Plantings);
    }

    [Fact]
    public async Task A_plain_member_can_plant_but_an_outsider_gets_403_and_anonymous_gets_401()
    {
        var s = await NewBedAsync();
        var tomato = await TomatoAsync(s.Owner);
        var planting = await ApiSession.ReadAsync<PlantingAreaResponse>(await s.Owner.PostAsync(s.Plantings, RectArea(tomato.Id)));

        var member = ApiSession.New(s.Factory);
        var userRole = await FarmMemberTests.RoleAsync(s.Owner, "User");
        await FarmMemberTests.AddMemberAsync(s.Owner, member, s.Factory, s.FarmId, userRole.Id);
        var byMember = await member.PostAsync(s.Plantings, RectArea(tomato.Id, 0.3m, 0.3m, 0.5m, 1m));
        Assert.Equal(HttpStatusCode.Created, byMember.StatusCode);
        var memberPlanting = await ApiSession.ReadAsync<PlantingAreaResponse>(byMember);
        Assert.Equal(HttpStatusCode.OK, (await member.SendAsync(HttpMethod.Put, $"{s.Plantings}/{memberPlanting.Id}", RectArea(tomato.Id, 0.4m, 0.4m))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await member.SendAsync(HttpMethod.Delete, $"{s.Plantings}/{memberPlanting.Id}")).StatusCode);

        var outsider = ApiSession.New(s.Factory);
        await outsider.SignUpAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.PostAsync(s.Plantings, RectArea(tomato.Id))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.SendAsync(HttpMethod.Put, $"{s.Plantings}/{planting.Id}", RectArea(tomato.Id))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await outsider.SendAsync(HttpMethod.Delete, $"{s.Plantings}/{planting.Id}")).StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.PostAsync(s.Plantings, RectArea(tomato.Id), anonymous: true)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.SendAsync(HttpMethod.Put, $"{s.Plantings}/{planting.Id}", RectArea(tomato.Id), anonymous: true)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.SendAsync(HttpMethod.Delete, $"{s.Plantings}/{planting.Id}", anonymous: true)).StatusCode);

        // The outsider changed nothing.
        Assert.Equal(planting.Id, Assert.Single(Assert.Single(await BedsAsync(s)).Plantings).Id);
    }

    [Fact]
    public async Task A_planting_id_from_another_bed_is_404()
    {
        var s = await NewBedAsync();
        var tomato = await TomatoAsync(s.Owner);
        var otherBed = await ApiSession.ReadAsync<GardenBedResponse>(await s.Owner.PostAsync($"/api/Garden/{s.Garden.Id}/beds", new GardenBedRequest
        {
            Name = "Other",
            ShapeType = "rectangle",
            Geometry = new GardenBedGeometry { Width = 2m, Length = 2m },
        }));
        var inOther = await ApiSession.ReadAsync<PlantingAreaResponse>(
            await s.Owner.PostAsync($"/api/Garden/{s.Garden.Id}/beds/{otherBed.Id}/plantings", RectArea(tomato.Id)));

        Assert.Equal(HttpStatusCode.NotFound, (await s.Owner.SendAsync(HttpMethod.Put, $"{s.Plantings}/{inOther.Id}", RectArea(tomato.Id))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await s.Owner.SendAsync(HttpMethod.Delete, $"{s.Plantings}/{inOther.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await s.Owner.SendAsync(HttpMethod.Delete, $"{s.Plantings}/{int.MaxValue}")).StatusCode);
        // A bed id that isn't in the garden is a 404 too.
        Assert.Equal(HttpStatusCode.NotFound, (await s.Owner.PostAsync($"/api/Garden/{s.Garden.Id}/beds/{int.MaxValue}/plantings", RectArea(tomato.Id))).StatusCode);

        var beds = await BedsAsync(s);
        Assert.Single(beds.Single(b => b.Id == otherBed.Id).Plantings);
    }

    [Fact]
    public async Task Geometry_outside_the_bed_is_400_for_every_bed_shape()
    {
        var s = await NewBedAsync();
        var tomato = await TomatoAsync(s.Owner);
        // The bed is 2 x 4 centred on the origin: x in [-1, 1], y in [-2, 2].
        await AssertInvalidAsync(s, RectArea(tomato.Id, 1m, 1m, 0.6m, 0m), "geometry");
        await AssertInvalidAsync(s, PolyArea(tomato.Id, (0m, 0m), (3m, 0m), (0m, 1m)), "geometry");
        // Exactly filling the bed is fine.
        Assert.Equal(HttpStatusCode.Created, (await s.Owner.PostAsync(s.Plantings, RectArea(tomato.Id, 2m, 4m))).StatusCode);

        var circle = await NewBedAsync(new GardenBedRequest
        {
            Name = "Round",
            ShapeType = "circle",
            Geometry = new GardenBedGeometry { Radius = 1m },
        });
        // The square's corners poke out of the circle even though its edges' midpoints are inside.
        await AssertInvalidAsync(circle, RectArea(tomato.Id, 1.6m, 1.6m), "geometry");
        Assert.Equal(HttpStatusCode.Created, (await circle.Owner.PostAsync(circle.Plantings, RectArea(tomato.Id, 1m, 1m))).StatusCode);

        // An L-shaped bed: a rectangle spanning the notch has all four corners inside but crosses the outline.
        var lShape = await NewBedAsync(new GardenBedRequest
        {
            Name = "L",
            ShapeType = "polygon",
            Geometry = new GardenBedGeometry
            {
                Vertices = new[] { (0m, 0m), (4m, 0m), (4m, 1m), (1m, 1m), (1m, 4m), (0m, 4m) }
                    .Select(p => new GardenPoint { X = p.Item1, Y = p.Item2 }).ToList(),
            },
        });
        await AssertInvalidAsync(lShape, PolyArea(tomato.Id, (0.5m, 0.5m), (3.5m, 0.5m), (3.5m, 3.5m), (0.5m, 3.5m)), "geometry");
        await AssertInvalidAsync(lShape, PolyArea(tomato.Id, (0.2m, 0.2m), (3.8m, 0.2m), (0.2m, 3.8m)), "geometry");
        Assert.Equal(HttpStatusCode.Created, (await lShape.Owner.PostAsync(lShape.Plantings, PolyArea(tomato.Id, (0.2m, 0.2m), (3.8m, 0.2m), (3.8m, 0.8m), (0.2m, 0.8m)))).StatusCode);
    }

    [Fact]
    public async Task A_filled_circle_bed_polygon_just_inside_the_rim_is_accepted_and_one_outside_is_not()
    {
        // The 48-corner polygon the client's "Fill bed" sends, its corners 2 micrometres inside the rim.
        var circle = await NewBedAsync(new GardenBedRequest
        {
            Name = "Round",
            ShapeType = "circle",
            Geometry = new GardenBedGeometry { Radius = 0.65m },
        });
        var tomato = await TomatoAsync(circle.Owner);
        var filled = await circle.Owner.PostAsync(circle.Plantings, PolyArea(tomato.Id, (0.649998m, 0.000000m), (0.644437m, 0.084842m), (0.627850m, 0.168232m), (0.600520m, 0.248743m), (0.562915m, 0.324999m), (0.515678m, 0.395694m), (0.459618m, 0.459618m), (0.395694m, 0.515678m), (0.324999m, 0.562915m), (0.248743m, 0.600520m), (0.168232m, 0.627850m), (0.084842m, 0.644437m), (0.000000m, 0.649998m), (-0.084842m, 0.644437m), (-0.168232m, 0.627850m), (-0.248743m, 0.600520m), (-0.324999m, 0.562915m), (-0.395694m, 0.515678m), (-0.459618m, 0.459618m), (-0.515678m, 0.395694m), (-0.562915m, 0.324999m), (-0.600520m, 0.248743m), (-0.627850m, 0.168232m), (-0.644437m, 0.084842m), (-0.649998m, 0.000000m), (-0.644437m, -0.084842m), (-0.627850m, -0.168232m), (-0.600520m, -0.248743m), (-0.562915m, -0.324999m), (-0.515678m, -0.395694m), (-0.459618m, -0.459618m), (-0.395694m, -0.515678m), (-0.324999m, -0.562915m), (-0.248743m, -0.600520m), (-0.168232m, -0.627850m), (-0.084842m, -0.644437m), (-0.000000m, -0.649998m), (0.084842m, -0.644437m), (0.168232m, -0.627850m), (0.248743m, -0.600520m), (0.324999m, -0.562915m), (0.395694m, -0.515678m), (0.459618m, -0.459618m), (0.515678m, -0.395694m), (0.562915m, -0.324999m), (0.600520m, -0.248743m), (0.627850m, -0.168232m), (0.644437m, -0.084842m)));
        Assert.Equal(HttpStatusCode.Created, filled.StatusCode);
        Assert.Single(Assert.Single(await BedsAsync(circle)).Plantings);

        // Denial: the same polygon pushed past the rim is refused.
        await AssertInvalidAsync(circle, PolyArea(tomato.Id, (0.65m, 0.000001m), (0m, 0.5m), (0m, 0m)), "geometry", expectedExisting: 1);
    }

    [Fact]
    public async Task An_area_flush_with_the_edge_of_a_rectangle_circle_or_polygon_bed_is_accepted_but_a_hair_outside_is_not()
    {
        // 30 in x 48 in: an odd number of 6 in steps wide, so the edge is not on the grid (#196).
        var rect = await NewBedAsync(new GardenBedRequest
        {
            Name = "Odd",
            ShapeType = "rectangle",
            Geometry = new GardenBedGeometry { Width = 0.762m, Length = 1.2192m },
        });
        var tomato = await TomatoAsync(rect.Owner);
        var full = await rect.Owner.PostAsync(rect.Plantings, RectArea(tomato.Id, 0.762m, 1.2192m));
        Assert.Equal(HttpStatusCode.Created, full.StatusCode);
        // Flush against the left edge only.
        Assert.Equal(HttpStatusCode.Created, (await rect.Owner.PostAsync(rect.Plantings, RectArea(tomato.Id, 0.3048m, 0.3048m, -0.2286m, 0.4572m))).StatusCode);
        await AssertInvalidAsync(rect, RectArea(tomato.Id, 0.762m, 1.2192m, 0.000001m), "geometry", expectedExisting: 2);

        var circle = await NewBedAsync(new GardenBedRequest
        {
            Name = "Round",
            ShapeType = "circle",
            Geometry = new GardenBedGeometry { Radius = 0.65m },
        });
        // Two points on the axes (exactly on the rim) and one just inside it, as the client computes them.
        var onRim = await circle.Owner.PostAsync(circle.Plantings, PolyArea(tomato.Id, (0.65m, 0m), (0.459619m, 0.459619m), (0m, 0.65m), (-0.2m, 0.1m)));
        Assert.Equal(HttpStatusCode.Created, onRim.StatusCode);
        await AssertInvalidAsync(circle, PolyArea(tomato.Id, (0.65m, 0.000001m), (0m, 0.5m), (0m, 0m)), "geometry", expectedExisting: 1);

        // A right triangle: (2, 1.5) lies exactly on the slanted edge from (4, 0) to (0, 3).
        var triangle = await NewBedAsync(new GardenBedRequest
        {
            Name = "Tri",
            ShapeType = "polygon",
            Geometry = new GardenBedGeometry
            {
                Vertices = new[] { (0m, 0m), (4m, 0m), (0m, 3m) }.Select(p => new GardenPoint { X = p.Item1, Y = p.Item2 }).ToList(),
            },
        });
        Assert.Equal(HttpStatusCode.Created, (await triangle.Owner.PostAsync(triangle.Plantings, PolyArea(tomato.Id, (0m, 0m), (4m, 0m), (2m, 1.5m)))).StatusCode);
        await AssertInvalidAsync(triangle, PolyArea(tomato.Id, (0m, 0m), (4m, 0m), (2.001m, 1.5m)), "geometry", expectedExisting: 1);
    }

    [Fact]
    public async Task Invalid_shapes_and_unknown_crops_are_400_naming_the_field()
    {
        var s = await NewBedAsync();
        var tomato = await TomatoAsync(s.Owner);

        await AssertInvalidAsync(s, RectArea(int.MaxValue), "cropTypeId");
        await AssertInvalidAsync(s, RectArea(0), "cropTypeId");
        await AssertInvalidAsync(s, PolyArea(tomato.Id, (-0.5m, -0.5m), (0.5m, 0.5m), (0.5m, -0.5m), (-0.5m, 0.5m)), "geometry.vertices");
        await AssertInvalidAsync(s, PolyArea(tomato.Id, (0m, 0m), (1m, 0m)), "geometry.vertices");
        await AssertInvalidAsync(s, PolyArea(tomato.Id, Enumerable.Range(0, 51).Select(i => (0m, 0m)).ToArray()), "geometry.vertices");
        await AssertInvalidAsync(s, PolyArea(tomato.Id, (0m, 0m), (0.5m, 0m), (1m, 0m)), "geometry.vertices");
        await AssertInvalidAsync(s, RectArea(tomato.Id, 0m, 1m), "geometry.width");
        await AssertInvalidAsync(s, RectArea(tomato.Id, 1m, -1m), "geometry.length");
        await AssertInvalidAsync(s, new PlantingAreaRequest { CropTypeId = tomato.Id, ShapeType = "circle", Geometry = new PlantingGeometry() }, "shapeType");
    }

    [Fact]
    public async Task Unknown_crop_on_update_is_400_and_leaves_the_planting_alone()
    {
        var s = await NewBedAsync();
        var tomato = await TomatoAsync(s.Owner);
        var planting = await ApiSession.ReadAsync<PlantingAreaResponse>(await s.Owner.PostAsync(s.Plantings, RectArea(tomato.Id)));

        var response = await s.Owner.SendAsync(HttpMethod.Put, $"{s.Plantings}/{planting.Id}", RectArea(int.MaxValue));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("cropTypeId", await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(tomato.Id, Assert.Single(Assert.Single(await BedsAsync(s)).Plantings).CropTypeId);
    }

    [Fact]
    public async Task Deleting_a_bed_removes_its_plantings()
    {
        var s = await NewBedAsync();
        var tomato = await TomatoAsync(s.Owner);
        var planting = await ApiSession.ReadAsync<PlantingAreaResponse>(await s.Owner.PostAsync(s.Plantings, RectArea(tomato.Id)));

        Assert.Equal(HttpStatusCode.NoContent, (await s.Owner.SendAsync(HttpMethod.Delete, $"/api/Garden/{s.Garden.Id}/beds/{s.Bed.Id}")).StatusCode);

        using var scope = s.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<HomesteadierDbContext>();
        Assert.False(await db.GardenBedCrops.AnyAsync(c => c.Id == planting.Id));
    }
}
