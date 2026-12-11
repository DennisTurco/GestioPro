using GestioPro.Common.Enums;

namespace GestioPro.Common.DTOs;

public record TicketResponseDTO(
    long Id,
    long CustomerId,
    Guid RequestingUserId,
    Guid? AssignedUserId,
    string Summary,
    string Description,
    string? Notes,
    string? ResolvingNotes,
    TicketStatus TicketStatus,
    TicketUrgency TicketUrgency,
    DateTimeOffset CreatedDate,
    DateTimeOffset? ResolutionDate,
    DateTimeOffset LastUpdateDate,
    decimal? TicketCostAmount,
    bool UnderContract,
    string CustomerName,
    string? CustomerCompanyName,
    string RequestingUserName,
    string? AssignedUserName
);
