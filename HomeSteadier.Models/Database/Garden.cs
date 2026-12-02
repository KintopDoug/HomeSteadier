using System;
using System.Collections.Generic;

namespace HomeSteadier.Models.Database;

public partial class Garden
{
    public int Id { get; set; }

    public int FarmId { get; set; }

    public string Name { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Farm Farm { get; set; } = null!;

    public virtual ICollection<GardenBed> GardenBeds { get; set; } = new List<GardenBed>();
}
