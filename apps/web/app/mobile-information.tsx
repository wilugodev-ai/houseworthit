'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ClientHeader } from './client-guide';
import { useLanguage } from './language';
import styles from './mobile-information.module.css';

function useCopy() {
  const { language } = useLanguage();
  return (english: string, spanish: string) => language === 'es' ? spanish : english;
}

function ContactEmail({ supportEmail }: { supportEmail: string }) {
  return <a href={`mailto:${supportEmail}`}>{supportEmail}</a>;
}

function InformationPage({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useLanguage();
  return <>
    <a className="skip" href="#main-content">{t('Skip to main content')}</a>
    <ClientHeader/>
    <main id="main-content" className={`wrap ${styles.page}`}>
      <article>
        <h1>{title}</h1>
        {children}
      </article>
    </main>
  </>;
}

export function MobilePrivacy({ supportEmail }: { supportEmail?: string }) {
  const text = useCopy();
  return <InformationPage title={text('Mobile app privacy policy', 'Política de privacidad de la aplicación móvil')}>
    <p>{text('Effective November 30, 2026. ABLEST SOLUTIONS LLC operates the HouseWorthIt mobile app.', 'Vigente desde el 30 de noviembre de 2026. ABLEST SOLUTIONS LLC opera la aplicación móvil HouseWorthIt.')}</p>

    <h2>{text('Calculator inputs and saved scenarios', 'Datos de las calculadoras y escenarios guardados')}</h2>
    <p>{text('The calculators process home prices, loan terms, income, debts, savings, and rental and tax assumptions on your device. You can use them offline without an account. HouseWorthIt does not receive those inputs when you use the native calculators.', 'Las calculadoras procesan en tu dispositivo los precios de viviendas, las condiciones de los préstamos, los ingresos, las deudas, los ahorros y los supuestos de alquiler e impuestos. Puedes usarlas sin conexión y sin una cuenta. HouseWorthIt no recibe esos datos cuando usas las calculadoras de la aplicación.')}</p>
    <p>{text('The app stores your language, appearance, and up to three home scenarios you choose to save on your device. Unsaved inputs reset when the app restarts. To delete a saved scenario, open Saved, choose Remove, and confirm. Your device’s backup settings may also preserve app data.', 'La aplicación guarda en tu dispositivo el idioma, la apariencia y hasta tres escenarios de vivienda que elijas conservar. Los datos sin guardar se restablecen al reiniciar la aplicación. Para borrar un escenario, abre Guardados, elige Eliminar y confirma. Las copias de seguridad de tu dispositivo también pueden conservar datos de la aplicación.')}</p>

    <h2>{text('When you share an estimate', 'Cuando compartes una estimación')}</h2>
    <p>{text('Share estimate opens your device’s share menu with the home price, estimated monthly cost, and estimated cash needed to close. You choose the destination. The app or person you send it to can keep a copy. HouseWorthIt does not use the native app for advertising or cross-app tracking.', 'Compartir estimación abre el menú de tu dispositivo con el precio de la vivienda, el costo mensual estimado y el efectivo estimado para el cierre. Tú eliges el destino. La aplicación o la persona que lo reciba puede conservar una copia. HouseWorthIt no utiliza la aplicación móvil para publicidad ni para rastrear tu actividad entre aplicaciones.')}</p>

    <h2>{text('Optional website account', 'Cuenta opcional en el sitio web')}</h2>
    <p>{text('Profile & documents opens the HouseWorthIt website in your browser. If you use that service, the website stores the account information you provide, such as your name and email, to sign you in. It stores contact and financial profile details, a profile photo, and documents you choose to add so you can access them later. Choosing Google sign-in sends your sign-in request to Google. Native scenarios stay separate from your web account.', 'Perfil y documentos abre el sitio web de HouseWorthIt en tu navegador. Si usas ese servicio, el sitio guarda la información de cuenta que proporcionas, como tu nombre y correo electrónico, para que puedas iniciar sesión. También guarda los datos de contacto y de tu perfil financiero, la foto de perfil y los documentos que decidas añadir para consultarlos después. Si eliges iniciar sesión con Google, tu solicitud se envía a Google. Los escenarios de la aplicación se guardan por separado de tu cuenta web.')}</p>
    <p>{text('To delete your website account, sign in, choose “Delete my account,” and confirm “Permanently delete my account and documents.” This removes your active account, profile, sessions, and uploaded documents. Any server backups follow their own retention schedule.', 'Para eliminar tu cuenta web, inicia sesión, selecciona «Eliminar mi cuenta» y confirma «Eliminar permanentemente mi cuenta y documentos». Esto elimina la cuenta activa, el perfil, las sesiones y los documentos que subiste. Las copias de seguridad del servidor, si existen, siguen su propio plazo de conservación.')} <Link href="/account">{text('Open my website account', 'Abrir mi cuenta web')}</Link></p>

    <h2>{text('Privacy questions', 'Consultas sobre privacidad')}</h2>
    <p>{supportEmail && <>{text('For a privacy or deletion request, email ABLEST SOLUTIONS LLC at', 'Para una consulta de privacidad o una solicitud de eliminación, escribe a ABLEST SOLUTIONS LLC a')} <ContactEmail supportEmail={supportEmail}/>. </>}{text('If you contact support, we use your email address and message to respond.', 'Si contactas con soporte, usamos tu dirección de correo y tu mensaje para responderte.')}</p>
    <Link href="/mobile-support">{text('Mobile app support', 'Ayuda para la aplicación móvil')}</Link>
  </InformationPage>;
}

export function MobileSupport({ supportEmail }: { supportEmail?: string }) {
  const text = useCopy();
  return <InformationPage title={text('Mobile app support', 'Ayuda para la aplicación móvil')}>
    <p>{supportEmail && <>{text('For help with HouseWorthIt, email', 'Para obtener ayuda con HouseWorthIt, escribe a')} <ContactEmail supportEmail={supportEmail}/>. </>}{text('Include your device model, your app version from Settings, and what happened. A description of the problem is enough. Please leave out passwords, documents, and financial account numbers.', 'Incluye el modelo de tu dispositivo, la versión que aparece en Ajustes y lo que ocurrió. Basta con describir el problema. Por favor, omite contraseñas, documentos y números de cuentas financieras.')}</p>

    <h2>{text('Find a saved estimate', 'Cómo encontrar una estimación guardada')}</h2>
    <p>{text('On the Home tab, choose Save this scenario. Open Saved on the same device, then choose Load scenario to change the numbers or Remove to delete it. You can keep up to three home scenarios at a time.', 'En la pestaña Inicio, selecciona Guardar este escenario. Abre Guardados en el mismo dispositivo y elige Cargar escenario para cambiar los valores o Eliminar para borrarlo. Puedes guardar hasta tres escenarios de vivienda a la vez.')}</p>

    <h2>{text('Use your website account', 'Cómo usar tu cuenta web')}</h2>
    <p>{text('The calculators work offline. For your website profile or documents, connect to the internet, open Settings, and choose Profile & documents. Sign in through the browser. Estimates saved on your phone stay in the native app.', 'Las calculadoras funcionan sin conexión. Para acceder a tu perfil web o a tus documentos, conéctate a internet, abre Ajustes y elige Perfil y documentos. Inicia sesión en el navegador. Las estimaciones guardadas en el teléfono se conservan en la aplicación móvil.')} <Link href="/account">{text('Open my website account', 'Abrir mi cuenta web')}</Link></p>
    <Link href="/mobile-privacy">{text('Mobile app privacy policy', 'Política de privacidad de la aplicación móvil')}</Link>
  </InformationPage>;
}
