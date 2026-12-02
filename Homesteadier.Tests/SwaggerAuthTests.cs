using System.Text.Json;
using Homesteadier.Tests.Infrastructure;

namespace Homesteadier.Tests;

public class SwaggerAuthTests
{
    // Swagger UI only sends the pasted token if the requirement names the scheme. An unresolved reference
    // serializes as an empty object, which still shows the Authorize button but sends no header.
    [Fact]
    public async Task Swagger_document_requires_the_Bearer_scheme()
    {
        var factory = await SharedStack.GetAsync();
        using var client = factory.CreateClient();

        using var document = JsonDocument.Parse(await client.GetStringAsync("/swagger/v1/swagger.json"));

        var requirement = Assert.Single(document.RootElement.GetProperty("security").EnumerateArray());
        Assert.True(requirement.TryGetProperty("Bearer", out _), $"Security requirement was {requirement}");
    }
}
