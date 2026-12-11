using HomeSteadier.Models.Request.Garden;

namespace Homesteadier.Services.Gardens;

/// <summary>A bed request that passed validation, with rotation normalized and geometry serialized.</summary>
internal sealed record ValidBed(
    string Name,
    string ShapeType,
    string GeometryJson,
    decimal SunlightHours,
    decimal PositionX,
    decimal PositionY,
    decimal RotationDeg);

/// <summary>All the rules for a bed request. Lengths are metres.</summary>
internal static class GardenBedValidator
{
    public const decimal MaxDimension = 100m;
    public const int MinVertices = 3;
    public const int MaxVertices = 50;

    /// <summary>Beds may be placed anywhere within this distance of the garden origin (fits the NUMERIC column).</summary>
    public const decimal MaxPosition = 100_000m;

    public const string Rectangle = "rectangle";
    public const string Circle = "circle";
    public const string Polygon = "polygon";

    public static (ValidBed? Bed, Dictionary<string, string[]> Errors) Validate(GardenBedRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        void Add(string field, string message) =>
            errors[field] = errors.TryGetValue(field, out var existing) ? [.. existing, message] : [message];

        var name = (request.Name ?? string.Empty).Trim();
        if (name.Length == 0)
        {
            Add("name", "Name is required.");
        }
        else if (name.Length > 255)
        {
            Add("name", "Name must be 255 characters or fewer.");
        }

        if (request.SunlightHours < 0m || request.SunlightHours > 24m)
        {
            Add("sunlightHours", "Sunlight hours must be between 0 and 24.");
        }

        if (Math.Abs(request.PositionX) > MaxPosition)
        {
            Add("positionX", $"Position must be within {MaxPosition} m of the origin.");
        }

        if (Math.Abs(request.PositionY) > MaxPosition)
        {
            Add("positionY", $"Position must be within {MaxPosition} m of the origin.");
        }

        var rotation = Math.Abs(request.RotationDeg) > 1_000_000m ? 0m : NormalizeRotation(request.RotationDeg);
        if (Math.Abs(request.RotationDeg) > 1_000_000m)
        {
            Add("rotationDeg", "Rotation is out of range.");
        }

        var shape = request.ShapeType?.Trim().ToLowerInvariant() ?? string.Empty;
        var geometry = request.Geometry ?? new GardenBedGeometry();
        switch (shape)
        {
            case Rectangle:
                RequireDimension(geometry.Width, "geometry.width", Add);
                RequireDimension(geometry.Length, "geometry.length", Add);
                if (geometry.Radius is not null || geometry.Vertices is not null)
                {
                    Add("geometry", "A rectangle takes only width and length.");
                }
                break;
            case Circle:
                RequireDimension(geometry.Radius, "geometry.radius", Add);
                if (geometry.Width is not null || geometry.Length is not null || geometry.Vertices is not null)
                {
                    Add("geometry", "A circle takes only a radius.");
                }
                break;
            case Polygon:
                ValidatePolygon(geometry, Add);
                if (geometry.Width is not null || geometry.Length is not null || geometry.Radius is not null)
                {
                    Add("geometry", "A polygon takes only vertices.");
                }
                break;
            default:
                Add("shapeType", "Shape type must be \"rectangle\", \"circle\" or \"polygon\".");
                break;
        }

        if (errors.Count > 0)
        {
            return (null, errors);
        }

        var json = HomeSteadier.Models.Response.Garden.GardenBedResponse.SerializeGeometry(geometry);
        return (new ValidBed(name, shape, json, request.SunlightHours, request.PositionX, request.PositionY, rotation), errors);
    }

    /// <summary>Maps any angle into [0, 360), after rounding to the column's 3 decimals.</summary>
    public static decimal NormalizeRotation(decimal degrees)
    {
        var rounded = Math.Round(degrees, 3);
        var normalized = rounded % 360m;
        if (normalized < 0m)
        {
            normalized += 360m;
        }
        return normalized;
    }

    private static void RequireDimension(decimal? value, string field, Action<string, string> add)
    {
        if (value is null)
        {
            add(field, "This value is required.");
        }
        else if (value <= 0m || value > MaxDimension)
        {
            add(field, $"Must be greater than 0 and at most {MaxDimension} m.");
        }
    }

    private static void ValidatePolygon(GardenBedGeometry geometry, Action<string, string> add)
    {
        var vertices = geometry.Vertices;
        if (vertices is null || vertices.Count < MinVertices || vertices.Count > MaxVertices)
        {
            add("geometry.vertices", $"A polygon needs {MinVertices} to {MaxVertices} vertices.");
            return;
        }

        if (vertices.Any(v => v is null))
        {
            add("geometry.vertices", "Vertices must not be null.");
            return;
        }

        if (vertices.Any(v => Math.Abs(v.X) > MaxDimension || Math.Abs(v.Y) > MaxDimension))
        {
            add("geometry.vertices", $"Vertex coordinates must be within {MaxDimension} m of the bed origin.");
            return;
        }

        if (SelfIntersects(vertices))
        {
            add("geometry.vertices", "The polygon must not intersect itself.");
        }
    }

    internal static decimal Cross(GardenPoint o, GardenPoint a, GardenPoint b) =>
        (a.X - o.X) * (b.Y - o.Y) - (a.Y - o.Y) * (b.X - o.X);

    internal static bool OnSegment(GardenPoint a, GardenPoint b, GardenPoint p) =>
        Math.Min(a.X, b.X) <= p.X && p.X <= Math.Max(a.X, b.X)
        && Math.Min(a.Y, b.Y) <= p.Y && p.Y <= Math.Max(a.Y, b.Y);

    /// <summary>True when segments ab and cd share any point (touching and overlapping count).</summary>
    internal static bool SegmentsIntersect(GardenPoint a, GardenPoint b, GardenPoint c, GardenPoint d)
    {
        var d1 = Math.Sign(Cross(a, b, c));
        var d2 = Math.Sign(Cross(a, b, d));
        var d3 = Math.Sign(Cross(c, d, a));
        var d4 = Math.Sign(Cross(c, d, b));

        if (d1 * d2 < 0 && d3 * d4 < 0)
        {
            return true;
        }

        return (d1 == 0 && OnSegment(a, b, c))
            || (d2 == 0 && OnSegment(a, b, d))
            || (d3 == 0 && OnSegment(c, d, a))
            || (d4 == 0 && OnSegment(c, d, b));
    }

    /// <summary>
    /// A simple polygon's edges meet only at shared endpoints of consecutive edges. Non-consecutive edges
    /// must not touch at all; consecutive edges must not fold back over each other (or have zero length).
    /// </summary>
    internal static bool SelfIntersects(IReadOnlyList<GardenPoint> v)
    {
        var n = v.Count;
        for (var i = 0; i < n; i++)
        {
            var a = v[i];
            var b = v[(i + 1) % n];
            for (var j = i + 1; j < n; j++)
            {
                var c = v[j];
                var d = v[(j + 1) % n];
                var consecutive = j == i + 1 || (i == 0 && j == n - 1);
                if (consecutive)
                {
                    // Shared vertex s; far ends p and q must not lie in the same direction from s.
                    var (s, p, q) = j == i + 1 ? (b, a, d) : (a, b, c);
                    var cross = Cross(s, p, q);
                    var dot = (p.X - s.X) * (q.X - s.X) + (p.Y - s.Y) * (q.Y - s.Y);
                    if (cross == 0m && dot >= 0m)
                    {
                        return true;
                    }
                }
                else if (SegmentsIntersect(a, b, c, d))
                {
                    return true;
                }
            }
        }

        return false;
    }
}
