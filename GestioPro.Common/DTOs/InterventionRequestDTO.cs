using System.ComponentModel.DataAnnotations;

namespace GestioPro.Common.DTOs;

public record InterventionRequestDTO
(
    long CustomerId,
    long? TicketId,
    Guid AssignedUserId,
    [MaxLength(1000)] string? Notes
);
