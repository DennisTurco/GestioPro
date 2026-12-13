using GestioPro.Common.DTOs;

namespace GestioPro.Common.Interfaces;

public interface IInterventionService
{
    Task<List<InterventionResponseDTO>> GetAllAsync();
    Task<List<InterventionResponseDTO>> GetAllByCustomerIdAsync(long customerId);
    Task<InterventionResponseDTO?> GetByIdAsync(long id);
    Task<InterventionResponseDTO> CreateAsync(InterventionRequestDTO dto);
    Task<InterventionResponseDTO> UpdateNotesAsync(long id, string notes);
    Task<InterventionResponseDTO> CompleteAsync(long id);
}
