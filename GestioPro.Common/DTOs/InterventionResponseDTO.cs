using System.ComponentModel.DataAnnotations;

namespace GestioPro.Common.DTOs;

public record InterventionResponseDTO
(
    long Id,
    long CustomerId,
    long? TicketId,
    Guid AssignedUserId,
    string? Notes,
    DateTimeOffset StartDate,
    DateTimeOffset? EndDate,
    string CustomerName,
    string? CustomerCompanyName,
    string AssignedUserName,
    string? TicketSummary
);
