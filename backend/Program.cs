using System.Threading.RateLimiting;
using CategoryDemo.Api.Data;
using CategoryDemo.Api.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var databasePath = Path.Combine(builder.Environment.ContentRootPath, "categories.db");
var connection = builder.Configuration.GetConnectionString("Default")
    ?? new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder { DataSource = databasePath }.ToString();
builder.Services.AddDbContext<CategoryDbContext>(options => options.UseSqlite(connection));

// AddCors đăng ký quy tắc cho trình duyệt. Khác port là khác origin dù cùng hostname.
// Development và Production đọc khóa riêng để origin localhost không lọt vào cấu hình deploy.
var isDevelopment = builder.Environment.IsDevelopment();
var originsKey = isDevelopment ? "Cors:DevelopmentOrigins" : "Cors:ProductionOrigins";
var origins = builder.Configuration.GetSection(originsKey).Get<string[]>() ?? Array.Empty<string>();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    // So khớp scheme, hostname và port. Cho phép gửi các header và method của API.
    .WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

builder.Services.AddIdentity<IdentityUser, IdentityRole>(options =>
{
    options.User.RequireUniqueEmail = true;
    options.Password.RequiredLength = 10;
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
}).AddEntityFrameworkStores<CategoryDbContext>();

var securePolicy = isDevelopment ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
var sameSite = isDevelopment ? SameSiteMode.Lax : SameSiteMode.None;
builder.Services.ConfigureApplicationCookie(options =>
{
    // Cookie chứa vé Identity đã được Data Protection bảo vệ. JavaScript không đọc được cookie.
    options.Cookie.Name = "CategoryDemo.Session";
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = securePolicy;
    options.Cookie.SameSite = sameSite;
    options.ExpireTimeSpan = TimeSpan.FromHours(2);
    options.SlidingExpiration = false;
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };
});
// Identity đối chiếu security stamp mỗi request để phiên cũ hết hiệu lực khi đăng xuất.
builder.Services.Configure<SecurityStampValidatorOptions>(options =>
    options.ValidationInterval = TimeSpan.Zero);

builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-CSRF-TOKEN";
    options.Cookie.Name = "CategoryDemo.Csrf";
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = securePolicy;
    options.Cookie.SameSite = sameSite;
});
// AddControllersWithViews đăng ký bộ lọc kiểm tra CSRF của MVC cho các action API.
builder.Services.AddControllersWithViews(options => options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute()));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("account", context =>
    {
        // Tách bộ đếm theo IP và endpoint cho đăng ký và đăng nhập.
        var key = $"{context.Connection.RemoteIpAddress}:{context.GetEndpoint()?.DisplayName}";
        return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 8,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        });
    });
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();
if (args.Contains("--provision-admin"))
{
    using var scope = app.Services.CreateScope();
    await AdminProvisioning.CreateAsync(scope.ServiceProvider, builder.Configuration);
    return;
}

if (isDevelopment)
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseRouting();
// CORS xử lý preflight trước xác thực. Chính sách CORS không kiểm tra người dùng hay vai trò.
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
