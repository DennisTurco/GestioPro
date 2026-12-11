using GestioPro.Common.DTOs;

namespace GestioPro.Common.Interfaces;

public interface IPortalService
{
    Task<PortalDashboardDTO?> GetDashboardAsync(Guid userId);
    Task<bool> RequestContractAsync(Guid userId);
    Task<PortalTicketDTO?> CreateTicketAsync(Guid userId, PortalTicketRequestDTO dto);
}
