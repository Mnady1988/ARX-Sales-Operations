# ARX Sales Operations

The ARX sales back-office: deals, clients and their documents, commission and incentive statements for sales, managers, directors and brokers, and printable reservation forms.

It is a single web page hosted on GitHub Pages. All data lives in **Firebase** (Firestore) and is only reachable after signing in with an approved email. **No client data is stored in this repository.**

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app |
| `shim.js` | Connects the app to Firebase (sign-in, database, document storage, downloads) |
| `firebase-config.js` | Your Firebase project settings – fill this in once |
| `firestore.rules` | Security rules: only emails listed in `admins` can read or write |
| `reservation-form.jpg` | The blank ARX reservation form used for printing |

## One-time setup

1. **Create the Firebase project** – go to <https://console.firebase.google.com>, *Add project* (Google Analytics not needed).
2. **Turn on sign-in** – *Build → Authentication → Get started → Email/Password → Enable*. Then *Users → Add user* with your email and a password.
3. **Create the database** – *Build → Firestore Database → Create database*, choose a location (e.g. `europe-west1`), start in **production mode**.
4. **Paste the rules** – *Firestore → Rules*, replace everything with the contents of `firestore.rules`, *Publish*.
5. **Approve your email** – *Firestore → Data → Start collection* `admins`, document ID = your email exactly (e.g. `nady@arxeg.com`), add any field (e.g. `role` = `owner`). Repeat for every person who should have access.
6. **Register the web app** – *Project settings → Your apps → Web (</>)*, give it a name, then copy `apiKey`, `authDomain`, `projectId` and `appId` into `firebase-config.js`.
7. **Allow the GitHub domain** – *Authentication → Settings → Authorized domains → Add domain* `mnady1988.github.io`.
8. **Turn on GitHub Pages** – repo *Settings → Pages → Deploy from a branch → `main` / root*. The site opens at `https://mnady1988.github.io/ARX-Sales-Operations/`.

## Moving the data from the Claude version

1. In the Claude version open **Policy → Backup & restore → Download full backup**. This saves one `.json` file with every deal, client (with documents), team member, broker and the policy. Keep it private – it contains client data. **Do not commit it to this repository.**
2. Sign in to the GitHub version, open **Policy → Backup & restore → Restore from backup…**, pick the file and press **Restore now**.

## Notes

- Documents (ID copies, signed forms, receipts) are stored inside Firestore in small parts, so the free **Spark** plan is enough – no credit card needed. Max 15 MB per file; Spark gives 1 GB of storage in total.
- Anyone can open the page, but without an approved email they only see the sign-in screen and cannot read or change any data.
- Commission rules are edited in the app (**Policy** tab), not in code.
