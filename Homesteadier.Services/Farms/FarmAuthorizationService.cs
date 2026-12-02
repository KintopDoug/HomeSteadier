using Homesteadier.Repository.Repositories;

namespace Homesteadier.Services.Farms;

/// <summary>The single answer to "may this user administer this farm?".</summary>
public interface IFarmAuthorizationService
{
    /// <summary>
    /// True only when the user is a member of the farm with the Admin role. A non-member, a member
    /// with another role and a farm that doesn't exist all return false, so callers can't tell them apart.
    /// </summary>
    Task<bool> IsAdminAsync(int userId, int farmId);

    /// <summary>True when the user is a member of the farm with any role.</summary>
    Task<bool> IsMemberAsync(int userId, int farmId);
}

internal class FarmAuthorizationService : IFarmAuthorizationService
{
    private readonly IUserFarmRepository _userFarmRepository;

    public FarmAuthorizationService(IUserFarmRepository userFarmRepository)
    {
        _userFarmRepository = userFarmRepository;
    }

    public async Task<bool> IsAdminAsync(int userId, int farmId)
    {
        var membership = await _userFarmRepository.GetByUserAndFarmAsync(userId, farmId);
        return membership is not null && membership.FarmRoleType.Name == FarmRoles.Admin;
    }

    public async Task<bool> IsMemberAsync(int userId, int farmId)
    {
        return await _userFarmRepository.GetByUserAndFarmAsync(userId, farmId) is not null;
    }
}
