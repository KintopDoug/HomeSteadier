namespace Homesteadier.Services.Farms;

/// <summary>Names of the rows in farm_role_types that the code depends on.</summary>
internal static class FarmRoles
{
    /// <summary>
    /// The role that may administer a farm. It's both what a farm's creator is granted and what an
    /// invitation can confer.
    /// </summary>
    public const string Admin = "Admin";
}
