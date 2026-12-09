using GestioPro.Common;
using GestioPro.Common.DTOs;
using GestioPro.Common.Enums;
using GestioPro.Common.Interfaces;
using GestioPro.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace GestioPro.Infrastructure.Services;

public class PortalService(AppDbContext context, INotificationService notificationService) : IPortalService
{
    public async Task<PortalDashboardDTO?> GetDashboardAsync(Guid userId)
    {
        var customer = await context.Customers
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.UserId == userId && !c.IsDisabled);

        if (customer is null)
            return null;

        // the contract ending last tells whether the customer is covered right now
        var contract = await context.Contracts
            .AsNoTracking()
            .Where(c => c.Quotation.CustomerId == customer.Id)
            .OrderByDescending(c => c.EndDate)
            .FirstOrDefaultAsync();

        // products and services the customer already bought (accepted quotations)
        var purchasedIds = context.QuotationProducts
            .Where(qp => qp.Quotation.CustomerId == customer.Id
                      && qp.Quotation.QuotationStatus == QuotationStatus.ACCEPTED
                      && !qp.Quotation.IsDisabled)
            .Select(qp => qp.ProductId);

        // everything else in our catalog, to suggest it to the customer
        var suggestedProducts = await context.Products
            .AsNoTracking()
            .Where(p => !p.IsDisabled && p.IsSuggested && !purchasedIds.Contains(p.Id))
            .OrderBy(p => p.ItemType)
            .ThenBy(p => p.Name)
            .Select(p => new PortalProductDTO(p.Id, p.Name, p.Description, p.ItemType))
            .ToListAsync();

        return new PortalDashboardDTO(
            customer.Name,
            customer.Surname,
            customer.CompanyName,
            customer.Email,
            customer.Phone,
            customer.Address,
            customer.City,
            customer.Province,
            contract is null ? null : new PortalContractDTO(contract.Title, contract.Number, contract.EndDate, contract.Status),
            suggestedProducts
        );
    }

    public async Task<bool> RequestContractAsync(Guid userId)
    {
        var customer = await context.Customers
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.UserId == userId && !c.IsDisabled);

        if (customer is null)
            return false;

        // the contract ending last tells whether the customer is covered right now
        var contract = await context.Contracts
            .AsNoTracking()
            .Where(c => c.Quotation.CustomerId == customer.Id)
            .OrderByDescending(c => c.EndDate)
            .FirstOrDefaultAsync();

        NotificationRequestDTO notificatioRequest;
        var customerFullName = customer.Name + " " + customer.Surname;
        if (contract is null) // new contract request
        {
            notificatioRequest = NotificationMessages.NewContractRequest(customerFullName, customer.CompanyName);
        }
        else // renew contract request
        {
            notificatioRequest = NotificationMessages.RenewContractRequest(contract.Title, contract.Number, contract.EndDate, customerFullName, customer.CompanyName);
        }
        await notificationService.CreateForAllManagerUsersAsync(notificatioRequest);
        return true;
    }
}
