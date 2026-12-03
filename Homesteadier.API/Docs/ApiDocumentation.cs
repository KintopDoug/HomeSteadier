using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.OpenApi;

namespace Homesteadier.API.Docs;

/// <summary>
/// The OpenAPI documents and Swagger UI. Development only: both methods do nothing in any other
/// environment, so a deployed API neither registers nor serves a description of itself.
/// </summary>
public static class ApiDocumentation
{
    private const string BearerScheme = "Bearer";

    public static void AddApiDocumentation(this WebApplicationBuilder builder)
    {
        if (!builder.Environment.IsDevelopment())
        {
            return;
        }

        // /openapi/v1.json, which the CLI's 'packages gen' reads.
        builder.Services.AddOpenApi(options =>
        {
            // Set OperationId to the controller action name (e.g. "Register", "GetAll") so
            // codegen can name generated client methods after the actual C# action rather
            // than guessing from the route.
            options.AddOperationTransformer((operation, context, _) =>
            {
                if (context.Description.ActionDescriptor is ControllerActionDescriptor action)
                {
                    operation.OperationId = action.ActionName;
                }

                return Task.CompletedTask;
            });
        });

        // /swagger/v1/swagger.json, which Swagger UI reads. It declares Bearer auth so
        // protected endpoints can be tried from the UI.
        builder.Services.AddSwaggerGen(options =>
        {
            options.AddSecurityDefinition(BearerScheme, new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                Description = "Paste the token returned by /api/Auth/Login (no \"Bearer \" prefix).",
            });

            // The reference needs the host document: without it the requirement serializes as {}
            // and Swagger UI never sends the Authorization header.
            options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference(BearerScheme, document)] = [],
            });
        });
    }

    public static void UseApiDocumentation(this WebApplication app)
    {
        if (!app.Environment.IsDevelopment())
        {
            return;
        }

        app.MapOpenApi();
        app.UseSwagger();
        app.UseSwaggerUI(options =>
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "Homesteadier API v1"));
    }
}
