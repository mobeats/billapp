export default function ImpressumPage() {
  return (
    <div className="legal-body">
      <section className="legal-section">
        <h2>Angaben gemäß § 5 DDG</h2>
        <p>
          Billapp ist eine private Website und wird von einer Privatperson betrieben,
          nicht von einem Unternehmen.
        </p>

        <div className="legal-operator">
          <h3>Betreiber</h3>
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

        <h3>Kontakt</h3>
        <p>
          E-Mail:{' '}
          <a href="mailto:webmaster@billapp.de">webmaster@billapp.de</a>
        </p>
      </section>
    </div>
  )
}