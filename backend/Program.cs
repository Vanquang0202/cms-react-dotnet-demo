// Điểm khởi động của Web API, nơi đăng ký dependency và gắn các HTTP endpoint.
using CategoryDemo.Api.Data;
using Microsoft.EntityFrameworkCore;

// B1: Khởi tạo ứng dụng và xác định đường dẫn categories.db từ thư mục nội dung.
var builder = WebApplication.CreateBuilder(args);
var databasePath = Path.Combine(builder.Environment.ContentRootPath, "categories.db");

// B2: Đăng ký DbContext với SQLite để ASP.NET Core inject vào Controller.
builder.Services.AddDbContext<CategoryDbContext>(options =>
    options.UseSqlite(new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder
    {
        DataSource = databasePath
    }.ToString()));
// B3: Đăng ký Controller, Swagger và danh sách origin React được phép gọi API.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
        .AllowAnyHeader().AllowAnyMethod()));

// B4: Tạo ứng dụng. Chỉ mở Swagger trong môi trường Development.
var app = builder.Build();
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// B5: Áp dụng CORS, gắn endpoint từ Controller rồi bắt đầu nhận request.
app.UseCors();
app.MapControllers();
app.Run();
