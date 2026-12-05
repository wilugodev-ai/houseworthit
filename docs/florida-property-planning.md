# Florida property planning

Checked November 15, 2026. The website and installable web app identify the
homebuyer and investor tools as Florida planning estimates. They are not lender
approval, an official county tax bill, or a representation that every transaction
qualifies for the same tax treatment.

## Upfront mortgage taxes

`floridaMortgageTaxes` models an ordinary taxable new purchase mortgage secured
solely by Florida real property:

- Mortgage documentary stamps: $0.35 for each $100 or fraction of principal.
  Principal is expressed in cents before applying the $100 ceiling. The $2,450
  cap for certain promissory notes is not applied to recorded mortgage tax.
- Nonrecurring intangible tax: 0.002 of secured debt, limited to modeled Florida
  property value. The estimate assumes the lender passes this tax to the buyer.
- No loan means zero mortgage taxes. Deed-transfer taxes are a separate charge.

Sources: [Florida documentary stamp tax](https://floridarevenue.com/taxes/taxesfees/pages/doc_stamp.aspx)
and [Florida nonrecurring intangible tax](https://floridarevenue.com/taxes/taxesfees/Pages/nonrecurring_intangible_tax.aspx).

Both web tools enable the optional `floridaMortgageTaxes` calculation flag. Older
callers without the flag retain their existing calculation. The homebuyer website
upgrades loaded browser scenarios to Florida fee treatment. Both input screens
label the editable allowance as **other** closing costs, excluding these two
separately added taxes. Buyer-paid deed taxes, title/lender/recording charges and
property-specific assessments must be included in the appropriate other-cost
allowance. Deed-tax allocation follows the purchase contract; Miami-Dade has
different deed rates. Transaction exemptions and refinance credits are not modeled.

Home cash-to-close and savings-limited buying power include the mortgage taxes.
Investor initial cash, cash-on-cash return and yield on total cost include them.
They do not alter monthly mortgage payments, operating income or monthly cash
flow. CSV exports identify Florida and show each charge separately. Printable
reports retain the fee breakdown; the investor breakdown expands for printing.

## Local property costs and benefits

There is no single Florida property-tax percentage in this model. The starting
percentage and insurance figures are examples. The buyer can enter a percentage
or an annual county-confirmed dollar estimate, and the investor uses annual tax
and insurance amounts. Insurance entries should include applicable wind and
separate flood premiums. HOA/condo dues, CDD charges and special assessments need
property-specific review and appropriate cost allowances.

The seller's tax bill can understate the buyer's future bill after reassessment.
Homestead, Save Our Homes and portability are not automatically subtracted.
Eligibility and the applicable tax year require county confirmation. A wholly
rented investment does not receive a modeled homestead benefit. The guidance
links the announced 2027 changes without applying future benefits to a 2026
estimate or guessing a client's eligibility.

Sources: [Florida first-time buyer guide](https://floridarevenue.com/property/documents/pt107.pdf),
[property-tax benefits](https://floridarevenue.com/property/Pages/Taxpayers_Exemptions.aspx),
and [2027 changes, bulletin PTO 26-21](https://floridarevenue.com/property/Documents/PTO_BUL_26-21.pdf).

## Lending and deductions

The existing 28% housing and 36% total-debt benchmarks remain planning choices.
They are not Florida law or universal underwriting limits. A lender considers
credit, verified income and the selected program; see
[Fannie Mae's DTI guidance](https://guide-selling.fanniemae.com/sel/b3-6-02/debt-income-ratios).

The deduction panels still use the separate 2026 U.S. federal model documented in
[property-tax-estimates.md](property-tax-estimates.md). They now explicitly state
that Florida has no personal income tax. They do not calculate other states'
taxes or business-entity taxes. Source:
[Florida individual income-tax guidance](https://floridarevenue.com/faq/Pages/FAQDetails.aspx?FAQID=1466).

## Editing and validation

Completed buyer steps are keyboard-accessible buttons. Back/edit controls appear
above the form/results and at the result actions. Returning to a completed result
recalculates it from current answers. Finances, loan settings, insurance/costs and
annual county-tax values survive step navigation. Forward navigation validates
the visible form and directs incomplete loan answers back to the loan step;
invalid controls inside collapsed loan details reveal their container.

All 59 regression tests passed, including eight Florida fee, validation,
cash-budget and investor-return tests. Web/API/native TypeScript and English/
Spanish rendering passed. Component-handler checks cover retained answers,
recalculation, missing fields, direct result navigation and a zero-budget result.
Those checks are not a browser interaction test. Native changes in this release
only preserve numeric input types after adding the optional shared-engine flag;
the native screen flow and signed store installers were not updated or published.
