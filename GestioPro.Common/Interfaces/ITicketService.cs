using GestioPro.Common.DTOs;
using GestioPro.Common.Enums;

namespace GestioPro.Common.Interfaces;

public interface ITicketService
{
    Task<List<TicketResponseDTO>> GetAllAsync();
    Task<List<TicketResponseDTO>> GetAllByCustomerIdAsync(long customerId);
    Task<TicketResponseDTO?> GetByIdAsync(long id);
    Task<TicketResponseDTO> CreateAsync(TicketRequestDTO dto);
    Task<TicketResponseDTO> UpdateAsync(long id, TicketRequestDTO dto);
    Task<TicketResponseDTO> UpdateStatusAsync(long id, TicketStatus TicketStatus);
}
