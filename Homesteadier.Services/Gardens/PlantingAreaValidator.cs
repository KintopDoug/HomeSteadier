using System.Text.Json;
using System.Text.Json.Serialization;
using HomeSteadier.Models.Database;
using HomeSteadier.Models.Request.Garden;
using HomeSteadier.Models.Response.Garden;

namespace Homesteadier.Services.Gardens;

/// <summary>A planting request that passed validation, with its geometry serialized.</summary>
internal sealed record ValidPlanting(int CropTypeId, string ShapeType, string GeometryJson);

/// <summary>
/// Rules for a planting area. Lengths are bed-local metres. The crop's existence is checked by the
/// service; this checks the shape and that it lies inside the bed.
/// </summary>
internal static class PlantingAreaValidator
{
    public const string Rectangle = "rectangle";
    public const string Polygon = "polygon";

    private static readonly JsonSerializerOptions BedJson = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public static (ValidPlanting? Planting, Dictionary<string, string[]> Errors) Validate(
        PlantingAreaRequest request, GardenBed bed)
    {
        var errors = new Dictionary<string, string[]>();
        void Add(string field, string message) =>
            errors[field] = errors.TryGetValue(field, out var existing) ? [.. existing, message] : [message];

        var shape = request.ShapeType?.Trim().ToLowerInvariant() ?? string.Empty;
        var geometry = request.Geometry ?? new PlantingGeometry();
        List<GardenPoint>? outline = null;
        PlantingGeometry normalized = new();

        switch (shape)
        {
            case Rectangle:
                if (geometry.Vertices is not null)
                {
                    Add("geometry", "A rectangle takes only width, length and its centre (x, y).");
                }
                var ok = Dimension(geometry.Width, "geometry.width", Add)
                    & Dimension(geometry.Length, "geometry.length", Add)
                    & Coordinate(geometry.X, "geometry.x", Add)
                    & Coordinate(geometry.Y, "geometry.y", Add);
                if (ok && errors.Count == 0)
                {
                    var (w, l, x, y) = (geometry.Width!.Value, geometry.Length!.Value, geometry.X!.Value, geometry.Y!.Value);
                    normalized = new PlantingGeometry { Width = w, Length = l, X = x, Y = y };
                    outline =
                    [
                        new() { X = x - w / 2, Y = y - l / 2 },
                        new() { X = x + w / 2, Y = y - l / 2 },
                        new() { X = x + w / 2, Y = y + l / 2 },
                        new() { X = x - w / 2, Y = y + l / 2 },
                    ];
                }
                break;
            case Polygon:
                if (geometry.Width is not null || geometry.Length is not null || geometry.X is not null || geometry.Y is not null)
                {
                    Add("geometry", "A polygon takes only vertices.");
                }
                outline = ValidatePolygon(geometry, Add);
                if (outline is not null)
                {
                    normalized = new PlantingGeometry { Vertices = outline };
                }
                break;
            default:
                Add("shapeType", "Shape type must be \"rectangle\" or \"polygon\".");
                break;
        }

        if (errors.Count == 0 && outline is not null && !InsideBed(outline, bed))
        {
            Add("geometry", "The planting area must lie inside the bed.");
        }

        if (errors.Count > 0)
        {
            return (null, errors);
        }

        return (new ValidPlanting(request.CropTypeId, shape, PlantingAreaResponse.SerializeGeometry(normalized)), errors);
    }

    private static bool Dimension(decimal? value, string field, Action<string, string> add)
    {
        if (value is null)
        {
            add(field, "This value is required.");
            return false;
        }

        if (value <= 0m || value > GardenBedValidator.MaxDimension)
        {
            add(field, $"Must be greater than 0 and at most {GardenBedValidator.MaxDimension} m.");
            return false;
        }

        return true;
    }

    private static bool Coordinate(decimal? value, string field, Action<string, string> add)
    {
        if (value is null)
        {
            add(field, "This value is required.");
            return false;
        }

        if (Math.Abs(value.Value) > GardenBedValidator.MaxDimension)
        {
            add(field, $"Must be within {GardenBedValidator.MaxDimension} m of the bed origin.");
            return false;
        }

        return true;
    }

    private static List<GardenPoint>? ValidatePolygon(PlantingGeometry geometry, Action<string, string> add)
    {
        var vertices = geometry.Vertices;
        if (vertices is null || vertices.Count < GardenBedValidator.MinVertices || vertices.Count > GardenBedValidator.MaxVertices)
        {
            add("geometry.vertices", $"A polygon needs {GardenBedValidator.MinVertices} to {GardenBedValidator.MaxVertices} vertices.");
            return null;
        }

        if (vertices.Any(v => v is null))
        {
            add("geometry.vertices", "Vertices must not be null.");
            return null;
        }

        if (vertices.Any(v => Math.Abs(v.X) > GardenBedValidator.MaxDimension || Math.Abs(v.Y) > GardenBedValidator.MaxDimension))
        {
            add("geometry.vertices", $"Vertex coordinates must be within {GardenBedValidator.MaxDimension} m of the bed origin.");
            return null;
        }

        if (GardenBedValidator.SelfIntersects(vertices))
        {
            add("geometry.vertices", "The polygon must not intersect itself.");
            return null;
        }

        if (SignedArea(vertices) == 0m)
        {
            add("geometry.vertices", "The polygon must have a size greater than 0.");
            return null;
        }

        return vertices;
    }

    private static decimal SignedArea(IReadOnlyList<GardenPoint> v)
    {
        var sum = 0m;
        for (var i = 0; i < v.Count; i++)
        {
            var a = v[i];
            var b = v[(i + 1) % v.Count];
            sum += a.X * b.Y - b.X * a.Y;
        }
        return sum / 2m;
    }

    /// <summary>True when every vertex and every edge of <paramref name="area"/> lies within the bed's shape.</summary>
    internal static bool InsideBed(IReadOnlyList<GardenPoint> area, GardenBed bed)
    {
        var g = System.Text.Json.JsonSerializer.Deserialize<GardenBedGeometry>(bed.Geometry, BedJson) ?? new();
        switch (bed.ShapeType)
        {
            case GardenBedValidator.Rectangle:
                var hw = (g.Width ?? 0m) / 2;
                var hl = (g.Length ?? 0m) / 2;
                return area.All(p => Math.Abs(p.X) <= hw && Math.Abs(p.Y) <= hl);
            case GardenBedValidator.Circle:
                var r2 = (g.Radius ?? 0m) * (g.Radius ?? 0m);
                return area.All(p => p.X * p.X + p.Y * p.Y <= r2);
            case GardenBedValidator.Polygon:
                var outline = g.Vertices;
                if (outline is null || outline.Count < 3)
                {
                    return false;
                }

                for (var i = 0; i < area.Count; i++)
                {
                    var a = area[i];
                    var b = area[(i + 1) % area.Count];
                    var mid = new GardenPoint { X = (a.X + b.X) / 2, Y = (a.Y + b.Y) / 2 };
                    if (!PointInPolygon(a, outline) || !PointInPolygon(mid, outline))
                    {
                        return false;
                    }

                    for (var j = 0; j < outline.Count; j++)
                    {
                        if (ProperlyCross(a, b, outline[j], outline[(j + 1) % outline.Count]))
                        {
                            return false;
                        }
                    }
                }

                return true;
            default:
                return false;
        }
    }

    /// <summary>True when the segments cross at a single interior point (touching does not count).</summary>
    private static bool ProperlyCross(GardenPoint a, GardenPoint b, GardenPoint c, GardenPoint d) =>
        Math.Sign(GardenBedValidator.Cross(a, b, c)) * Math.Sign(GardenBedValidator.Cross(a, b, d)) < 0
        && Math.Sign(GardenBedValidator.Cross(c, d, a)) * Math.Sign(GardenBedValidator.Cross(c, d, b)) < 0;

    /// <summary>Inside or on the boundary.</summary>
    private static bool PointInPolygon(GardenPoint p, IReadOnlyList<GardenPoint> poly)
    {
        var inside = false;
        for (int i = 0, j = poly.Count - 1; i < poly.Count; j = i++)
        {
            var a = poly[i];
            var b = poly[j];
            if (GardenBedValidator.Cross(a, b, p) == 0m && GardenBedValidator.OnSegment(a, b, p))
            {
                return true;
            }

            if ((a.Y > p.Y) != (b.Y > p.Y) && p.X < (b.X - a.X) * (p.Y - a.Y) / (b.Y - a.Y) + a.X)
            {
                inside = !inside;
            }
        }

        return inside;
    }
}
