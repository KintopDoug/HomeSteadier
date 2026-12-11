using System;
using System.Collections.Generic;
using HomeSteadier.Models.Database;
using Microsoft.EntityFrameworkCore;

namespace Homesteadier.Repository;

public partial class HomesteadierDbContext : DbContext
{
    public HomesteadierDbContext(DbContextOptions<HomesteadierDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<CropType> CropTypes { get; set; }

    public virtual DbSet<Farm> Farms { get; set; }

    public virtual DbSet<FarmInvitation> FarmInvitations { get; set; }

    public virtual DbSet<FarmRoleType> FarmRoleTypes { get; set; }

    public virtual DbSet<Garden> Gardens { get; set; }

    public virtual DbSet<GardenBed> GardenBeds { get; set; }

    public virtual DbSet<GardenBedCrop> GardenBedCrops { get; set; }

    public virtual DbSet<PasswordResetToken> PasswordResetTokens { get; set; }

    public virtual DbSet<RefreshToken> RefreshTokens { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<UserFarm> UserFarms { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<CropType>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("crop_types_pkey");

            entity.ToTable("crop_types");

            entity.HasIndex(e => e.Name, "ix_crop_types_name").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Family)
                .HasMaxLength(100)
                .HasColumnName("family");
            entity.Property(e => e.Genus)
                .HasMaxLength(100)
                .HasColumnName("genus");
            entity.Property(e => e.Name)
                .HasMaxLength(100)
                .HasColumnName("name");
            entity.Property(e => e.SpacingInches).HasColumnName("spacing_inches");
            entity.Property(e => e.SunlightRequirementHours)
                .HasPrecision(6, 2)
                .HasColumnName("sunlight_requirement_hours");
        });

        modelBuilder.Entity<Farm>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("farms_pkey");

            entity.ToTable("farms");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.AddressLine)
                .HasMaxLength(255)
                .HasColumnName("address_line");
            entity.Property(e => e.City)
                .HasMaxLength(100)
                .HasColumnName("city");
            entity.Property(e => e.Country)
                .HasMaxLength(100)
                .HasColumnName("country");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.Latitude)
                .HasPrecision(9, 6)
                .HasColumnName("latitude");
            entity.Property(e => e.Longitude)
                .HasPrecision(9, 6)
                .HasColumnName("longitude");
            entity.Property(e => e.Name)
                .HasMaxLength(255)
                .HasColumnName("name");
            entity.Property(e => e.PostalCode)
                .HasMaxLength(20)
                .HasColumnName("postal_code");
            entity.Property(e => e.State)
                .HasMaxLength(100)
                .HasColumnName("state");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("updated_at");
        });

        modelBuilder.Entity<FarmInvitation>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("farm_invitations_pkey");

            entity.ToTable("farm_invitations");

            entity.HasIndex(e => new { e.FarmId, e.Email }, "ix_farm_invitations_farm_id_email");

            entity.HasIndex(e => e.TokenHash, "ix_farm_invitations_token_hash").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.AcceptedAt).HasColumnName("accepted_at");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.Email)
                .HasMaxLength(255)
                .HasColumnName("email");
            entity.Property(e => e.ExpiresAt).HasColumnName("expires_at");
            entity.Property(e => e.FarmId).HasColumnName("farm_id");
            entity.Property(e => e.FarmRoleTypeId).HasColumnName("farm_role_type_id");
            entity.Property(e => e.InvitedByUserId).HasColumnName("invited_by_user_id");
            entity.Property(e => e.TokenHash)
                .HasMaxLength(128)
                .HasColumnName("token_hash");

            entity.HasOne(d => d.Farm).WithMany(p => p.FarmInvitations)
                .HasForeignKey(d => d.FarmId)
                .HasConstraintName("farm_invitations_farm_id_fkey");

            entity.HasOne(d => d.FarmRoleType).WithMany(p => p.FarmInvitations)
                .HasForeignKey(d => d.FarmRoleTypeId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("farm_invitations_farm_role_type_id_fkey");

            entity.HasOne(d => d.InvitedByUser).WithMany(p => p.FarmInvitations)
                .HasForeignKey(d => d.InvitedByUserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("farm_invitations_invited_by_user_id_fkey");
        });

        modelBuilder.Entity<FarmRoleType>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("farm_role_types_pkey");

            entity.ToTable("farm_role_types");

            entity.HasIndex(e => e.Name, "ix_farm_role_types_name").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.Name)
                .HasMaxLength(50)
                .HasColumnName("name");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("updated_at");
        });

        modelBuilder.Entity<Garden>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("gardens_pkey");

            entity.ToTable("gardens");

            entity.HasIndex(e => e.FarmId, "ix_gardens_farm_id");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.FarmId).HasColumnName("farm_id");
            entity.Property(e => e.Name)
                .HasMaxLength(255)
                .HasColumnName("name");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Farm).WithMany(p => p.Gardens)
                .HasForeignKey(d => d.FarmId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("gardens_farm_id_fkey");
        });

        modelBuilder.Entity<GardenBed>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("garden_bed_pkey");

            entity.ToTable("garden_bed");

            entity.HasIndex(e => e.GardenId, "ix_garden_bed_garden_id");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.GardenId).HasColumnName("garden_id");
            entity.Property(e => e.Geometry)
                .HasColumnType("jsonb")
                .HasColumnName("geometry");
            entity.Property(e => e.Name)
                .HasMaxLength(255)
                .HasColumnName("name");
            entity.Property(e => e.PositionX)
                .HasPrecision(10, 3)
                .HasColumnName("position_x");
            entity.Property(e => e.PositionY)
                .HasPrecision(10, 3)
                .HasColumnName("position_y");
            entity.Property(e => e.RotationDeg)
                .HasPrecision(6, 3)
                .HasColumnName("rotation_deg");
            entity.Property(e => e.ShapeType)
                .HasMaxLength(20)
                .HasColumnName("shape_type");
            entity.Property(e => e.SunlightHours)
                .HasPrecision(6, 2)
                .HasColumnName("sunlight_hours");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Garden).WithMany(p => p.GardenBeds)
                .HasForeignKey(d => d.GardenId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("garden_bed_garden_id_fkey");
        });

        modelBuilder.Entity<GardenBedCrop>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("garden_bed_crops_pkey");

            entity.ToTable("garden_bed_crops");

            entity.HasIndex(e => e.CropTypeId, "ix_garden_bed_crops_crop_type_id");

            entity.HasIndex(e => e.GardenBedId, "ix_garden_bed_crops_garden_bed_id");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.CropTypeId).HasColumnName("crop_type_id");
            entity.Property(e => e.GardenBedId).HasColumnName("garden_bed_id");
            entity.Property(e => e.Geometry)
                .HasColumnType("jsonb")
                .HasColumnName("geometry");
            entity.Property(e => e.ShapeType)
                .HasMaxLength(20)
                .HasColumnName("shape_type");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.CropType).WithMany(p => p.GardenBedCrops)
                .HasForeignKey(d => d.CropTypeId)
                .HasConstraintName("garden_bed_crops_crop_type_id_fkey");

            entity.HasOne(d => d.GardenBed).WithMany(p => p.GardenBedCrops)
                .HasForeignKey(d => d.GardenBedId)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("garden_bed_crops_garden_bed_id_fkey");
        });

        modelBuilder.Entity<PasswordResetToken>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("password_reset_tokens_pkey");

            entity.ToTable("password_reset_tokens");

            entity.HasIndex(e => e.TokenHash, "ix_password_reset_tokens_token_hash").IsUnique();

            entity.HasIndex(e => e.UserId, "ix_password_reset_tokens_user_id");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.ConsumedAt).HasColumnName("consumed_at");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.ExpiresAt).HasColumnName("expires_at");
            entity.Property(e => e.TokenHash)
                .HasMaxLength(128)
                .HasColumnName("token_hash");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.User).WithMany(p => p.PasswordResetTokens)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("password_reset_tokens_user_id_fkey");
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("refresh_tokens_pkey");

            entity.ToTable("refresh_tokens");

            entity.HasIndex(e => e.TokenHash, "ix_refresh_tokens_token_hash").IsUnique();

            entity.HasIndex(e => e.UserId, "ix_refresh_tokens_user_id");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.ExpiresAt).HasColumnName("expires_at");
            entity.Property(e => e.ReplacedByHash)
                .HasMaxLength(128)
                .HasColumnName("replaced_by_hash");
            entity.Property(e => e.RevokedAt).HasColumnName("revoked_at");
            entity.Property(e => e.TokenHash)
                .HasMaxLength(128)
                .HasColumnName("token_hash");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.User).WithMany(p => p.RefreshTokens)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("refresh_tokens_user_id_fkey");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("users_pkey");

            entity.ToTable("users");

            entity.HasIndex(e => e.Email, "users_email_key").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("created_at");
            entity.Property(e => e.Email)
                .HasMaxLength(255)
                .HasColumnName("email");
            entity.Property(e => e.FirstName)
                .HasMaxLength(100)
                .HasColumnName("first_name");
            entity.Property(e => e.IsActive)
                .HasDefaultValue(true)
                .HasColumnName("is_active");
            entity.Property(e => e.LastName)
                .HasMaxLength(100)
                .HasColumnName("last_name");
            entity.Property(e => e.Password)
                .HasMaxLength(255)
                .HasColumnName("password");
            entity.Property(e => e.UnitSystem)
                .HasMaxLength(10)
                .HasDefaultValueSql("'imperial'::character varying")
                .HasColumnName("unit_system");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("updated_at");
        });

        modelBuilder.Entity<UserFarm>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("user_farms_pkey");

            entity.ToTable("user_farms");

            entity.HasIndex(e => e.FarmId, "ix_user_farms_farm_id");

            entity.HasIndex(e => e.UserId, "ix_user_farms_user_id");

            entity.HasIndex(e => new { e.UserId, e.FarmId }, "ix_user_farms_user_id_farm_id").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("created_at");
            entity.Property(e => e.FarmId).HasColumnName("farm_id");
            entity.Property(e => e.FarmRoleTypeId).HasColumnName("farm_role_type_id");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnName("updated_at");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.Farm).WithMany(p => p.UserFarms)
                .HasForeignKey(d => d.FarmId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("user_farms_farm_id_fkey");

            entity.HasOne(d => d.FarmRoleType).WithMany(p => p.UserFarms)
                .HasForeignKey(d => d.FarmRoleTypeId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("user_farms_farm_role_type_id_fkey");

            entity.HasOne(d => d.User).WithMany(p => p.UserFarms)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("user_farms_user_id_fkey");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
