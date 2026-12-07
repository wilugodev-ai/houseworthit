'use client';

import Link from 'next/link';
import { useLanguage } from '../../language';

const copy = {
  en: {
    title: 'How much vacancy can a rental afford?',
    intro: 'A Florida rental in this example brings in $2,800 a month plus $100 for parking. Collect for eleven months and the owner finishes the year with $1,185. Collect for ten and the owner has to put in $1,483. Here’s where that difference comes from.',
    costsTitle: 'What still comes due when the home is empty?',
    financing: 'Suppose the home costs $300,000. A 25% down payment leaves a $225,000 mortgage. At an illustrative fixed rate of 7% for 30 years, principal and interest come to $1,496.93 each month.',
    costs: 'Allow $3,600 a year for property taxes and $1,800 for insurance. Budget another $100 a month for owner-paid utilities, $150 for routine repairs and $150 toward major replacements. This property has no HOA dues. Together with the mortgage, that’s $2,346.93 to cover each month, even during a vacancy.',
    fee: 'The manager keeps 8% of collections. In a fully paid month, the owner keeps $2,668 of the $2,900 rent and parking income before paying those costs. During a completely unpaid month, both income and the management fee fall to zero.',
    thresholdTitle: 'Find the break-even point',
    threshold: 'Divide $2,346.93 by $2,668. The owner needs to collect about 88% of the year’s potential income to cover the mortgage, expenses and replacement reserve. That works out to about 10.56 fully paid months. An occupied month with unpaid rent still counts as lost income.',
    caption: 'First-year cash flow under three collection scenarios',
    months: 'Fully paid months',
    receipts: 'Annual collections',
    cashFlow: 'Annual cash flow',
    tableNote: 'Cash flow includes the management fee and planned reserves. Figures are rounded to whole dollars and are before income tax.',
    rentTitle: 'What rent would cover one empty month?',
    rent: 'For eleven paid months, the annual costs of $28,163.17 must be covered by eleven collections, of which the owner keeps 92%. Divide the costs by 11 and then by 0.92. That gives $2,782.92 per paid month, including parking. With $100 coming from parking, the home needs about $2,683 in monthly rent to break even.',
    checkTitle: 'What to verify before making an offer',
    insurance: 'Get a landlord insurance quote for the address. An extra $1,200 in the annual premium would use up the $1,185 left in the eleven-month case and leave a $15 shortfall. Ask the county property appraiser for a tax estimate for the purchase and proposed rental use.',
    countyLink: 'Find your Florida county property appraiser',
    decision: 'Compare the $2,683 threshold with rents in recent leases for similar homes nearby, and check whether they include parking. In the calculator, enter 8.33% under “Vacancy & collection loss” to try one unpaid month, then 16.67% for two. Rounding those percentages changes the yearly totals by about $1.',
    calculatorLink: 'Try these numbers in the rental calculator',
  },
  es: {
    title: '¿Cuánto tiempo puede pasar un alquiler sin generar ingresos?',
    intro: 'La vivienda de Florida de este ejemplo se alquila por $2,800 al mes, más $100 por el estacionamiento. Si el propietario cobra once meses, termina el año con $1,185 a favor. Si cobra diez, tiene que aportar $1,483 de su bolsillo. Veamos de dónde sale la diferencia.',
    costsTitle: '¿Qué se sigue pagando cuando la vivienda está vacía?',
    financing: 'Supongamos que la vivienda cuesta $300,000. Con un pago inicial del 25%, quedan $225,000 de hipoteca. Si usamos una tasa fija de ejemplo del 7% a 30 años, el pago mensual de capital e intereses es de $1,496.93.',
    costs: 'En este ejemplo, el impuesto sobre la propiedad es de $3,600 al año y el seguro cuesta $1,800 al año. El propietario también presupuesta $100 al mes para servicios públicos, $150 para reparaciones habituales y $150 para reemplazos importantes. La vivienda no tiene cuota de asociación. Con la hipoteca, hay que cubrir $2,346.93 al mes, incluso cuando la vivienda está vacía.',
    fee: 'La administración cobra el 8% de lo recaudado. En un mes cobrado por completo, al propietario le quedan $2,668 de los $2,900 de alquiler y estacionamiento antes de cubrir esos gastos. Si un mes no se cobra nada, tanto los ingresos como la comisión son cero.',
    thresholdTitle: 'Calcula el punto de equilibrio',
    threshold: 'Divide $2,346.93 entre $2,668. El propietario necesita cobrar cerca del 88% de los ingresos anuales posibles para cubrir la hipoteca, los gastos y la reserva para reemplazos. Eso equivale a unos 10.56 meses cobrados por completo. Un mes con inquilino también supone una pérdida de ingresos si el alquiler queda sin pagar.',
    caption: 'Flujo de efectivo del primer año según los meses cobrados',
    months: 'Meses cobrados por completo',
    receipts: 'Ingresos anuales cobrados',
    cashFlow: 'Flujo de efectivo anual',
    tableNote: 'El flujo de efectivo incluye la comisión de administración y las reservas previstas. Las cifras se redondean al dólar más cercano y son antes del impuesto sobre la renta.',
    rentTitle: '¿Qué alquiler cubriría un mes sin inquilino?',
    rent: 'Si se cobran once meses, los gastos anuales de $28,163.17 deben cubrirse con once cobros. Al propietario le queda el 92% de cada uno. Divide los gastos entre 11 y luego entre 0.92. El resultado es $2,782.92 por mes cobrado, incluido el estacionamiento. Si el estacionamiento aporta $100, el alquiler mensual de la vivienda debe ser de unos $2,683 para cubrir los gastos.',
    checkTitle: 'Qué conviene verificar antes de hacer una oferta',
    insurance: 'Pide una cotización de seguro para esa dirección que cubra la vivienda como propiedad de alquiler. Si la prima anual subiera $1,200, se agotarían los $1,185 que sobran al cobrar once meses y faltarían $15. Pide al tasador de propiedades del condado una estimación del impuesto según el precio de compra y el uso previsto como alquiler.',
    countyLink: 'Busca el tasador de propiedades de tu condado en Florida',
    decision: 'Compara esos $2,683 con los alquileres pactados en contratos recientes de viviendas similares y comprueba si incluyen estacionamiento. En la calculadora, introduce un 8.33% en «Vacancia e impagos» para probar un mes sin cobrar y luego un 16.67% para dos meses. Al redondear esos porcentajes, los totales anuales cambian aproximadamente un dólar.',
    calculatorLink: 'Prueba estas cifras en la calculadora de alquiler',
  },
};

const collectionScenarios = [
  { months: 12, receipts: 34800, cashFlow: 3853 },
  { months: 11, receipts: 31900, cashFlow: 1185 },
  { months: 10, receipts: 29000, cashFlow: -1483 },
];

export default function RentalBreakEvenGuide() {
  const { language, locale } = useLanguage();
  const content = copy[language];
  const currency = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  return <article>
    <h1>{content.title}</h1>
    <p>{content.intro}</p>
    <section>
      <h2>{content.costsTitle}</h2>
      <p>{content.financing}</p>
      <p>{content.costs}</p>
      <p>{content.fee}</p>
    </section>
    <section>
      <h2>{content.thresholdTitle}</h2>
      <p>{content.threshold}</p>
      <table>
        <caption>{content.caption}</caption>
        <thead><tr><th scope="col">{content.months}</th><th scope="col">{content.receipts}</th><th scope="col">{content.cashFlow}</th></tr></thead>
        <tbody>{collectionScenarios.map(row => <tr key={row.months}>
          <th scope="row">{row.months}</th><td>{currency.format(row.receipts)}</td><td>{currency.format(row.cashFlow)}</td>
        </tr>)}</tbody>
      </table>
      <p>{content.tableNote}</p>
    </section>
    <section>
      <h2>{content.rentTitle}</h2>
      <p>{content.rent}</p>
    </section>
    <section>
      <h2>{content.checkTitle}</h2>
      <p>{content.insurance} <a href="https://floridarevenue.com/property/Pages/LocalOfficials.aspx">{content.countyLink}</a>.</p>
      <p>{content.decision}</p>
      <Link href="/investors">{content.calculatorLink}</Link>
    </section>
  </article>;
}
