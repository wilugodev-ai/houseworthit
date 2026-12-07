import React, { useContext, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { amortizationSchedule, cashAfterClosing, fiveYearBorrowingCost, type Scenario } from '@houseworthit/calculations';
import { Button, Card, Choices, Label, Note, NumberField, Row, UI, styles } from './mobile-ui';

type Schedule = ReturnType<typeof amortizationSchedule>;

function LoanBalanceChart({ original, accelerated, month }: { original: Schedule; accelerated: Schedule | null; month: number }) {
  const { colors, t, locale } = useContext(UI);
  const [width, setWidth] = useState(0);
  const height = 138;
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format;
  const term = original.months.length;
  const selected = Math.min(month, term);
  const balanceAt = (plan: Schedule) => plan.months[selected - 1]?.balance ?? 0;
  const selectedLabel = `${t('Month')} ${selected}`;
  const description = [
    t('Remaining loan balance over time'), `${t('Amount borrowed')} ${money(original.loanAmount)}`,
    `${selectedLabel}, ${t('Scheduled payments')} ${money(balanceAt(original))}`,
    ...(accelerated ? [`${t('With extra principal')} ${money(balanceAt(accelerated))}`] : []),
  ].join('. ');
  const x = (index: number) => width * index / term;
  const y = (balance: number) => 3 + (height - 6) * (1 - balance / original.loanAmount);
  function line(plan: Schedule, color: string, thickness: number) {
    const stride = Math.ceil(term / 60);
    const points = [{ month: 0, balance: plan.loanAmount },
      ...plan.months.filter(row => row.month % stride === 0 || row.month === plan.months.length)];
    if (plan.months.length < term) points.push({ month: term, balance: 0 });
    return points.slice(1).map((point, i) => {
      const start = points[i];
      const x1 = x(start.month), x2 = x(point.month), y1 = y(start.balance), y2 = y(point.balance);
      const length = Math.hypot(x2 - x1, y2 - y1);
      const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      return <View key={point.month} style={{
        position: 'absolute', left: (x1 + x2 - length) / 2, top: (y1 + y2 - thickness) / 2,
        width: length + 0.5, height: thickness, backgroundColor: color, transform: [{ rotate: `${angle}deg` }],
      }}/>;
    });
  }
  const axisMoney = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format;
  return <View style={toolStyles.chart}>
    <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{t('Remaining loan balance over time')}</Text>
    <View accessible accessibilityRole="image" accessibilityLabel={description}>
      <Text style={[styles.note, { color: colors.muted }]}>{axisMoney(original.loanAmount)}</Text>
      <View style={{ height, borderColor: colors.border, borderBottomWidth: 1, borderLeftWidth: 1, overflow: 'hidden' }}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && <>
          <View style={{ position: 'absolute', left: 0, right: 0, top: height / 2, height: 1, backgroundColor: colors.border }}/>
          <View style={{ position: 'absolute', left: Math.min(width - 1, x(selected)), top: 0, bottom: 0, width: 1, backgroundColor: colors.muted }}/>
          {line(original, accelerated ? colors.muted : colors.accent, 2)}
          {accelerated && line(accelerated, colors.accent, 3)}
        </>}
      </View>
      <Text style={[styles.note, { color: colors.muted }]}>{axisMoney(0)}</Text>
      <View style={toolStyles.axis}><Text style={{ color: colors.muted }}>{t('Month')} 0</Text><Text style={{ color: colors.muted }}>{t('Month')} {term}</Text></View>
    </View>
    <Label>{t('Balance at')} {selectedLabel}</Label>
    {[{ label: 'Scheduled payments', balance: balanceAt(original), color: accelerated ? colors.muted : colors.accent },
      ...(accelerated ? [{ label: 'With extra principal', balance: balanceAt(accelerated), color: colors.accent }] : [])].map(item =>
      <View key={item.label} style={toolStyles.legendRow}>
        <View style={{ width: 18, height: 3, backgroundColor: item.color }}/>
        <Text style={[styles.rowLabel, { color: colors.text }]}>{t(item.label)}</Text>
        <Text style={[styles.rowValue, { color: colors.text }]}>{money(item.balance)}</Text>
      </View>)}
  </View>;
}

function LoanYearPicker({ year, years, onChange }: { year: number; years: number; onChange: (year: number) => void }) {
  const { t, colors } = useContext(UI);
  const [choosing, setChoosing] = useState(false);
  const current = `${t('Year')} ${year} ${t('of')} ${years}`;
  function choose(next: number) { onChange(next); setChoosing(false); }
  function step(direction: -1 | 1) {
    const next = year + direction;
    const disabled = next < 1 || next > years;
    return <Pressable accessibilityRole="button" accessibilityLabel={t(direction === -1 ? 'Previous year' : 'Next year')}
      disabled={disabled} accessibilityState={{ disabled }} onPress={() => choose(next)}
      style={[styles.yearArrow, { borderColor: colors.border, opacity: disabled ? .4 : 1 }]}>
      <Text style={{ color: colors.accent, fontSize: 22 }}>{direction === -1 ? '‹' : '›'}</Text>
    </Pressable>;
  }
  return <View style={styles.field}>
    <View style={styles.yearNav}>
      {step(-1)}
      <Pressable accessibilityRole="button" accessibilityLabel={`${t('Choose a loan year')}, ${current}`}
        accessibilityState={{ expanded: choosing }} onPress={() => setChoosing(!choosing)}
        style={[styles.yearSelect, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.text, textAlign: 'center' }]}>{current} {choosing ? '▴' : '▾'}</Text>
      </Pressable>
      {step(1)}
    </View>
    {choosing && <View style={styles.choices}>{Array.from({ length: years }, (_, index) => {
      const number = index + 1;
      const selected = number === year;
      return <Pressable key={number} accessibilityRole="button" accessibilityLabel={`${t('Year')} ${number}`} accessibilityState={{ selected }}
        onPress={() => choose(number)} style={[styles.yearArrow, { borderColor: colors.border, backgroundColor: selected ? colors.accent : colors.card }]}>
        <Text style={{ color: selected ? colors.buttonText : colors.text }}>{number}</Text>
      </Pressable>;
    })}</View>}
  </View>;
}

export function MortgagePayoff({ scenario }: { scenario: Scenario }) {
  const { t, colors, locale } = useContext(UI);
  const [expanded, setExpanded] = useState(false);
  const [selectedYear, setSelectedYear] = useState(1);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(1);
  const [compareExtra, setCompareExtra] = useState(false);
  const [extra, setExtra] = useState(0);
  const original = React.useMemo(() => expanded ? amortizationSchedule(scenario) : null, [expanded, scenario]);
  const accelerated = React.useMemo(() => original?.months.length && compareExtra && extra > 0 ? amortizationSchedule(scenario, extra) : null, [original, compareExtra, scenario, extra]);
  const schedule = accelerated ?? original;
  const money = React.useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format, [locale]);
  const toggle = <Button title={expanded ? 'Hide mortgage amortization table' : 'View mortgage amortization table'} secondary expanded={expanded}
    onPress={() => { Keyboard.dismiss(); setExpanded(current => !current); }}/>;
  if (!original || !schedule) return toggle;
  if (!schedule.loanAmount) return <>{toggle}<Note>{t('Your down payment covers the purchase price. There are no mortgage payments.')}</Note></>;
  const year = Math.min(selectedYear, schedule.years.length);
  const annual = schedule.years[year - 1];
  const monthsThisYear = schedule.months.slice((year - 1) * 12, year * 12);
  const visibleMonth = selectedMonth === null ? null : Math.min(monthsThisYear.length, selectedMonth);
  const chartMonth = visibleMonth === null ? monthsThisYear[monthsThisYear.length - 1].month : monthsThisYear[visibleMonth - 1].month;

  return <>
    {toggle}
    <View style={styles.amount}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{t(accelerated ? 'Monthly payment with extra principal' : 'Monthly loan payment')}</Text>
      <Text selectable style={[styles.bigNumber, { color: colors.accent }]}>{money(accelerated ? accelerated.months[0].payment : schedule.monthlyPayment)}</Text>
      <Note>{t('Principal pays down the amount you borrowed. Interest is the cost of borrowing.')}</Note>
    </View>
    <Row label="Amount borrowed" value={money(schedule.loanAmount)}/>
    <Button title={compareExtra ? 'Use scheduled payments only' : 'What if I pay extra?'} secondary expanded={compareExtra} onPress={() => setCompareExtra(!compareExtra)}/>
    {compareExtra && <>
      <NumberField label="Extra principal each month" max={10000000} value={extra} onChange={value => setExtra(value ?? 0)}/>
      <Note>{t('The extra amount goes toward principal starting with your first payment. The final payment is capped at the amount owed.')}</Note>
      {accelerated && <>
        <Row label="Scheduled monthly payment" value={money(original.monthlyPayment)}/>
        <Row label="Interest saved" value={money(Math.max(0, original.totalInterest - accelerated.totalInterest))}/>
        <Row label="Months saved" value={String(original.months.length - accelerated.months.length)}/>
        <Row label="Payoff month" value={String(accelerated.months.length)}/>
      </>}
    </>}
    <Row label="Total interest" value={money(schedule.totalInterest)}/>
    <Row label="Total you pay back" value={money(schedule.totalPaid)}/>
    <Note>{t('Assumes scheduled payments at a fixed rate. Taxes, insurance, HOA fees and upkeep are separate. Amounts are rounded to cents.')}</Note>
    <LoanYearPicker year={year} years={schedule.years.length} onChange={setSelectedYear}/>
    <LoanBalanceChart original={original} accelerated={accelerated} month={chartMonth}/>
    <Row label="Payments this year" value={money(annual.payment)}/>
    <Row label="Toward principal" value={money(annual.principal)}/>
    <Row label="Toward interest" value={money(annual.interest)}/>
    <Row label="Balance at year end" value={money(annual.balance)}/>
    <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{t('Monthly breakdown')}</Text>
    <Note>{t('Select a month to see how that payment is split.')}</Note>
    <View style={styles.row}><Label>{t('Month')}</Label><Label>{t('Balance after payment')}</Label></View>
    <View>{monthsThisYear.map((month, index) => {
      const open = visibleMonth === index + 1;
      return <View key={month.month} style={[styles.payoffMonth, { borderColor: colors.border }]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
          accessibilityLabel={`${t('Month')} ${month.month}, ${t('Balance after payment')} ${money(month.balance)}`}
          onPress={() => setSelectedMonth(open ? null : index + 1)} style={styles.payoffMonthToggle}>
          <Text style={[styles.label, { color: colors.accent }]}>{open ? '−' : '+'}  {month.month}</Text>
          <Text style={[styles.rowValue, { color: colors.text }]}>{money(month.balance)}</Text>
        </Pressable>
        {open && <View style={[styles.payoffSplit, { backgroundColor: colors.background }]}>
          <Row label="Payment" value={money(month.payment)}/>
          <Row label="Toward principal" value={money(month.principal)}/>
          <Row label="Toward interest" value={money(month.interest)}/>
        </View>}
      </View>;
    })}</View>
  </>;
}

function CashCushion({ savings, cashToClose }: { savings: number; cashToClose: number }) {
  const { t, locale } = useContext(UI);
  const [expanded, setExpanded] = useState(false);
  const [moving, setMoving] = useState(0);
  const [repairs, setRepairs] = useState(0);
  const [spending, setSpending] = useState<number | null>(null);
  const toggle = <Button title={expanded ? 'Hide cash after closing' : 'How much cash will I have left after closing?'} secondary expanded={expanded} onPress={() => setExpanded(!expanded)}/>;
  if (!expanded) return toggle;
  const result = cashAfterClosing(savings, cashToClose, moving, repairs, spending);
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format;
  return <>
    {toggle}
    <Row label="Purchase savings" value={money(savings)}/>
    <Row label="Estimated cash to close" value={money(cashToClose)}/>
    <NumberField label="Moving costs" value={moving} onChange={value => setMoving(value ?? 0)}/>
    <NumberField label="Immediate repairs" value={repairs} onChange={value => setRepairs(value ?? 0)}/>
    <Row label={result.cashRemaining < 0 ? 'Additional cash needed' : 'Cash left after closing'} value={money(Math.abs(result.cashRemaining))}/>
    <NumberField label="Monthly household spending after moving" value={spending} onChange={setSpending} nullable/>
    <Note>{t('Include the new housing payment, debts and living expenses to estimate how many months your remaining savings would cover.')}</Note>
    {result.monthsOfExpenses !== null && <Row label="Months of expenses covered" value={new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(result.monthsOfExpenses)}/>}
  </>;
}

const offerFields = [
  ['monthly', 'Estimated total monthly payment'],
  ['cash', 'Estimated cash to close'],
  ['paid', 'Total paid in 5 years'],
  ['principal', 'Principal paid off in 5 years'],
] as const;
type OfferField = typeof offerFields[number][0];
type Offer = Record<OfferField, number | null>;
const blankOffer: Offer = { monthly: null, cash: null, paid: null, principal: null };

function offerCost(offer: Offer) {
  if (offer.paid === null || offer.principal === null || offer.principal > offer.paid) return null;
  return fiveYearBorrowingCost(offer.paid, offer.principal);
}

function CompareOffers() {
  const { t, locale, colors } = useContext(UI);
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState<'a' | 'b'>('a');
  const [offers, setOffers] = useState({ a: blankOffer, b: blankOffer });
  const toggle = <Button title={expanded ? 'Hide loan offer comparison' : 'Compare two loan offers'} secondary expanded={expanded} onPress={() => setExpanded(!expanded)}/>;
  if (!expanded) return toggle;
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format;
  const current = offers[active];
  const costA = offerCost(offers.a), costB = offerCost(offers.b);
  function setAmount(key: OfferField, value: number | null) {
    setOffers(previous => ({ ...previous, [active]: { ...previous[active], [key]: value } }));
  }
  function comparison(label: string, a: number | null, b: number | null) {
    const value = (n: number | null) => n === null ? '—' : money(n);
    return <View style={[toolStyles.comparison, { borderColor: colors.border }]}>
      <Label>{t(label)}</Label>
      <View style={toolStyles.comparePair}>
        <View style={toolStyles.offerValue}><Note>{t('Offer A')}</Note><Text selectable style={[styles.label, { color: colors.text }]}>{value(a)}</Text></View>
        <View style={toolStyles.offerValue}><Note>{t('Offer B')}</Note><Text selectable style={[styles.label, { color: colors.text }]}>{value(b)}</Text></View>
      </View>
    </View>;
  }
  return <>
    {toggle}
    <Note>{t('Use page 1 of each Loan Estimate for the total monthly payment and cash to close. Copy both amounts from “In 5 years” on page 3.')}</Note>
    <Choices label="Enter figures for" value={active} choices={[['a', 'Offer A'], ['b', 'Offer B']]} onChange={setActive}/>
    <View key={active} style={toolStyles.fields}>
      {offerFields.map(([key, label]) => <NumberField key={key} label={label} value={current[key]} onChange={value => setAmount(key, value)} nullable/>)}
      {current.paid !== null && current.principal !== null && current.principal > current.paid &&
        <View accessibilityRole="alert"><Note>{t('Principal paid off cannot exceed the total paid. Check both five-year figures.')}</Note></View>}
    </View>
    {comparison('Estimated total monthly payment', offers.a.monthly, offers.b.monthly)}
    {comparison('Estimated cash to close', offers.a.cash, offers.b.cash)}
    {comparison('Interest and fees over 5 years', costA, costB)}
    {costA !== null && costB !== null && (costA === costB
      ? <Note>{t('Both offers have the same five-year borrowing cost.')}</Note>
      : <Row label={costA < costB ? 'Five-year savings with offer A' : 'Five-year savings with offer B'} value={money(Math.abs(costA - costB))}/>)}
  </>;
}

export function BuyerDecisionTools({ savings, cashToClose }: { savings: number; cashToClose: number }) {
  return <Card title="Closing and loan offers">
    <CashCushion savings={savings} cashToClose={cashToClose}/>
    <CompareOffers/>
  </Card>;
}

const toolStyles = StyleSheet.create({
  chart: { gap: 8 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fields: { gap: 12 },
  comparison: { gap: 8, paddingTop: 12, borderTopWidth: 1 },
  comparePair: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  offerValue: { flex: 1, minWidth: 80 },
});
