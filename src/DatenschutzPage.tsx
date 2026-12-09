export default function DatenschutzPage() {
  return (
    <div className="legal-body">
      <section className="legal-section">
        <h2>Verantwortlicher</h2>
        <div className="legal-operator">
          <address>
            <strong>Artur Goldmann</strong>
            <br />
            Tribünenweg 34 F
            <br />
            22111 Hamburg
            <br />
            Deutschland
          </address>
        </div>
        <p>
          E-Mail für Datenschutzanfragen:{' '}
          <a href="mailto:webmaster@billapp.de">webmaster@billapp.de</a>
        </p>
        <p>
          Billapp ist eine private Website von einer Privatperson. Es handelt sich
          nicht um ein Unternehmen und es wird kein Geschäftsbetrieb betrieben.
        </p>
      </section>

      <section className="legal-section">
        <h2>Hosting und Server-Logs</h2>
        <p>
          Diese Website wird über GitHub Pages gehostet (GitHub, Inc., 88 Paternoster
          Row, Dublin 1, Irland). Bei der Bereitstellung der Website werden technische
          Zugriffsdaten im Rahmen der Server-Logs verarbeitet, insbesondere
          IP-Adresse, Datum/Uhrzeit, abgerufene Seite und Browsertyp. Diese werden
          von GitHub zu Sicherheits- und Betriebszwecken verarbeitet.
        </p>
        <p>
          GitHub nennt für diese Server-Logs keine konkrete, offiziell dokumentierte
          Speicherdauer; die Daten werden nach den dortigen Vorgaben und Zwecken
          behandelt. Mit dem Aufruf der Website kommt es zu einer Übertragung der
          genannten Daten an GitHub. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO
          (berechtigtes Interesse an der funktionsfähigen Bereitstellung und
          Absicherung der Website).
        </p>
      </section>

      <section className="legal-section">
        <h2>Supabase (Authentifizierung und Datenbank)</h2>
        <p>
          Für Benutzerkonten, Anmeldung und die Speicherung von Rechnungsdaten wird
          der Dienst Supabase eingesetzt. Die Datenbank des Projekts „Billapp" wird
          in der AWS-Region <strong>eu-west-1</strong> (West EU / Irland) betrieben.
          Supabase wird als Auftragsverarbeiter für die Datenverarbeitung im Rahmen
          des Betriebs von Billapp genutzt.
        </p>
        <p>
          Bei der Anmeldung mit E-Mail und Passwort werden die E-Mail-Adresse und ein
          zur Anmeldung erforderliches Passwort an Supabase übermittelt. Das Passwort
          wird dabei nicht im Klartext gespeichert; die Authentifizierung erfolgt
          über Supabase. Rechnungsdaten, Kundendaten und Einstellungen werden in der
          von Supabase bereitgestellten Datenbank gespeichert und nur für den
          jeweiligen angemeldeten Benutzer zugänglich gemacht.
        </p>
        <h3>Datenstandort und Unterauftragnehmer</h3>
        <p>
          Die primäre Datenbankregion Irland (eu-west-1) ist eine EU-/EWR-Region.
          Davon zu unterscheiden sind mögliche internationale Zugriffe: Supabase
          kann über internationale Support-Personal und Subauftragnehmer auf Systeme
          außerhalb der EU zugreifen, soweit dies für Betrieb, Wartung und
          Störungsfallbearbeitung erforderlich ist. Solche Zugriffe sind unter den
          Anforderungen des Auftragsverarbeitungsvertrags (einschließlich einschlägiger
          zusätzlicher Maßnahmen bzw. Standardvertragsklauseln) geregelt.
        </p>
        <h3>Rechtsgrundlagen</h3>
        <ul>
          <li>
            <strong>Anmeldung / Benutzerkonto:</strong> Art. 6 Abs. 1 lit. b DSGVO
            (Vertragserfüllung bzw. vorvertragliche Maßnahmen), soweit eine Nutzung
            im Rahmen eines Vertrags vorliegt; andernfalls lit. f (berechtigtes
            Interesse an der Ermöglichung der Anmeldung).
          </li>
          <li>
            <strong>Rechnungs- und Kundendaten:</strong> Art. 6 Abs. 1 lit. b DSGVO
            (Erfüllung vertraglicher Pflichten), soweit die Daten für die vertraglich
            vereinbarten Leistungen bzw. Buchhaltung benötigt werden. Soweit
            gesetzliche Pflichten eine Verarbeitung verlangen, ist
            Art. 6 Abs. 1 lit. c DSGVO maßgeblich.
          </li>
          <li>
            <strong>Technische Speicherung / Sicherheit:</strong> Art. 6 Abs. 1 lit. f
            DSGVO (berechtigtes Interesse an Betrieb, Sicherheit und Missbrauchs-
            prävention).
          </li>
        </ul>
        <p>
          Soweit eine Verarbeitung auf Grundlage einer Einwilligung erfolgt, ist
          Art. 6 Abs. 1 lit. a DSGVO einschlägig; eine Einwilligung ist nach der
          hier konfigurierten Technik nicht vorgesehen.
        </p>
      </section>

      <section className="legal-section">
        <h2>Cookies und lokale Speicherung</h2>
        <p>
          Diese Website setzt nach derzeitigem Stand <strong>keine eigenen
          Cookies</strong> und verwendet <strong>keine Tracking-Cookies</strong>. Es
          werden keine Werbe-, Affiliate- oder Analyse-Cookies eingesetzt.
        </p>
        <p>
          Für die Anmeldung und die Wiedererkennung der Benutzersitzung verwendet
          Supabase technisch notwendige Speicherung im Browser (localStorage bzw.
          sessionStorage), um die Anmeldung und Session zu verwalten. Diese
          Speicherung ist für die Funktion der Anmeldung erforderlich und wird nicht
          für Werbung oder Tracking genutzt; sie lässt sich über den privaten
          Browser-Modus bzw. durch Löschen der Website-Daten im Browser beeinflussen.
        </p>
        <p>
          Die Speicherung in localStorage/sessionStorage erfolgt technisch notwendig
          zur Anmeldung und zur Aufrechterhaltung der Sitzung. Sie ist damit nach
          § 25 Abs. 1 TDDDG als technisch notwendige Speicherung zu behandeln; ein
          Einwilligungsvorbehalt besteht hier nicht.
        </p>
        <p>
          Rechtsgrundlage für die technisch notwendige Speicherung ist Art. 6 Abs. 1
          lit. f DSGVO (berechtigtes Interesse an der funktionsfähigen Anmeldung);
          für die session-/localStorage-Speicherung zur Authentifizierung ist dies
          der maßgebliche Rahmen.
        </p>
      </section>

      <section className="legal-section">
        <h2>Verarbeitung von Rechnungs- und Kundendaten Dritter</h2>
        <p>
          Billapp speichert Rechnungs- und Kundendaten ausschließlich im Rahmen der
          von Supabase bereitgestellten Datenbank. Es werden keine solchen Daten an
          Werbe-, Analyse- oder sonstige externe Dienste zur Werbung oder Profilbildung
          übermittelt. Dritte, die im Rahmen des Betriebs im eingeschränkten Umfang
          auf Daten zugreifen können (z. B. Hosting-/Supabase-Betrieb und Support),
          sind als Auftragsverarbeiter bzw. Unterauftragnehmer zu behandeln und nur
          soweit beteiligt, wie es für den jeweiligen Zweck erforderlich ist.
        </p>
      </section>

      <section className="legal-section">
        <h2>Kein Tracking, keine Werbung</h2>
        <p>
          Billapp verwendet keine Analyse-, Werbe- oder Tracking-Dienste. Es gibt
          keine Affiliate-Links und keine werblichen Inhalte auf den Seiten.
        </p>
      </section>

      <section className="legal-section">
        <h2>Löschung und Speicherdauer</h2>
        <p>
          Daten werden nur so lange gespeichert, wie es für den Zweck der Verarbeitung,
          gesetzliche Pflichten oder gesetzliche Aufbewahrungspflichten erforderlich
          ist. Nach Wegfall der Zwecke werden Daten gelöscht, soweit keine gesetzlichen
          Aufbewahrungspflichten entgegenstehen.
        </p>
        <p>
          Die Löschung eines Benutzerkontos erfolgt technisch als <strong>echte,
          endgültige Löschung (Hard-Delete)</strong>: werden Konto, Profil, Rechnungen
          und Kundendaten gelöscht. Die Löschung läuft über einen serverseitigen
          Vorgang, der das Passwort erneut prüft und das Konto nur nach erfolgreicher
          Datenlöschung entfernt. Es handelt sich nicht um ein Zurückstellen in einen
          Soft-Delete-Status.
        </p>
        <p>
          Technisch stehen <strong>keine automatischen Aufbewahrungsfristen</strong>
          und <strong>keine Soft-Delete-/Papierkorb-Funktion</strong> zur Verfügung.
          Daten werden nicht von selbst nach einer festen Frist gelöscht und nicht
          vorübergehend archiviert.
        </p>
        <p>
          <strong>Abzugrenzen:</strong> Die technische Löschfunktion ist nicht mit
          rechtlichen Aufbewahrungspflichten gleichzusetzen. Ob und wie lange Rechnungen
          bzw. Rechnungspositionen gesetzlich aufzubewahren sind, ist eine rechtliche
          Frage und kann hier eine Aufbewahrung erfordern; eine entsprechende technische
          Lösung ist derzeit nicht vorgesehen und vor einem Produktivgang rechtlich zu
          klären.
        </p>
      </section>

      <section className="legal-section">
        <h2>Ihre Rechte</h2>
        <p>
          Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der
          Verarbeitung, Datenübertragbarkeit und Widerspruch, soweit die gesetzlichen
          Voraussetzungen vorliegen. Für die Ausübung wenden Sie sich an die oben
          genannte Kontaktadresse (E-Mail:{' '}
          <a href="mailto:webmaster@billapp.de">webmaster@billapp.de</a>).
        </p>
      </section>

      <section className="legal-section">
        <h2>Beschwerderecht</h2>
        <p>
          Sie haben das Recht, sich bei einer zuständigen Datenschutz-Aufsichtsbehörde
          zu beschweren. Zuständig ist die Aufsichtsbehörde des Bundeslandes, in dem
          Sie ihren gewöhnlichen Aufenthalt haben.
        </p>
      </section>
    </div>
  )
}