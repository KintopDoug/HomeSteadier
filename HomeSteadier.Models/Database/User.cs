using System;
using System.Collections.Generic;

namespace HomeSteadier.Models.Database;

public partial class User
{
    public int Id { get; set; }

    public string Email { get; set; } = null!;

    public string Password { get; set; } = null!;

    public string FirstName { get; set; } = null!;

    public string LastName { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public bool IsActive { get; set; }

    public string UnitSystem { get; set; } = null!;

    public virtual ICollection<FarmInvitation> FarmInvitations { get; set; } = new List<FarmInvitation>();

    public virtual ICollection<PasswordResetToken> PasswordResetTokens { get; set; } = new List<PasswordResetToken>();

    public virtual ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();

    public virtual ICollection<UserFarm> UserFarms { get; set; } = new List<UserFarm>();
}
