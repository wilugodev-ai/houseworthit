'use client';

import Link from 'next/link';
import { fiveYearBorrowingCost } from '@houseworthit/calculations';
import { useLanguage } from '../../language';

const offers = [
  { monthly: 2396, closing: 76000, totalPaid: 116772, principal: 19167 },
  { monthly: 2347, closing: 79000, totalPaid: 116829, principal: 19988 },
];

const copy = {
  en: {
    title: 'Is a lower mortgage payment worth more cash at closing?',
    intro: 'Two lenders quote the same home. One will cut your payment by $49 a month if you bring another $3,000 to closing. Your Loan Estimates can tell you how that trade works out over five years. Your move-in budget tells you whether it works on day one.',
    offersHeading: 'What each lender is offering',
    assumptions: 'Suppose you buy a $375,000 home with $75,000 down. Both offers are for a $300,000, 30-year fixed-rate loan. Offer A charges 6.50%. Offer B charges 6.25% if you pay one point up front. On this loan, one point costs $3,000. These are example rates.',
    tableCaption: 'Example Loan Estimates, rounded to the nearest dollar',
    figure: 'Figure to compare',
    a: 'Offer A',
    b: 'Offer B',
    monthly: 'Page 1 · Total monthly payment',
    closing: 'Page 2 · Cash to close',
    total: 'Page 3 · Total paid in five years',
    principal: 'Page 3 · Principal repaid in five years',
    cost: 'Calculated five-year borrowing cost',
    breakdown: 'Both monthly payments include $500 for property taxes and homeowners insurance. Neither loan requires mortgage insurance. Both estimates include $3,000 in loan costs and another $3,000 for prepaids and initial escrow. The buyer already put down a $5,000 deposit. The extra point is the only upfront difference.',
    cashHeading: 'What would be left for the move?',
    cash: 'Suppose you have $85,000 left in savings after paying the deposit. Paying Offer A’s $76,000 at closing leaves $9,000. Offer B leaves $6,000. If the movers and a roof repair will cost $8,000, A leaves a $1,000 cushion and B leaves a $2,000 shortfall.',
    costHeading: 'What does each loan cost after five years?',
    fiveYear: 'On page 3, find “In 5 years.” Subtract the second figure, the principal repaid, from the first figure, the total paid. Principal reduces the debt you still owe. Removing it leaves the cost of borrowing over that period.',
    tradeoff: 'Offer A costs $97,605 over five years. Offer B costs $96,841, a saving of $764. B’s lower rate also pays down an extra $821 of principal. That helps explain why its borrowing cost can be lower even though the monthly payment savings alone have yet to cover the point.',
    earlier: 'If you expect to sell or refinance sooner, ask each lender for the remaining balance at that month. Compare the fees and interest you would actually pay up to that date. Five years is just the time period the form uses.',
    ownHeading: 'Compare the forms you received',
    own: 'Check that both lenders used the same property, loan amount, term and type. Check the issue dates and rate locks. If one quote shows lower taxes or insurance, ask what the monthly payments would look like with matching escrow estimates.',
    tool: 'Enter my two Loan Estimates',
    source: 'CFPB guide to comparing loan offers',
    sourceNote: 'The Consumer Financial Protection Bureau explains which fees to compare and how to read the two amounts on page 3.',
  },
  es: {
    title: '¿Vale la pena pagar más al cierre por una mensualidad más baja?',
    intro: 'Dos prestamistas te cotizan un préstamo para la misma casa. Uno te ofrece pagar $49 menos al mes si llevas $3,000 más al cierre. Las estimaciones de préstamo te permiten ver cuánto te costará esa decisión en cinco años. Tu presupuesto para la mudanza te dice si te conviene desde el primer día.',
    offersHeading: 'Qué ofrece cada prestamista',
    assumptions: 'Supongamos que compras una casa de $375,000 con un pago inicial de $75,000. Ambas ofertas son para una hipoteca de $300,000 a 30 años con tasa fija. La oferta A cobra un 6.50%. La B cobra un 6.25% si pagas un punto por adelantado. En este préstamo, un punto cuesta $3,000. Las tasas son ilustrativas.',
    tableCaption: 'Ejemplo de dos estimaciones de préstamo, con cifras redondeadas al dólar',
    figure: 'Qué comparar',
    a: 'Oferta A',
    b: 'Oferta B',
    monthly: 'Página 1 · Pago mensual total',
    closing: 'Página 2 · Efectivo necesario para el cierre',
    total: 'Página 3 · Total pagado en cinco años',
    principal: 'Página 3 · Capital pagado en cinco años',
    cost: 'Costo calculado del crédito en cinco años',
    breakdown: 'Ambos pagos mensuales incluyen $500 para los impuestos sobre la propiedad y el seguro de la vivienda. Ningún préstamo requiere seguro hipotecario. Ambas estimaciones incluyen $3,000 en costos del préstamo y otros $3,000 para pagos anticipados y el depósito inicial en la cuenta de reserva. El comprador ya entregó un depósito de $5,000 por la casa. La única diferencia al cierre es el punto adicional.',
    cashHeading: '¿Cuánto te quedaría para la mudanza?',
    cash: 'Supongamos que te quedan $85,000 en ahorros después de entregar el depósito. Si pagas los $76,000 de la oferta A al cierre, te quedan $9,000. Con la B te quedan $6,000. Si la mudanza y una reparación del techo cuestan $8,000, con la A te sobran $1,000 y con la B te faltan $2,000.',
    costHeading: '¿Cuánto cuesta cada préstamo al cabo de cinco años?',
    fiveYear: 'En la página 3, busca «En 5 años» («In 5 years»). A la primera cifra, el total pagado, réstale la segunda, el capital pagado. Al pagar capital reduces el saldo de la deuda. Al restarlo del total, obtienes el costo del crédito durante ese período.',
    tradeoff: 'La oferta A cuesta $97,605 durante cinco años. La B cuesta $96,841, un ahorro de $764. Con la tasa más baja de la B también reduces el capital en $821 más. Por eso el costo del crédito puede ser menor aunque el ahorro en las mensualidades por sí solo todavía no cubra el punto.',
    earlier: 'Si piensas vender o refinanciar antes, pregunta a cada prestamista cuánto deberías en ese mes. Compara los cargos e intereses que pagarías hasta esa fecha. Los cinco años son solo el plazo de referencia del formulario.',
    ownHeading: 'Compara las estimaciones que recibiste',
    own: 'Comprueba que ambas ofertas correspondan a la misma propiedad y coincidan en monto, plazo y tipo de préstamo. Revisa la fecha de emisión y si la tasa está fijada. Si una estima impuestos o seguros más bajos, pregunta cuánto pagarías al mes si ambas usaran el mismo monto para la cuenta de reserva.',
    tool: 'Comparar mis dos estimaciones de préstamo',
    source: 'Guía del CFPB para comparar ofertas de préstamo (en inglés)',
    sourceNote: 'La Oficina para la Protección Financiera del Consumidor explica qué cargos conviene comparar y cómo interpretar las dos cifras de la página 3.',
  },
};

export default function LoanEstimateGuide() {
  const { language, locale } = useLanguage();
  const words = copy[language];
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const rows = [
    { label: words.monthly, amounts: offers.map(offer => offer.monthly) },
    { label: words.closing, amounts: offers.map(offer => offer.closing) },
    { label: words.total, amounts: offers.map(offer => offer.totalPaid) },
    { label: words.principal, amounts: offers.map(offer => offer.principal) },
    { label: words.cost, amounts: offers.map(offer => fiveYearBorrowingCost(offer.totalPaid, offer.principal)) },
  ];

  return <article>
    <h1>{words.title}</h1>
    <p>{words.intro}</p>
    <section>
      <h2>{words.offersHeading}</h2>
      <p>{words.assumptions}</p>
      <table>
        <caption>{words.tableCaption}</caption>
        <thead><tr><th scope="col">{words.figure}</th><th scope="col">{words.a}</th><th scope="col">{words.b}</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.label}>
          <th scope="row">{row.label}</th>
          {row.amounts.map((amount, index) => <td key={index}>{money.format(amount)}</td>)}
        </tr>)}</tbody>
      </table>
      <p>{words.breakdown}</p>
    </section>
    <section>
      <h2>{words.cashHeading}</h2>
      <p>{words.cash}</p>
    </section>
    <section>
      <h2>{words.costHeading}</h2>
      <p>{words.fiveYear}</p>
      <p>{words.tradeoff}</p>
      <p>{words.earlier}</p>
    </section>
    <section>
      <h2>{words.ownHeading}</h2>
      <p>{words.own}</p>
      <p><Link href="/homebuyers#compare-loan-estimates">{words.tool}</Link></p>
      <p>{words.sourceNote} <a href="https://www.consumerfinance.gov/owning-a-home/compare/compare-loan-estimates/">{words.source}</a></p>
    </section>
  </article>;
}
