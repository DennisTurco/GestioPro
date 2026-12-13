using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace GestioPro.Infrastructure.Services;

// TODO: fixhere
public abstract class PeriodicBackgroundService<Type>(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    ILogger<Type> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var intervalHours = configuration.GetValue<double?>("HeartBeat:IntervalMinutes") ?? 720;
        var interval = TimeSpan.FromMinutes(intervalHours);

        using var timer = new PeriodicTimer(interval);

        do
        {
            await OperationAsync(stoppingToken);
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    protected abstract Task OperationAsync(CancellationToken cancellationToken);
}
