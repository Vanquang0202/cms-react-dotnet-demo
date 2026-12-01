using CategoryDemo.Api.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace CategoryDemo.Api.Data;

// DbContext là đầu mối EF Core dùng để truy vấn và ghi thay đổi vào SQLite.
public sealed class CategoryDbContext : IdentityDbContext<IdentityUser>
{
    // Options do Program.cs cấu hình, gồm SQLite provider và đường dẫn file database.
    public CategoryDbContext(DbContextOptions<CategoryDbContext> options) : base(options)
    {
    }

    // Controller dùng DbSet này để truy vấn và theo dõi thay đổi của danh mục.
    public DbSet<Category> Categories
    {
        get { return Set<Category>(); }
    }

    /// <summary>EF Core gọi để cấu hình cột và unique index của danh mục.</summary>
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // B1: Lấy cấu hình mapping của Entity Category.
        base.OnModelCreating(modelBuilder);
        // Migration thêm hai role cố định, không kèm tài khoản hoặc mật khẩu.
        modelBuilder.Entity<IdentityRole>().HasData(
            new IdentityRole { Id = "demo-user", Name = "User", NormalizedName = "USER", ConcurrencyStamp = "demo-user-role" },
            new IdentityRole { Id = "demo-admin", Name = "Admin", NormalizedName = "ADMIN", ConcurrencyStamp = "demo-admin-role" });
        var category = modelBuilder.Entity<Category>();
        category.Property(item => item.Code).HasMaxLength(100).UseCollation("NOCASE");
        // B2: Unique index chặn Code trùng. NOCASE ở trên bỏ qua khác biệt chữ hoa/thường ASCII.
        category.HasIndex(item => item.Code).IsUnique();
        // B3: Khai báo giới hạn độ dài trong mô hình EF Core. DTO kiểm tra độ dài khi nhận request.
        category.Property(item => item.Name).HasMaxLength(200);
        category.Property(item => item.Description).HasMaxLength(1000);
    }
}
