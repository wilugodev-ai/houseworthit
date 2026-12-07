import React, { useContext, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Share, StatusBar, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { bounds, buyingPower, defaults, estimate, estimateBuildingBasis, investment, investorDefaults, mortgageTaxYear, personalTaxEstimate, rentalTaxEstimate, validateScenario, type InvestorInput, type LandAllocationUnit, type Scenario, type TaxFilingStatus } from '@houseworthit/calculations';
import spanish from '../web/app/translations/es.json';
import mobileSpanish from './strings';
import { Amount, Button, Card, Choices, Label, Note, NumberField, Row, UI, dark, light, styles } from './mobile-ui';
import { BuyerDecisionTools, MortgagePayoff } from './buyer-tools';

const dictionary: Record<string, string> = { ...spanish, ...mobileSpanish };
type Screen = 'home' | 'investors' | 'taxes' | 'saved' | 'settings';
type SavedScenario = { id: string; name: string; scenario: Scenario };
const storageKey = 'houseworthit-native-v1';
const supportEmail = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim();

function RentalGraphic({ title, items }: { title: string; items: { label: string; amount: number; tone: 'building' | 'land' | 'interest' | 'expenses' }[] }) {
  const { colors, t, money, locale } = useContext(UI);
  const [selected, setSelected] = useState(items[0].label);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const palette = colors === dark ? { building: '#a1c18c', land: '#d2b17c', interest: '#87b7c5', expenses: '#b7a4d0' } : { building: '#699566', land: '#bd945d', interest: '#58889e', expenses: '#9180ac' };
  const percent = (amount: number) => total > 0 ? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(amount / total) : '—';
  return <View style={styles.rentalGraphic}><Label>{t(title)}</Label>
    <View accessible accessibilityRole="image" accessibilityLabel={items.map(item => `${t(item.label)}: ${money(item.amount)}, ${percent(item.amount)}`).join('; ')} style={[styles.rentalGraphicBar, { backgroundColor: colors.border }]}>{items.map(item => <View key={item.label} style={{ width: `${total > 0 ? item.amount / total * 100 : 0}%`, height: '100%', backgroundColor: palette[item.tone], opacity: selected === item.label ? 1 : .45 }}/>)}</View>
    {items.map(item => <Pressable key={item.label} accessibilityRole="button" accessibilityState={{ selected: selected === item.label }} onPress={() => setSelected(item.label)} style={[styles.rentalGraphicItem, { borderColor: selected === item.label ? colors.border : 'transparent', backgroundColor: selected === item.label ? colors.background : 'transparent' }]}>
      <View style={[styles.rentalGraphicDot, { backgroundColor: palette[item.tone] }]}/><Text style={[styles.rowLabel, { color: colors.text }]}>{t(item.label)}</Text><View style={styles.rentalGraphicValue}><Text style={[styles.rowValue, { color: colors.text }]}>{money(item.amount)}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{percent(item.amount)}</Text></View>
    </Pressable>)}<Note>{t('Select a category to highlight it.')}</Note>
  </View>;
}

export default function App() { return <SafeAreaProvider><AppContent/></SafeAreaProvider>; }
function AppContent() {
  const systemTheme = useColorScheme();
  const [appearance, setAppearance] = useState<'system' | 'light' | 'dark'>('system');
  const [language, setLanguage] = useState<'en' | 'es'>('en');
  const [screen, setScreen] = useState<Screen>('home');
  const [scenario, setScenario] = useState<Scenario>({ ...defaults, annualTax: Math.round(defaults.price * defaults.taxPercent / 100) });
  const [investor, setInvestor] = useState<InvestorInput>({ ...investorDefaults });
  const [income, setIncome] = useState(110000); const [debts, setDebts] = useState(400); const [savings, setSavings] = useState(100000);
  const [saved, setSaved] = useState<SavedScenario[]>([]); const [ready, setReady] = useState(false); const [storageError, setStorageError] = useState(false);
  const [taxMode, setTaxMode] = useState<'home' | 'rental'>('home');
  const writeQueue = useRef(Promise.resolve());
  const scroll = useRef<ScrollView>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [screen]);
  const isDark = appearance === 'dark' || (appearance === 'system' && systemTheme === 'dark');
  const colors = isDark ? dark : light;
  const t = (text: string) => language === 'es' ? dictionary[text] ?? text : text;
  const locale = language === 'es' ? 'es-US' : 'en-US';
  const money = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  useEffect(() => { let active = true; (async () => { try { const raw = await AsyncStorage.getItem(storageKey); if (!raw) return; const value = JSON.parse(raw); if (!active) return; if (value.language === 'es') setLanguage('es'); if (['system', 'light', 'dark'].includes(value.appearance)) setAppearance(value.appearance); if (Array.isArray(value.saved)) setSaved(value.saved.slice(0, 3).flatMap((item: SavedScenario) => { try { return typeof item.id === 'string' && typeof item.name === 'string' ? [{ id: item.id, name: item.name.slice(0, 80), scenario: validateScenario(item.scenario) }] : []; } catch { return []; } })); } catch { if (active) setStorageError(true); } finally { if (active) setReady(true); } })(); return () => { active = false; }; }, []);
  useEffect(() => { if (!ready) return; const snapshot = JSON.stringify({ language, appearance, saved }); writeQueue.current = writeQueue.current.then(() => AsyncStorage.setItem(storageKey, snapshot)).then(() => setStorageError(false)).catch(() => setStorageError(true)); }, [language, appearance, saved, ready]);
  const result = estimate(scenario); const investmentResult = investment(investor); const budget = buyingPower(scenario, income, debts, savings);
  function changeScenario(key: keyof typeof bounds, value: number | null) { const [min, max] = bounds[key]; setScenario(previous => ({ ...previous, [key]: Math.min(max, Math.max(min, value ?? min)) })); }
  async function openWebsite(path: string) { try { await Linking.openURL(`https://www.houseworthit.com${path}`); } catch { Alert.alert(t('Unable to open the browser'), 'https://www.houseworthit.com' + path); } }
  const tabs: [Screen, string, string][] = [['home', 'Home', '⌂'], ['investors', 'Investors', '↗'], ['taxes', 'Taxes', '$'], ['saved', 'Saved', '☆'], ['settings', 'Settings', '☰']];
  const headings: Record<Screen, string> = { home: 'Find your happy price.', investors: 'See the return. Understand the risk.', taxes: 'What could you deduct?', saved: 'Compare the possibilities.', settings: 'Make yourself at home.' };
  return <UI.Provider value={{ colors, t, money, locale }}><SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background}/><View style={[styles.header, { borderColor: colors.border }]}><Text style={[styles.brand, { color: colors.text }]}>houseworthit<Text style={{ color: colors.accent }}>.</Text></Text><Text style={{ color: colors.muted, fontSize: 12 }}>{t('Your home plan')}</Text></View>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text accessibilityRole="header" style={[styles.pageTitle, { color: colors.text }]}>{t(headings[screen])}</Text>
    {screen === 'home' && <><Card><Note>{t('All starting figures are illustrative.')}</Note><NumberField label="Home price" value={scenario.price} min={bounds.price[0]} max={bounds.price[1]} onChange={n => changeScenario('price', n)}/>
      <Choices label="Down payment input unit" value={scenario.downAmount === undefined ? 'percent' : 'amount'} choices={[["percent", '%'], ['amount', '$']]} onChange={mode => setScenario(s => mode === 'amount' ? { ...s, downAmount: estimate(s).downPayment } : (() => { const { downAmount, ...rest } = s; return { ...rest, downPercent: estimate(s).downPayment / s.price * 100 }; })())}/>
      <NumberField label="Down payment" value={scenario.downAmount ?? scenario.downPercent} max={scenario.downAmount === undefined ? 100 : scenario.price} unit={scenario.downAmount === undefined ? '%' : '$'} onChange={n => changeScenario(scenario.downAmount === undefined ? 'downPercent' : 'downAmount', n)}/>
      <NumberField label="Interest rate" value={scenario.rate} max={25} unit="%" onChange={n => changeScenario('rate', n)}/><NumberField label="Loan term" value={scenario.years} min={1} max={40} integer unit="years" onChange={n => changeScenario('years', n)}/>
      <Choices label="Property tax input unit" value={scenario.annualTax === undefined ? 'percent' : 'amount'} choices={[["percent", '%'], ['amount', '$']]} onChange={mode => setScenario(s => mode === 'amount' ? { ...s, annualTax: estimate(s).tax * 12 } : (() => { const { annualTax, ...rest } = s; return { ...rest, taxPercent: Math.min(100, estimate(s).tax * 1200 / s.price) }; })())}/>
      <NumberField label="Property tax / year" value={scenario.annualTax ?? scenario.taxPercent} max={scenario.annualTax === undefined ? 100 : 1e8} unit={scenario.annualTax === undefined ? '%' : '$'} onChange={n => changeScenario(scenario.annualTax === undefined ? 'taxPercent' : 'annualTax', n)}/>
      {([['insurance', 'Home insurance / month', '$'], ['hoa', 'HOA / month', '$'], ['maintenancePercent', 'Maintenance reserve', '%'], ['pmiPercent', 'PMI rate', '%'], ['closingPercent', 'Closing cost allowance', '%']] as const).map(([key, label, unit]) => <NumberField key={key} label={label} value={scenario[key]} max={bounds[key][1]} unit={unit} onChange={n => changeScenario(key, n)}/>)}
    </Card><Card title="Your estimated monthly cost"><Amount label="Including ownership costs" amount={result.monthly}/>{[['Principal & interest', result.mortgage], ['Property taxes', result.tax], ['Home insurance', result.insurance], ['HOA & mortgage insurance', result.hoa + result.pmi], ['Maintenance reserve', result.maintenance], ['Estimated cash to close', result.cashToClose]].map(([label, value]) => <Row key={label} label={String(label)} value={money(Number(value))}/>)}<Note>{t('Planning estimate, not a lender quote or credit decision.')}</Note><MortgagePayoff scenario={scenario}/></Card>
    <Card title="Your finances"><NumberField label="Annual gross income" value={income} onChange={n => setIncome(n ?? 0)}/><NumberField label="Other debt payments / month" value={debts} onChange={n => setDebts(n ?? 0)}/><NumberField label="Purchase savings" value={savings} onChange={n => setSavings(n ?? 0)}/><Amount label="Income-based home budget" amount={budget.price}/><Note>{t('Uses the 28% housing and 36% total-debt planning benchmarks and purchase savings.')}</Note></Card>
    <BuyerDecisionTools savings={savings} cashToClose={result.cashToClose}/>
    <Button title="Save this scenario" onPress={() => { Keyboard.dismiss(); if (!ready) return; if (saved.length >= 3) return Alert.alert(t('Saved scenarios'), t('Remove a saved scenario to make room for another.')); const entry = { id: String(Date.now()), name: `${t('Home at')} ${money(scenario.price)}`, scenario: { ...scenario } }; setSaved(items => [...items, entry]); setScreen('saved'); }}/><Button title="Share estimate" secondary onPress={() => { void Share.share({ message: `HouseWorthIt\n${t('Home price')}: ${money(scenario.price)}\n${t('Monthly cost')}: ${money(result.monthly)}\n${t('Estimated cash to close')}: ${money(result.cashToClose)}\n${t('Planning estimate, not a lender quote or credit decision.')}\nhttps://www.houseworthit.com` }).catch(() => Alert.alert(t('Sharing unavailable'))); }}/><Button title="Explore personal-home deductions" secondary onPress={() => { setTaxMode('home'); setScreen('taxes'); }}/></>}
    {screen === 'investors' && <><Card><Note>{t('All starting figures are illustrative.')}</Note>{investorFields.map(([key, label, unit]) => <NumberField key={key} label={label} value={investor[key]} min={key === 'price' || key === 'years' ? 1 : 0} max={key === 'years' ? 40 : unit === '%' ? key === 'rate' ? 25 : 100 : 1e9} integer={key === 'years'} unit={unit} onChange={n => setInvestor(s => ({ ...s, [key]: n ?? 0 }))}/>)}</Card><Card title="Investment results"><Amount label="Monthly cash flow before tax" amount={investmentResult.cashFlow / 12}/>{[['Collected income / year', investmentResult.income], ['Net operating income (NOI)', investmentResult.noi], ['Initial cash invested', investmentResult.cashInvested]].map(([label, value]) => <Row key={label} label={String(label)} value={money(Number(value))}/>)}{([
      ['Cap rate', investmentResult.capRate, '%'], ['Cash-on-cash return', investmentResult.cashOnCash, '%'], ['Debt service coverage (DSCR)', investmentResult.dscr, '×'], ['Gross rental yield', investmentResult.grossYield, '%'], ['Gross rent multiplier (GRM)', investmentResult.grm, '×'], ['Loan-to-value (LTV)', investmentResult.ltv, '%'], ['Debt yield', investmentResult.debtYield, '%'], ['Operating expense ratio', investmentResult.expenseRatio, '%'], ['Break-even occupancy', investmentResult.breakEven, '%'], ['Yield on total cost', investmentResult.yieldOnCost, '%'], ['Monthly rent-to-price', investmentResult.rentToPrice, '%'],
    ] as [string, number | null, string][]).map(([label, value, unit]) => <Row key={label} label={label} value={value === null ? t('N/A') : `${(value * (unit === '%' ? 100 : 1)).toFixed(2)}${unit}`}/>)}<Note>{t('Cash flow includes capital reserves; NOI excludes reserves, financing, depreciation and taxes on income. Ratios do not guarantee returns.')}</Note></Card><Button title="Explore rental deductions" onPress={() => { setTaxMode('rental'); setScreen('taxes'); }}/></>}
    <View style={screen === 'taxes' ? styles.taxPanels : styles.hidden}><Choices label="Property use" value={taxMode} choices={[["home", 'Personal home'], ['rental', 'Residential rental']]} onChange={setTaxMode}/><Note>{t('U.S. federal rules for 2026. Deductions reduce taxable income, not taxes dollar for dollar. These estimates do not calculate a refund.')}</Note><View style={taxMode === 'home' ? styles.taxPanels : styles.hidden}><PersonalTaxes scenario={scenario} income={income} openWebsite={openWebsite}/></View><View style={taxMode === 'rental' ? styles.taxPanels : styles.hidden}><RentalTaxes assumptions={investor} openWebsite={openWebsite}/></View></View>
    {screen === 'saved' && <>{saved.length === 0 ? <Card><Note>{t('Save up to three home scenarios on this device. They are separate from your website scenarios.')}</Note><Button title="Home calculator" onPress={() => setScreen('home')}/></Card> : saved.map(item => { const result = estimate(item.scenario); return <Card key={item.id} title={item.name}><Amount label="Monthly cost" amount={result.monthly}/><Row label="Estimated cash to close" value={money(result.cashToClose)}/><Button title="Load scenario" onPress={() => { setScenario({ ...item.scenario }); setScreen('home'); }}/><Button title="Remove" secondary onPress={() => Alert.alert(t('Remove saved scenario?'), item.name, [{ text: t('Cancel'), style: 'cancel' }, { text: t('Remove'), style: 'destructive', onPress: () => setSaved(items => items.filter(s => s.id !== item.id)) }])}/></Card>; })}<Note>{t('Only saved scenarios and your preferences are stored on this device. Current unsaved inputs reset when the app restarts.')}</Note></>}
    {screen === 'settings' && <>
      <Card title="Preferences">
        <Choices label="Appearance" value={appearance} choices={[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]} onChange={setAppearance}/>
        <Choices label="Language" value={language} choices={[['en', 'English'], ['es', 'Español']]} onChange={setLanguage}/>
      </Card>
      <Card title="Privacy policy">
        <Label>{t('ABLEST SOLUTIONS LLC operates HouseWorthIt. The calculators process your entries on your device. You can use them offline without an account.')}</Label>
        <Label>{t('This app saves your language, appearance and any home scenarios you choose to keep on this device. To delete a scenario, open Saved and choose Remove. Unsaved entries reset when you restart the app.')}</Label>
        <Label>{t('When you choose Share estimate, your device lets you select the app and recipient for the summary. Opening your HouseWorthIt account takes you to the website in your browser, where you can manage your profile, documents and account deletion.')}</Label>
        <Button title="Read the privacy policy online" secondary onPress={() => { void openWebsite('/mobile-privacy'); }}/>
      </Card>
      <Card title="Help & contact">
        <Label>{t('For help with HouseWorthIt or a privacy request, contact the support team.')}</Label>
        {supportEmail && <>
          <Text selectable style={[styles.label, { color: colors.text }]}>{supportEmail}</Text>
          <Button title="Email support" onPress={() => {
            void Linking.openURL(`mailto:${supportEmail}?subject=${encodeURIComponent(t('HouseWorthIt app support'))}`)
              .catch(() => Alert.alert(t('Unable to open your email app'), supportEmail));
          }}/>
        </>}
        <Button title="Open the support page" secondary onPress={() => { void openWebsite('/mobile-support'); }}/>
      </Card>
      <Card title="Your account">
        <Note>{t('Sign in, edit your profile, change your photo and manage documents on the HouseWorthIt website. Account pages open in your browser; calculator inputs stay in this app.')}</Note>
        <Button title="Profile & documents" onPress={() => { void openWebsite('/account'); }}/>
        <Button title="Install the web app" secondary onPress={() => { void openWebsite('/install'); }}/>
      </Card>
      <Card title="About this app">
        <Note>{t('The native calculators work offline. Account features and IRS source links need an internet connection. Native scenarios do not sync with the website.')}</Note>
        <Note>{t('Financial and tax results are planning estimates. Verify your circumstances with a qualified professional before borrowing, investing or filing taxes.')}</Note>
        <Label>HouseWorthIt · 1.0.0</Label>
      </Card>
    </>}
    {storageError && <Note>{t('Device storage is unavailable. Your saved changes may not survive restarting the app.')}</Note>}
    </ScrollView></KeyboardAvoidingView><View style={[styles.tabBar, { borderColor: colors.border, backgroundColor: colors.card }]}>{tabs.map(([key, label, icon]) => <Pressable accessibilityRole="tab" accessibilityLabel={t(label)} accessibilityState={{ selected: screen === key }} key={key} onPress={() => { Keyboard.dismiss(); setScreen(key); }} style={styles.tab}><Text style={{ fontSize: 22, color: screen === key ? colors.accent : colors.muted }}>{icon}</Text><Text style={{ fontSize: 10, color: screen === key ? colors.text : colors.muted, fontWeight: screen === key ? '700' : '400' }}>{t(label)}</Text></Pressable>)}</View></SafeAreaView></UI.Provider>;
}

const investorFields: [keyof typeof investorDefaults, string, string][] = [['price', 'Purchase price', '$'], ['downPercent', 'Down payment', '%'], ['rate', 'Interest rate', '%'], ['years', 'Loan term', 'years'], ['closing', 'Closing costs', '$'], ['rehab', 'Initial renovation', '$'], ['reserves', 'Initial cash reserve', '$'], ['rent', 'Monthly rent (all units)', '$'], ['otherIncome', 'Other monthly income', '$'], ['vacancy', 'Vacancy & collection loss', '%'], ['management', 'Management fee (% of collected income)', '%'], ['taxes', 'Property taxes / year', '$'], ['insurance', 'Insurance / year', '$'], ['hoa', 'HOA / month', '$'], ['utilities', 'Owner utilities / month', '$'], ['repairs', 'Repairs & other costs / month', '$'], ['capex', 'Capital reserve / month', '$']];
const standard: Record<TaxFilingStatus, number> = { single: 16100, joint: 32200, head: 24150, separate: 16100 };
function PersonalTaxes({ scenario, income, openWebsite }: { scenario: Scenario; income: number; openWebsite: (path: string) => Promise<void> }) {
  const { t, money } = useContext(UI); const [filing, setFiling] = useState<TaxFilingStatus>('single'); const [magi, setMagi] = useState<number | null>(null); const [otherTaxes, setOtherTaxes] = useState(0); const [otherDeductions, setOtherDeductions] = useState(0); const [standardOverride, setStandard] = useState<number | null>(null);
  const loan = estimate(scenario); const result = personalTaxEstimate({ loan: loan.principal, rate: scenario.rate, years: scenario.years, annualPropertyTax: loan.tax * 12, filingStatus: filing, magi: magi ?? income, otherStateLocalTaxes: otherTaxes, otherItemizedDeductions: otherDeductions, standardDeduction: standardOverride ?? undefined });
  return <><Card title="Personal-home assumptions"><Choices label="Filing status" value={filing} choices={[["single", 'Single'], ['joint', 'Married filing jointly'], ['head', 'Head of household'], ['separate', 'Married filing separately']]} onChange={value => { setFiling(value); setStandard(null); }}/><NumberField label="Modified adjusted gross income (MAGI)" value={magi ?? income} onChange={setMagi}/><Note>{t('Replace the example gross income with your tax MAGI.')}</Note><NumberField label="Other state & local taxes / year" value={otherTaxes} onChange={n => setOtherTaxes(n ?? 0)}/><Note>{t('Include eligible income OR sales taxes and other property taxes. Exclude this home.')}</Note><NumberField label="Other eligible itemized deductions" value={otherDeductions} onChange={n => setOtherDeductions(n ?? 0)}/><Note>{t('Use eligible amounts after limits, including the 2026 charity floor. Exclude taxes and mortgage interest counted separately.')}</Note><NumberField label="Standard deduction used" value={standardOverride ?? standard[filing]} onChange={setStandard}/><Note>{t('Adjust the base standard deduction for age, blindness or dependent status. Enter 0 if filing separately and your spouse itemizes.')}</Note></Card><Card title="Potential property deductions"><Amount label="Mortgage interest + eligible property tax" amount={result.propertyDeductions}/><Row label="Mortgage interest after debt limit" value={money(result.deductibleInterest)}/><Row label="Property tax within remaining SALT limit" value={money(result.deductiblePropertyTax)}/><Row label="Your combined SALT limit" value={money(result.saltCap)}/><Amount label="Additional deduction from this home" amount={result.additionalDeduction}/><Note>{t('Compares the larger standard or itemized deduction with and without this home. Before the 2026 high-income itemized-deduction reduction and other limits. Not tax savings.')}</Note><Note>{t('Uses 12 payments on one qualified acquisition mortgage. Actual tax-year interest can differ. Mortgage insurance, points, other mortgages, AMT and state taxes are not modeled.')}</Note></Card><Button title="Tax assumptions & IRS sources" secondary onPress={() => { void openWebsite('/#home-tax-deductions'); }}/></>;
}
type RentalKey = 'annualIncome' | 'annualInterest' | 'annualPropertyTax' | 'annualInsurance' | 'annualHoa' | 'annualUtilities' | 'annualManagement' | 'annualRepairs' | 'otherAnnualExpenses';
function RentalTaxes({ assumptions: s, openWebsite }: { assumptions: InvestorInput; openWebsite: (path: string) => Promise<void> }) {
  const { t, money } = useContext(UI);
  const [basisMode, setBasisMode] = useState<'estimate' | 'manual'>('estimate');
  const [manualBasis, setManualBasis] = useState<number | null>(null);
  const [landAllocation, setLandAllocation] = useState<number | null>(null);
  const [landUnit, setLandUnit] = useState<LandAllocationUnit>('percent');
  const [service, setService] = useState<'prior' | 'current'>('prior'); const [month, setMonth] = useState(1); const [overrides, setOverrides] = useState<Partial<Record<RentalKey, number>>>({});
  const landLimit = landUnit === 'percent' ? 100 : s.price;
  const invalidLand = landAllocation !== null && landAllocation > landLimit;
  const allocation = estimateBuildingBasis(s.price, invalidLand ? null : landAllocation, landUnit);
  const basis = basisMode === 'manual' ? manualBasis : allocation?.buildingBasis ?? null;
  function changeBasisMode(mode: 'estimate' | 'manual') {
    if (mode === 'manual' && manualBasis === null) setManualBasis(allocation?.buildingBasis ?? null);
    setBasisMode(mode);
  }
  function changeLandUnit(unit: LandAllocationUnit) {
    if (landAllocation !== null && unit !== landUnit) setLandAllocation(unit === 'amount' ? s.price * (landAllocation / 100) : landAllocation / s.price * 100);
    setLandUnit(unit);
  }
  const r = investment(s); const loan = mortgageTaxYear(r.loan, s.rate, s.years);
  const amounts: Record<RentalKey, number> = { annualIncome: r.income, annualInterest: loan.annualInterest, annualPropertyTax: s.taxes, annualInsurance: s.insurance, annualHoa: s.hoa * 12, annualUtilities: s.utilities * 12, annualManagement: r.income * s.management / 100, annualRepairs: 0, otherAnnualExpenses: 0, ...overrides };
  const result = basis === null ? null : rentalTaxEstimate({ loan: r.loan, rate: s.rate, years: s.years, ...amounts, buildingBasis: basis, firstServiceMonth: service === 'prior' ? null : month });
  const labels: [RentalKey, string][] = [['annualIncome', 'Rental income received / year'], ['annualInterest', 'Rental mortgage interest / year'], ['annualPropertyTax', 'Rental property tax / year'], ['annualInsurance', 'Rental insurance / year'], ['annualHoa', 'Deductible rental HOA / year'], ['annualUtilities', 'Rental utilities / year'], ['annualManagement', 'Rental management fees / year'], ['annualRepairs', 'Qualifying repairs paid / year'], ['otherAnnualExpenses', 'Other eligible rental expenses / year']];
  return <><Card title="Rental tax assumptions">
    <Choices label="Building basis method" value={basisMode} choices={[["estimate", 'Estimate from purchase price'], ['manual', 'Enter building basis directly']]} onChange={changeBasisMode}/>
    {basisMode === 'estimate' ? <>
      <Row label="Purchase price from investor calculator" value={money(s.price)}/>
      <Choices label="Land allocation unit" value={landUnit} choices={[["percent", '% of purchase price'], ['amount', 'Dollar amount']]} onChange={changeLandUnit}/>
      <NumberField key={landUnit} label="Land allocation" value={landAllocation} unit={landUnit === 'percent' ? '%' : '$'} onChange={setLandAllocation} nullable/>
      <Note>{t('Use the land share at purchase from an appraisal, or the land-to-total ratio on your property-tax assessment. No land percentage is assumed.')}</Note>
      {landUnit === 'amount' && <Note>{t('Enter the part of the purchase price allocated to land, not a raw assessed land value.')}</Note>}
      {invalidLand && <View accessibilityRole="alert"><Note>{t('Land allocation cannot exceed the purchase price. Check the amount or percentage.')}</Note></View>}
      {allocation && <><Amount label="Estimated building basis" amount={allocation.buildingBasis}/><RentalGraphic title="Land & building split" items={[{ label: 'Building', amount: allocation.buildingBasis, tone: 'building' }, { label: 'Land', amount: allocation.landAmount, tone: 'land' }]}/></>}
      <Note>{t('Purchase price minus allocated land cost. For eligible closing costs, improvements or other basis adjustments, enter your building basis directly.')}</Note>
    </> : <><NumberField label="Depreciable building basis · excludes land" value={manualBasis} onChange={setManualBasis} nullable/><Note>{t('Enter building basis excluding land. No land value is guessed.')}</Note></>}
    <Choices label="Ready and available for rent" value={service} choices={[["prior", 'Before 2026 · full year'], ['current', 'First placed in service in 2026']]} onChange={setService}/>{service === 'current' && <NumberField label="Service month (1 = January, 12 = December)" value={month} min={1} max={12} integer unit="" onChange={n => setMonth(n ?? 1)}/>}<Note>{t('Service month changes depreciation only. Review all annual amounts for the actual rental period. Interest starts with 12 payments; repairs start at 0.')}</Note>{labels.map(([key, label]) => <NumberField key={key} label={label} value={amounts[key]} onChange={n => setOverrides(values => ({ ...values, [key]: n ?? 0 }))}/>)}<Button title="Reset annual tax amounts" secondary onPress={() => setOverrides({})}/></Card><Card title="Estimated eligible rental deductions">{result ? <><Amount label="Before individual deduction and loss limitations" amount={result.totalDeductions}/><RentalGraphic title="Annual deduction breakdown" items={[{ label: 'Rental mortgage interest', amount: result.annualInterest, tone: 'interest' }, { label: 'Eligible operating expenses', amount: result.ordinaryExpenses, tone: 'expenses' }, { label: 'Building depreciation', amount: result.depreciation, tone: 'building' }]}/><Amount label="Rental income after modeled deductions" amount={result.taxableRentalIncome}/><Note>{t('A rental loss is not automatically deductible against salary. Passive-activity and at-risk rules may suspend losses.')}</Note></> : <Note>{t(basisMode === 'estimate' ? 'Enter the land allocation to see your estimate.' : 'Add the building basis to see your estimate.')}</Note>}<Note>{t('Assumes 100% residential rental use and ordinary 27.5-year building depreciation. First-year depreciation uses the mid-month convention. Land, principal, reserves and capital improvements are not current expenses.')}</Note><Note>{t('Mixed use, conversions, ADS, QBI, NIIT, sales and individual loss limits are outside this model.')}</Note></Card><Button title="Tax assumptions & IRS sources" secondary onPress={() => { void openWebsite('/investors#rental-tax-deductions'); }}/></>;
}
