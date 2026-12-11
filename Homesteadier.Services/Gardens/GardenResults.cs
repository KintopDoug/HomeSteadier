namespace Homesteadier.Services.Gardens;

public enum GardenStatus
{
    Success,

    /// <summary>
    /// The caller isn't a member of the garden's farm — or the garden/farm doesn't exist. One status for
    /// both so a caller can't probe which ids exist.
    /// </summary>
    Forbidden,

    /// <summary>The bed doesn't exist in this garden (it may belong to another garden).</summary>
    BedNotFound,

    /// <summary>The planting area doesn't exist in this bed (it may belong to another bed).</summary>
    PlantingNotFound,

    /// <summary>The request body failed validation; <see cref="GardenResult{T}.Errors"/> names the fields.</summary>
    Invalid,
}

public sealed class GardenResult<TValue> where TValue : class
{
    private readonly TValue? _value;

    private GardenResult(GardenStatus status, TValue? value, IReadOnlyDictionary<string, string[]>? errors)
    {
        Status = status;
        _value = value;
        Errors = errors ?? new Dictionary<string, string[]>();
    }

    public GardenStatus Status { get; }

    public IReadOnlyDictionary<string, string[]> Errors { get; }

    public TValue Value => _value
        ?? throw new InvalidOperationException(
            $"No value is available — the operation ended as {Status}. Check Status before reading Value.");

    public static GardenResult<TValue> Succeeded(TValue value) => new(GardenStatus.Success, value, null);

    public static GardenResult<TValue> Failed(GardenStatus status) => new(status, null, null);

    public static GardenResult<TValue> Invalid(IReadOnlyDictionary<string, string[]> errors) =>
        new(GardenStatus.Invalid, null, errors);
}
