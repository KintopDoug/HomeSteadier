using System;
using System.Collections.Generic;

namespace HomeSteadier.Models.Database;

public partial class GardenBed
{
    public int Id { get; set; }

    public string Name { get; set; } = null!;

    public decimal SunlightHours { get; set; }

    public int GardenId { get; set; }

    public string ShapeType { get; set; } = null!;

    public string Geometry { get; set; } = null!;

    public decimal PositionX { get; set; }

    public decimal PositionY { get; set; }

    public decimal RotationDeg { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Garden Garden { get; set; } = null!;

    public virtual ICollection<GardenBedCrop> GardenBedCrops { get; set; } = new List<GardenBedCrop>();
}
