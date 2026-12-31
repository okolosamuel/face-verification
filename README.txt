Login system with face verification (HTML, CSS, JavaScript)

Run: unzip everything, then double-click index.html (Chrome). No internet needed.
Face ID / screen lock login and phones need an HTTPS host.

index.html     log in
register.html  create account
verify.html    face verification
dashboard.html the account page

Demo only: accounts are saved in this browser and every check can be bypassed by
someone technical. Real KYC needs a server, a database, ID document checks and a
certified liveness provider.

Phones: put the folder on an HTTPS host (Netlify, Vercel) and open that link.
After your first face verification, tap "Turn on Face ID / screen lock login".
iPhone uses Face ID or Touch ID. Android uses whatever unlock it allows for
passkeys (often fingerprint or PIN, not always face). The website cannot choose.
