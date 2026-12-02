namespace HomeSteadier.Models.Request.Garden;

/// <summary>A point in bed-local coordinates, in metres.</summary>
public class GardenPoint
{
    public decimal X { get; set; }

    public decimal Y { get; set; }
}

/// <summary>
/// A bed's shape in bed-local coordinates, in metres. Only the fields for the bed's shape type are
/// used: rectangle → width + length; circle → radius; polygon → vertices.
/// </summary>
public class GardenBedGeometry
{
    public decimal? Width { get; set; }

    public decimal? Length { get; set; }

    public decimal? Radius { get; set; }

    public List<GardenPoint>? Vertices { get; set; }
}
