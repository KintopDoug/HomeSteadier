using HomeSteadier.Models.Database;
using Homesteadier.Repository.Repositories;

namespace Homesteadier.Services.Users;

public enum UserPreferencesStatus
{
    Success,

    /// <summary>The value is not one of the supported unit systems.</summary>
    InvalidUnitSystem,

    /// <summary>The signed-in user no longer exists or has been deactivated.</summary>
    Unauthenticated,
}

/// <summary>Outcome of a preference change. <see cref="User"/> is set only on success.</summary>
public sealed record UserPreferencesResult(UserPreferencesStatus Status, User? User = null);

public interface IUserPreferencesService
{
    /// <summary>Saves the user's own unit system.</summary>
    Task<UserPreferencesResult> SetUnitSystemAsync(int userId, string unitSystem);
}

internal sealed class UserPreferencesService : IUserPreferencesService
{
    // Must match the ck_users_unit_system constraint.
    private static readonly string[] UnitSystems = ["imperial", "metric"];

    private readonly IUserRepository _userRepository;

    public UserPreferencesService(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<UserPreferencesResult> SetUnitSystemAsync(int userId, string unitSystem)
    {
        if (!UnitSystems.Contains(unitSystem, StringComparer.Ordinal))
        {
            return new(UserPreferencesStatus.InvalidUnitSystem);
        }

        if (!await _userRepository.SetUnitSystemAsync(userId, unitSystem))
        {
            return new(UserPreferencesStatus.Unauthenticated);
        }

        var user = await _userRepository.GetByIdAsync(userId);
        return user is null
            ? new(UserPreferencesStatus.Unauthenticated)
            : new(UserPreferencesStatus.Success, user);
    }
}
