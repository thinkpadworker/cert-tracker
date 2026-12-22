# Security notes

CertTrack is a static site with no server. That rules out whole classes of bugs (no database to leave open, no API keys to leak, no server-side request forgery), but it also limits what a login can do. This file explains what the app protects, what it doesn't, and the research behind each choice.

## Why this file exists

Studies of AI-built ("vibe-coded") apps keep finding the same problems:

- A 2026 audit of 200 deployed apps built with Claude Code and Lovable found **91.0% had at least one vulnerability** and **65.77% of the flaws were Critical or High**, mostly broken access control, injection and authentication failures. Better prompts and agent setups reduced the flaws but did not remove them. [1]
- Veracode's 2025 test of 80 coding tasks found **about 45% of AI-generated code samples failed security tests**. [2]
- Real incidents: Lovable-generated sites shipped with database row-level security too weak to stop strangers reading or writing tables (CVE-2025-48757, CVSS 9.3) [3], and the Tea app left a Firebase storage bucket public, exposing tens of thousands of ID photos [4].
- LLMs sometimes suggest packages that don't exist, and attackers can register those names ("slopsquatting"). A study of 576,000 code samples found hallucination rates of 5.2% for commercial models and 21.7% for open-source ones. [5]

So every item below was checked by hand, not assumed.

## What the login protects

| Threat | Protected? | How |
|---|---|---|
| Another person on the same device reading your progress | **Yes** | Each account's data is encrypted with AES-GCM using a key derived from your password (PBKDF2-HMAC-SHA256, **600,000 iterations**, the OWASP recommendation [6]). The password is never stored. |
| Someone copies the browser data and guesses passwords offline | **Slowed down** | Each guess costs 600,000 hash rounds. The 15-character minimum follows NIST SP 800-63B-4 for single-factor passwords [7]. A weak password can still be cracked. |
| Guessing in the sign-in form | **Slowed down** | Locks for 60 seconds after 5 wrong tries (the same limit as the CollegeTickets verify step). This is a speed bump only, since anyone with the device can edit browser storage. |
| Forgetting your password | **Not recoverable** | There is no server to reset it, so the data cannot be decrypted. Back up from the Cards tab. |
| Syncing between devices, or a "real" login | **No** | That needs a server. See CollegeTickets for the server-side pattern (hashed passwords, cookie auth, role policies). |

Other notes:
- Account emails are stored unencrypted so the sign-in screen can find your account. That's not a secret on a shared device anyway.
- While a tab is open, the key is kept in `sessionStorage` so a reload doesn't sign you out. It is cleared when the tab closes or you sign out. OWASP warns that anything in web storage can be stolen by an XSS bug [8], which is why the CSP and escaping below matter.
- Backups you download are **not** encrypted. Treat the file like the data itself.
- The password rules don't require symbols, because NIST says not to impose composition rules. Passwords up to 128 characters are allowed, including spaces. [7]
- Wrong email and wrong password give the same message, "Wrong email or password."

## Checklist of fixes in this version

- **Content-Security-Policy** in a `<meta>` tag, first in `<head>`. GitHub Pages can't send custom headers, so a meta tag is the only option [9][10]. The policy allows only this site's own scripts and styles, with no inline code and no plugins. To make that work, the progress bars now get their width from JavaScript instead of `style=""`. Limitation: `frame-ancestors` (clickjacking protection) and reporting can't be set from a meta tag [10].
- **External links** use `rel="noopener noreferrer"` (reverse-tabnabbing protection). Modern browsers imply `noopener`, but OWASP and CWE-1022 still recommend setting it explicitly [11][12].
- **All URLs and user text** are HTML-escaped before they go into the page, including catalog links, and including data restored from a backup.
- **Backup restore** checks the file's shape and refuses files over 5 MB.
- **No third-party scripts and no npm packages.** That means nothing to typosquat or slopsquat [5] and nothing to pin with Subresource Integrity.
- **No secrets in the code**: no API keys and no backend.
- **The service worker** only caches same-origin GET requests. It deletes old caches when it updates and never caches your data, which lives in localStorage, encrypted.

## Sources

1. Deng, Fan, Meng. *Understanding the (In)Security of Vibe-Coded Applications.* arXiv:2606.23130, 2026. https://arxiv.org/abs/2606.23130
2. Veracode 2025 GenAI Code Security Report, as summarized by SecurityWeek: https://www.securityweek.com/vibe-coded-apps-riddled-with-exploitable-security-flaws/ and Kaspersky: https://www.kaspersky.com/blog/vibe-coding-2025-risks/54584/
3. NVD, CVE-2025-48757 (Lovable row-level security bypass): https://nvd.nist.gov/vuln/detail/CVE-2025-48757
4. SANS ISC, *Securing Firebase: Lessons Re-Learned from the Tea Breach*: https://isc.sans.edu/diary.html?date=2025-07-30
5. Spracklen et al., *We Have a Package for You! A Comprehensive Analysis of Package Hallucinations by Code Generating LLMs* (USENIX Security 2025): https://arxiv.org/abs/2406.10279
6. OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
7. NIST SP 800-63B-4, Passwords: https://pages.nist.gov/800-63-4/sp800-63b/passwords
8. OWASP Web Security Testing Guide, *Testing Browser Storage*: https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/11-Client-side_Testing/12-Testing_Browser_Storage and the HTML5 Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html
9. GitHub Community, *HTTP Headers on Pages*: https://github.com/orgs/community/discussions/54257
10. MDN, Content Security Policy: https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP and HTMHell, *Security headers using `<meta>`*: https://htmhell.dev/adventcalendar/2023/7/
11. OWASP, Reverse Tabnabbing: https://owasp.org/www-community/attacks/Reverse_Tabnabbing
12. MITRE CWE-1022: https://cwe.mitre.org/data/definitions/1022.html
