/** Ordinary new purchase mortgages solely secured by Florida real property.
 * Florida DOR: documentary stamps, s. 201.08; nonrecurring intangible tax, ch. 199.
 * Assumes taxable transactions and that the lender passes the intangible tax to
 * the borrower. Deed-transfer taxes, exemptions and refinance credits are separate.
 */
export function floridaMortgageTaxes(principal: number, propertyValue = principal) {
  for (const value of [principal, propertyValue]) if (!Number.isFinite(value) || value < 0 || value > 1e12) throw new Error('Florida mortgage amounts must be nonnegative finite numbers.');
  const principalCents = Math.round(principal * 100);
  const propertyCents = Math.round(propertyValue * 100);
  const documentaryStamps = Math.ceil(principalCents / 10000) * 35 / 100;
  const intangibleTax = Math.round(Math.min(principalCents, propertyCents) * 0.002) / 100;
  return { documentaryStamps, intangibleTax, total: Math.round((documentaryStamps + intangibleTax) * 100) / 100 };
}
