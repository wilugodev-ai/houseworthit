'use client';
import { useLanguage } from '../language';
import './registration-fields.css';

export default function RegistrationFields() {
  const { t } = useLanguage();
  return <fieldset className="registration-fields">
    <legend>{t('Contact details')}</legend>
    <p>{t('Phone and address are optional. You can add or update them in your profile anytime.')}</p>
    <label>{t('Phone number')}<input className="plain-input" name="phone" type="tel" autoComplete="tel" maxLength={40}/></label>
    <label>{t('Street address')}<input className="plain-input" name="addressLine1" autoComplete="address-line1" maxLength={160}/></label>
    <label>{t('Apartment, suite, or unit')}<input className="plain-input" name="addressLine2" autoComplete="address-line2" maxLength={160}/></label>
    <div className="registration-address-grid">
      <label>{t('City')}<input className="plain-input" name="city" autoComplete="address-level2" maxLength={100}/></label>
      <label>{t('State / Province / Region')}<input className="plain-input" name="region" autoComplete="address-level1" maxLength={100}/></label>
      <label>{t('ZIP / Postal code')}<input className="plain-input" name="postalCode" autoComplete="postal-code" maxLength={20}/></label>
      <label>{t('Country')}<input className="plain-input" name="country" autoComplete="country-name" maxLength={80}/></label>
    </div>
  </fieldset>;
}
