using GestioPro.Common;
using GestioPro.Common.DTOs;
using GestioPro.Common.Enums;
using GestioPro.Common.Exceptions;
using GestioPro.Common.Interfaces;
using GestioPro.Common.Models;
using GestioPro.Infrastructure.Data;
using GestioPro.Infrastructure.Extensions;
using Microsoft.EntityFrameworkCore;

namespace GestioPro.Infrastructure.Services;

public class TicketService(AppDbContext context, IAuditService auditService, INotificationService notificationService) : ITicketService
{
    public async Task<List<TicketResponseDTO>> GetAllAsync()
        => (await context.Tickets
            .Include(q => q.Customer)
            .Include(u => u.RequestingUser)
            .Include(u => u.AssignedUser)
            .AsNoTracking()
            .OrderByDescending(t => t.CreatedDate)
            .ToListAsync())
            .ConvertAll(MapToDto);

    public async Task<List<TicketResponseDTO>> GetAllByCustomerIdAsync(long customerId)
        => (await context.Tickets
            .Include(q => q.Customer)
            .Include(u => u.RequestingUser)
            .Include(u => u.AssignedUser)
            .AsNoTracking()
            .Where(t => t.CustomerId == customerId)
            .OrderByDescending(t => t.CreatedDate)
            .ToListAsync())
            .ConvertAll(MapToDto);

    public async Task<TicketResponseDTO?> GetByIdAsync(long id)
    {
        var ticket = await context.Tickets
            .Include(t => t.Customer)
            .Include(t => t.RequestingUser)
            .Include(u => u.AssignedUser)
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id);

        return ticket is null ? null : MapToDto(ticket);
    }

    public async Task<TicketResponseDTO> CreateAsync(TicketRequestDTO dto)
    {
        DateTimeOffset now = DateTimeOffset.UtcNow;

        // if the user is requesting a new ticket we check if he already opened 3 tickets in the last 24 hours
        var userRequesterRole = await context.Users.FirstOrDefaultAsync(u => u.Id == dto.RequestingUserId)
            ?? throw new UserException("Impossibile ottenere le informazioni dell'utente che ha creato il ticket");
        if (userRequesterRole.UserRole == UserRole.Customer)
        {
            var yesterday = DateTimeOffset.UtcNow.AddHours(-24);
            var todayTickets = await context.Tickets
                .CountAsync(t => t.RequestingUserId == dto.RequestingUserId && t.CreatedDate > yesterday);

            if (todayTickets >= 3)
                throw new ValidationException("Hai raggiunto il numero massimo di ticket che si possono aprire nelle ultime 24 ore");

            var customer = await context.Customers.FirstOrDefaultAsync(c => c.Id == dto.CustomerId);
            var customerFullName = customer?.Surname + " " + customer?.Name;
            await notificationService.CreateForAllManagerUsersAsync(NotificationMessages.NewTicketRequest(customerFullName, customer?.CompanyName, dto.Summary, DateOnly.FromDateTime(now.Date)));
        }

        var contract = await context.Contracts
            .Include(c => c.Quotation)
            .AsNoTracking()
            .Where(c => c.EndDate > DateOnly.FromDateTime(DateTimeOffset.UtcNow.Date))
            .FirstOrDefaultAsync(c => c.Quotation.CustomerId == dto.CustomerId);

        bool contractEnabled = contract is not null;

        if (dto.AssignedUserId is Guid assignedUserId)
            await EnsureAssignableAsync(assignedUserId);

        var ticket = new Ticket
        {
            CustomerId = dto.CustomerId,
            RequestingUserId = dto.RequestingUserId,
            AssignedUserId = dto.AssignedUserId,
            Summary = dto.Summary,
            Description = dto.Description,
            Notes = dto.Notes,
            ResolvingNotes = dto.ResolvingNotes,
            TicketStatus = dto.TicketStatus,
            TicketUrgency = dto.TicketUrgency,
            CreatedDate = now,
            LastUpdateDate = now,
            UnderContract = contractEnabled,
        };

        await context.AddAsync(ticket);
        await context.SaveChangesAsync();

        var ticketResponse = (await GetByIdAsync(ticket.Id))!;

        await auditService.LogAsync("Create", nameof(Ticket), ticket.Id.ToString(), newValues: ticketResponse);

        return ticketResponse;
    }

    public async Task<TicketResponseDTO> UpdateAsync(long id, TicketRequestDTO dto)
    {
        var ticket = await context.Tickets
            .Include(t => t.Customer)
            .Include(t => t.RequestingUser)
            .Include(u => u.AssignedUser)
            .FirstOrDefaultAsync(x => x.Id == id) ?? throw new EntityNotFoundException("Ticket non trovato");

        var oldValues = MapToDto(ticket);

        if (!dto.HasChanged(ticket, ToRequestDto)) return oldValues;

        if (dto.AssignedUserId is Guid assignedUserId && assignedUserId != ticket.AssignedUserId)
            await EnsureAssignableAsync(assignedUserId);

        DateTimeOffset now = DateTimeOffset.UtcNow;

        if (dto.TicketStatus != ticket.TicketStatus)
        {
            await SendNotificationToCustomerIfTicketIsNowCompleted(id, now, dto);
            // closing date follows the status, like in UpdateStatusAsync
            ticket.ResolutionDate = IsClosed(dto.TicketStatus) ? now : null;
        }

        ticket.CustomerId = dto.CustomerId;
        ticket.RequestingUserId = dto.RequestingUserId;
        ticket.AssignedUserId = dto.AssignedUserId;
        ticket.Summary = dto.Summary;
        ticket.Description = dto.Description;
        ticket.Notes = dto.Notes;
        ticket.ResolvingNotes = dto.ResolvingNotes;
        ticket.TicketStatus = dto.TicketStatus;
        ticket.TicketUrgency = dto.TicketUrgency;
        ticket.LastUpdateDate = now;
        ticket.UnderContract = dto.UnderContract;
        if (ticket.UnderContract)
            ticket.TicketCostAmount = null;
        else
            ticket.TicketCostAmount = dto.TicketCostAmount;

        await context.SaveChangesAsync();

        var newValues = (await GetByIdAsync(id))!;

        await auditService.LogAsync("Update", nameof(Ticket), ticket.Id.ToString(), oldValues, newValues);

        return newValues;
    }

    public async Task<TicketResponseDTO> UpdateStatusAsync(long id, TicketStatus TicketStatus)
    {
        var ticket = await context.Tickets
            .Include(t => t.Customer)
            .Include(t => t.RequestingUser)
            .Include(u => u.AssignedUser)
            .FirstOrDefaultAsync(x => x.Id == id) ?? throw new EntityNotFoundException("Ticket non trovato");

        var oldValues = MapToDto(ticket);

        var dto = new TicketRequestDTO
        (
            CustomerId: ticket.CustomerId,
            RequestingUserId: ticket.RequestingUserId,
            AssignedUserId: ticket.AssignedUserId,
            Summary: ticket.Summary,
            Description: ticket.Description,
            Notes: ticket.Notes,
            ResolvingNotes: ticket.ResolvingNotes,
            TicketStatus: TicketStatus,
            TicketUrgency: ticket.TicketUrgency,
            CreatedDate: ticket.CreatedDate,
            ResolutionDate: ticket.ResolutionDate,
            LastUpdateDate: ticket.LastUpdateDate,
            TicketCostAmount: ticket.TicketCostAmount,
            UnderContract: ticket.UnderContract
        );
        if (!dto.HasChanged(ticket, ToRequestDto)) return oldValues;

        DateTimeOffset now = DateTimeOffset.UtcNow;

        if (dto.TicketStatus != ticket.TicketStatus)
        {
            await SendNotificationToCustomerIfTicketIsNowCompleted(id, now, dto);
            // closing date follows the status, like in UpdateStatusAsync
            ticket.ResolutionDate = IsClosed(dto.TicketStatus) ? now : null;
        }

        ticket.LastUpdateDate = now;
        ticket.TicketStatus = TicketStatus;

        await context.SaveChangesAsync();

        var newValues = (await GetByIdAsync(id))!;

        await auditService.LogAsync("Update", nameof(Ticket), ticket.Id.ToString(), oldValues, newValues);

        return newValues;
    }

    // a ticket can only be handled by an active admin or operator, never by a customer
    private async Task EnsureAssignableAsync(Guid userId)
    {
        var assignee = await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new EntityNotFoundException("Utente da assegnare non trovato");
        if (assignee.UserRole == UserRole.Customer || assignee.IsDisabled)
            throw new ValidationException("Il ticket si può assegnare solo a un amministratore o un operatore attivo");
    }

    private async Task SendNotificationToCustomerIfTicketIsNowCompleted(long ticketId, DateTimeOffset now, TicketRequestDTO dto)
    {
        if (dto.TicketStatus != TicketStatus.DONE)
            return;
        var user = await context.Customers.FirstOrDefaultAsync(u => u.Id == dto.CustomerId && u.UserId != null);
        if (user?.UserId is Guid userId)
            await notificationService.CreateByUserIdAsync(NotificationMessages.TicketCompleted(ticketId, dto.Summary, DateOnly.FromDateTime(now.Date)), userId);
    }

    private static bool IsClosed(TicketStatus status)
        => status == TicketStatus.DONE || status == TicketStatus.REJECTED;

    private static TicketResponseDTO MapToDto(Ticket t)
        => new(
            Id: t.Id,
            CustomerId: t.CustomerId,
            RequestingUserId: t.RequestingUserId,
            AssignedUserId: t.AssignedUserId,
            Summary: t.Summary,
            Description: t.Description,
            Notes: t.Notes,
            ResolvingNotes: t.ResolvingNotes,
            TicketStatus: t.TicketStatus,
            TicketUrgency: t.TicketUrgency,
            CreatedDate: t.CreatedDate,
            ResolutionDate: t.ResolutionDate,
            LastUpdateDate: t.LastUpdateDate,
            TicketCostAmount: t.TicketCostAmount,
            UnderContract: t.UnderContract,
            CustomerName: $"{t.Customer.Name} {t.Customer.Surname}".Trim(),
            CustomerCompanyName: t.Customer.CompanyName,
            RequestingUserName: $"{t.RequestingUser.Name} {t.RequestingUser.Surname}".Trim(),
            AssignedUserName: t.AssignedUser is null ? null : $"{t.AssignedUser.Name} {t.AssignedUser.Surname}".Trim()
        );

    private static TicketRequestDTO ToRequestDto(Ticket q) => new(
        q.CustomerId, q.RequestingUserId, q.AssignedUserId, q.Summary,
        q.Description, q.Notes, q.ResolvingNotes,
        q.TicketStatus, q.TicketUrgency, q.CreatedDate, q.ResolutionDate,
        q.LastUpdateDate, q.TicketCostAmount, q.UnderContract);
}
