# Property deduction estimates

The home and investor calculators include separate U.S. federal planning estimates
under 2026 rules. A deduction reduces taxable income; it is not a tax refund or a
dollar-for-dollar tax saving. The tax panels do not change affordability, loan
payments, NOI, or the investor calculator's before-tax cash flow.

The website identifies these as federal deductions for Florida property owners.
Florida has no personal income tax; other-state and entity taxes are not modeled.
Florida closing taxes and county/homestead assumptions are documented separately
in [florida-property-planning.md](florida-property-planning.md). Mortgage closing
taxes affect upfront cash planning and are not automatically deducted here.

## Personal home

The model amortizes the first 12 scheduled monthly payments on one new fixed-rate
acquisition loan. It assumes the home qualifies and secures the loan for the full
year. Average debt is annual interest divided by the annual interest rate. Interest
is restricted proportionally when average qualified debt exceeds $750,000, or
$375,000 for married filing separately. Actual calendar-year interest on a partial
year purchase can differ.

Eligible property tax shares the SALT cap with other state and local taxes.
The property's contribution is capped SALT with the property minus capped SALT
without the property, so taxes already using the cap are not counted twice.
For 2026, calculate the full limit as:

```
max(10,000, 40,400 - 30% * max(0, MAGI - threshold))
```

The threshold is $505,000, or $252,500 for married filing separately. For separate
filers, divide the resulting full limit by two. This order matters: a separate
filer with $300,000 MAGI has a $13,075 cap.

Base standard deductions are $16,100 single/separate, $32,200 joint, and $24,150
head of household. The user can adjust the standard deduction for their own
eligibility, including entering zero when required to itemize. Other itemized
deductions must already reflect their own eligibility limits and exclude the
taxes and home interest separately modeled here.

The incremental deduction compares the larger of the standard or itemized
deduction with and without the property. It is before the 2026 high-income
itemized-deduction reduction and other individual limitations. Mortgage insurance,
points, additional mortgages, credits, AMT, and state income-tax returns are not
modeled. Home maintenance, insurance, down payment, and principal are not treated
as personal-home deductions.

## Residential rental

The model is for a property used entirely as a residential rental. Annual tax,
insurance, HOA, utilities, management, qualifying repairs, other eligible expenses,
and mortgage interest are separate from depreciation. Users can replace modeled
annual amounts with the amounts applicable to their rental period. Money merely
allocated to reserves, loan principal, and capital improvements is not deducted
as a current operating expense.

Depreciation requires a building basis excluding land. On the website and in the
native app, users can enter the basis directly or estimate it from the investor
purchase price and an explicit land allocation in percent or dollars. No land
percentage is guessed; a missing or excessive allocation leaves the estimate
incomplete. Zero land must be entered explicitly. Switching units preserves the
land cost, and purchase-price changes update an active estimate. Direct entries
remain independent of the purchase price and can include eligible basis adjustments.

For the purchase-price allocation, use the relative fair market values of the land
and building at purchase, or the relative assessed values when fair market values
are uncertain, as described in IRS Publication 527. A raw assessed land dollar
value is not necessarily the allocated land cost. Example: a $200,000 purchase
with assessed land of $24,000 and total assessment of $160,000 has a 15% land
allocation, leaving a $170,000 building estimate. Closing costs, improvements and
other basis adjustments are not automatically included; use the direct-entry
option for an adjusted basis.

The rental panel visualizes the purchase-price allocation with a building/land
doughnut and a legend containing dollars and percentages. Direct-entry mode omits
that split because an adjusted basis does not establish the land allocation.
A separate stacked chart breaks annual modeled deductions into interest,
eligible operating expenses, and depreciation. The legends can highlight each
category; they do not remove amounts from totals. Empty and zero-value states
avoid fabricated splits or division by zero. Both graphs use the existing model
outputs, retain readable amount labels, and support English/Spanish and light/dark
appearance. The native app provides corresponding selectable stacked charts.

The ordinary residential GDS estimate is basis divided by 27.5 years.
If first placed in service in 2026, the mid-month convention applies:

```
depreciation = building basis / 27.5 * (12.5 - service month) / 12
```

The service month adjusts depreciation only. Annual income, interest, and expenses
must reflect the applicable rental period; they are not automatically prorated.
Taxable rental income is annual income minus modeled deductions, before passive
activity, at-risk, and other loss limitations. A negative result is not an automatic
deduction against salary. Mixed personal use, conversions, ADS, cost segregation,
sale/recapture, QBI, NIIT, and state taxes are outside this model.

## Sources checked November 14, 2026; building allocation rechecked November 15, 2026

- [IRS mortgage interest guidance, Publication 936](https://www.irs.gov/publications/p936)
- [IRS 2026 SALT correction](https://www.irs.gov/forms-pubs/correction-to-state-and-local-income-tax-deduction-amount-in-the-2026-form-1040-es)
- [26 USC 164, including separate-filer SALT calculation](https://uscode.house.gov/us/usc/119-120/t26/s164/)
- [IRS 2026 standard deduction adjustments](https://www.irs.gov/irb/2025-45_IRB)
- [IRS estimated tax guidance, Publication 505 (2026)](https://www.irs.gov/publications/p505)
- [IRS residential rental guidance, Publication 527](https://www.irs.gov/publications/p527)
- [IRS rental income and loss limits, Topic 415](https://www.irs.gov/taxtopics/tc415)

Publication 936 and Publication 527 currently carry the 2025 publication year;
the 2026 IRS correction, inflation adjustments, and Publication 505 supply the
year-specific updates. Update the model and source review before changing its
displayed tax year.
