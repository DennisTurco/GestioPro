using GestioPro.Common.DTOs;
using GestioPro.Common.Enums;
using GestioPro.Common.Exceptions;
using GestioPro.Common.Interfaces;
using GestioPro.Common.Models;
using GestioPro.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace GestioPro.Infrastructure.Services;

public class InterventionService(AppDbContext context, IAuditService auditService) : IInterventionService
{
    public async Task<List<InterventionResponseDTO>> GetAllAsync()
        => (await context.Interventions
            .Include(i => i.Customer)
            .Include(i => i.Ticket)
            .Include(i => i.AssignedUser)
            .AsNoTracking()
            .OrderByDescending(i => i.StartDate)
            .ToListAsync())
            .ConvertAll(MapToDto);

    public async Task<List<InterventionResponseDTO>> GetAllByCustomerIdAsync(long customerId)
        => (await context.Interventions
            .Include(i => i.Customer)
            .Include(i => i.Ticket)
            .Include(i => i.AssignedUser)
            .AsNoTracking()
            .Where(i => i.CustomerId == customerId)
            .OrderByDescending(i => i.StartDate)
            .ToListAsync())
            .ConvertAll(MapToDto);

    public async Task<InterventionResponseDTO?> GetByIdAsync(long id)
    {
        var intervention = await context.Interventions
            .Include(i => i.Customer)
            .Include(i => i.Ticket)
            .Include(i => i.AssignedUser)
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id);

        return intervention is null ? null : MapToDto(intervention);
    }

    public async Task<InterventionResponseDTO> CreateAsync(InterventionRequestDTO dto)
    {
        await ThrowIfIsInvalid(dto);

        var intervention = new Intervention
        {
            CustomerId = dto.CustomerId,
            AssignedUserId = dto.AssignedUserId,
            TicketId = dto.TicketId,
            Notes = dto.Notes,
            StartDate = DateTimeOffset.UtcNow,
        };

        await context.AddAsync(intervention);
        await context.SaveChangesAsync();

        var response = (await GetByIdAsync(intervention.Id))!;

        await auditService.LogAsync("Create", nameof(Intervention), intervention.Id.ToString(), newValues: response);

        return response;
    }

    public async Task<InterventionResponseDTO> UpdateNotesAsync(long id, string notes)
    {
        var intervention = await context.Interventions
            .Include(i => i.Customer)
            .Include(i => i.Ticket)
            .Include(i => i.AssignedUser)
            .FirstOrDefaultAsync(x => x.Id == id) ?? throw new EntityNotFoundException("Intervento non trovato");

        var oldValues = MapToDto(intervention);

        if (notes is null || notes.Equals(intervention.Notes)) return oldValues;
        if (notes.Length > 1000)
            throw new ValidationException("Le note possono contenere al massimo 1000 caratteri");

        intervention.Notes = notes;

        await context.SaveChangesAsync();

        var newValues = (await GetByIdAsync(id))!;

        await auditService.LogAsync("Update", nameof(Intervention), intervention.Id.ToString(), oldValues, newValues);

        return newValues;
    }

    public async Task<InterventionResponseDTO> CompleteAsync(long id)
    {
        var intervention = await context.Interventions
            .Include(i => i.Customer)
            .Include(i => i.Ticket)
            .Include(i => i.AssignedUser)
            .FirstOrDefaultAsync(x => x.Id == id) ?? throw new EntityNotFoundException("Intervento non trovato");

        if (intervention.EndDate != null)
            return MapToDto(intervention);

        var oldValues = MapToDto(intervention);

        intervention.EndDate = DateTimeOffset.UtcNow;

        await context.SaveChangesAsync();

        var newValues = MapToDto(intervention);

        await auditService.LogAsync("Update", nameof(Intervention), intervention.Id.ToString(), oldValues, newValues);

        return newValues;
    }

    private async Task ThrowIfIsInvalid(InterventionRequestDTO dto)
    {
        // for now only customers with an account can receive remote assistance
        _ = await context.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.UserId != null && !c.IsDisabled && c.Id == dto.CustomerId)
            ?? throw new EntityNotFoundException("Impossibile ottenere il cliente");

        var operatorUser = await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == dto.AssignedUserId)
            ?? throw new EntityNotFoundException("Impossibile ottenere l'utente assegnato");
        if (operatorUser.UserRole == UserRole.Customer || operatorUser.IsDisabled)
            throw new ValidationException("L'intervento si può assegnare solo a un amministratore o un operatore attivo");

        if (dto.TicketId != null)
        {
            var ticket = await context.Tickets.AsNoTracking().FirstOrDefaultAsync(t => t.Id == dto.TicketId)
                ?? throw new EntityNotFoundException("Impossibile ottenere il ticket");
            if (ticket.CustomerId != dto.CustomerId)
                throw new ValidationException("Il ticket collegato appartiene a un altro cliente");
        }
    }

    private static InterventionResponseDTO MapToDto(Intervention i)
        => new(
            Id: i.Id,
            CustomerId: i.CustomerId,
            TicketId: i.TicketId,
            AssignedUserId: i.AssignedUserId,
            Notes: i.Notes,
            StartDate: i.StartDate,
            EndDate: i.EndDate,
            CustomerName: $"{i.Customer.Name} {i.Customer.Surname}".Trim(),
            CustomerCompanyName: i.Customer.CompanyName,
            AssignedUserName: $"{i.AssignedUser.Name} {i.AssignedUser.Surname}".Trim(),
            TicketSummary: i.Ticket?.Summary
        );
}
