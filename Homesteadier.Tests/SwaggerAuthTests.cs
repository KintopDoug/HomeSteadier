using System.Net;
using System.Text.Json;
using Homesteadier.Tests.Infrastructure;
using Microsoft.AspNetCore.Hosting;

namespace Homesteadier.Tests;

public class SwaggerAuthTests
{
    private static readonly string[] DocumentationPaths =
        ["/swagger/index.html", "/swagger/v1/swagger.json", "/openapi/v1.json"];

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

    [Fact]
    public async Task Documentation_is_served_in_Development()
    {
        var factory = await SharedStack.GetAsync();
        using var client = factory.CreateClient();

        foreach (var path in DocumentationPaths)
        {
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(path)).StatusCode);
        }
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    public async Task Documentation_is_not_served_outside_Development(string environment)
    {
        var development = await SharedStack.GetAsync(); // also points configuration at the test database

        // Outside Development the API refuses to start without email settings. Nothing is sent: these
        // requests never reach a sender, and the Development factory replaces it with a capturing one.
        Environment.SetEnvironmentVariable("ACS_CONNECTION_STRING", "endpoint=https://tests.invalid/;accesskey=dGVzdA==");
        Environment.SetEnvironmentVariable("Email__SenderAddress", "tests@tests.invalid");

        using var factory = development.WithWebHostBuilder(builder => builder.UseEnvironment(environment));
        using var client = factory.CreateClient();

        foreach (var path in DocumentationPaths)
        {
            Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync(path)).StatusCode);
        }
    }
}
