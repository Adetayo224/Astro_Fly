# Astro_Fly

Drone shoot booking app for **Astro_Fly**, a service of Samfred Robotics Ltd (Ogbomoso, Nigeria).
Customers pick a drone, fill a four step booking form, choose whether they bring their own drone pilot or want us
to match one (+₦10,000), pay by bank transfer, and get email confirmations.
The team manages bookings, payments, emails and team access from a protected dashboard at `/admin`.
It installs on Android and iPhone home screens as an app (PWA).

Built with Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, shadcn/ui, React Three Fiber
+ drei + postprocessing, Framer Motion, GSAP ScrollTrigger + Lenis, React Hook Form + Zod, Supabase, Resend +
React Email.

---

## 1. Run it locally

Requires Node.js 20.9 or newer.

```bash
cd astro-fly
npm install
cp .env.example .env.local   # then fill in the keys (see section 2)
npm run dev
```

Open http://localhost:3000. To try it on a phone on the same Wi-Fi, open `http://YOUR_COMPUTER_IP:3000`
(the IP is printed as "Network" when the dev server starts).

**Without keys it still runs** in mock mode: bookings are kept in memory, emails are saved as HTML files in
`.mock_emails/`, and `/admin` offers a demo dashboard with sample bookings.

---

## 2. Environment variables

All keys live in `.env.local`, which is never committed. `.env.example` lists every variable.

| Variable | Where to get it | Used for |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Your live URL | Links in emails |
| `NEXT_PUBLIC_CONTACT_EMAIL` | `orders@samfredrobotics.com` | Shown on the site |
| `NEXT_PUBLIC_DEPOSIT_NGN` | Default `20000` | Starting deposit; change it later in the dashboard Settings |
| `NEXT_PUBLIC_PILOT_FEE_NGN` | Default `10000` | Starting pilot fee; change it later in the dashboard Settings |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project settings > API | Database, storage, admin login |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase > Project settings > API | Admin login in the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Project settings > API (secret) | Server routes only |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Resend SMTP: `smtp.resend.com`, `465`, `resend`, your Resend API key | Sending email (used first) |
| `RESEND_API_KEY` | resend.com > API Keys | Sending email (fallback if SMTP fails) |
| `EMAIL_FROM` | `Astro_Fly <orders@samfredrobotics.com>` | From address (domain must be verified in Resend) |
| `TEAM_EMAIL` | `orders@samfredrobotics.com` | New booking alerts and replies |
| `ADMIN_EMAILS` | Optional, comma separated | Extra owners outside the team table |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys` | Phone and computer alerts for the team |
| `NEXT_PUBLIC_MODEL_CREDIT` | Author line for a CC BY 3D model | Footer credit |
| `CRON_SECRET` | Any long random string (`openssl rand -hex 32`) | Protects the daily job reminder (section 5b) |

---

## 3. Supabase

The app uses the **Samfred Robotics Website** Supabase project, which other Samfred apps share. So every
Astro_Fly object is prefixed and nothing else in the project is touched:

* Tables: `astrofly_drones`, `astrofly_bookings`, `astrofly_booking_events`, `astrofly_notify_me`, `astrofly_team`,
  `astrofly_settings` (prices), `astrofly_push_subscriptions` (alert devices), and for owners and Flyers:
  `astrofly_partners` (drone owners, Flyers and editors), `astrofly_partner_drones`, `astrofly_bank_requests`, `astrofly_assignments`, `astrofly_payouts`,
  `astrofly_messages`
* Functions: `astrofly_is_team()`, `astrofly_touch_updated_at()`, `astrofly_my_partner_ids()`
* Storage buckets: `astrofly-partners` (private: IDs, licences, passport and drone photos, 5 MB, images and PDF),
  `astrofly-catalogue` (public: photos of drones added to the catalogue), `astrofly-flyers` (private, no longer used)

The migrations in `supabase/migrations/` have already been applied to that project. To set up a fresh project,
run them in order in the SQL editor (or `npx supabase db push`).

**Security:** the browser never reads the bookings table. Booking, lookup and admin actions go through server
routes that use the service role key and check access themselves (lookups need both the email and the reference;
admin routes need a signed in member of `astrofly_team`). Row Level Security blocks everyone else. Flyers are
private and shown to the team through short lived signed links.

---

## 4. Team and admin access

* The first owner is **orders@samfredrobotics.com**. To set its password, open `/admin`, click
  **Forgot password or invite link expired?**, enter the email, then open the link from your inbox on the same
  device and choose a password. Links last one hour.
* In the dashboard, the **Team** tab lets owners invite people by email (as admin or owner) and remove them.
  Invited people get an email with a link to set their own password.
* Removing someone only takes away Astro_Fly access. Their login is kept, because the same Supabase login may be
  used by other Samfred apps.
* Invite and password links redirect to `/admin/accept`. When the site goes live, add
  `https://YOUR_DOMAIN/**` under Supabase > Authentication > URL Configuration > Redirect URLs.

---

## 4b. Settings and new booking alerts

The **Settings** tab in the dashboard has:

* **Prices:** full day price (default ₦50,000), hourly rate (₦5,000) with a minimum number of hours (4, so
  short bookings pay at least ₦20,000), the pilot fee and the deposit to hold a date. Hourly bookings are capped at the
  full day price. New bookings get their price filled in automatically; you can still change it per booking. Use the minus and plus buttons (steps of ₦5,000) or type
  an amount, then Save. The booking form and My Bookings use the new prices straight away. Bookings already made keep
  the pilot fee they booked with.
* **New booking alerts:** every team member gets an email for each new booking (each person can switch theirs off).
  **Turn on alerts on this device** adds a pop up alert on that phone or computer, even when the dashboard is closed.
  On iPhone this only works from the installed app (Share, Add to Home Screen), on iOS 16.4 or newer.
  The open dashboard also checks for new bookings every minute.
* **Your account:** change your password and sign out. There is also a Sign out button at the top right.

## 5. Pilots

In step 3 of the booking, customers answer **Do you have your own drone pilot?**

* **Yes:** their pilot flies the drone. They pay ₦20,000 to hold the date.
* **No, match me:** we provide a pilot for ₦10,000 more, so ₦30,000 to hold the date.

Bookings that need a pilot show a **Needs pilot** tag in the dashboard. Open the booking, fill in **Match a pilot**
(name and phone) and save. The customer gets a "Meet your pilot" email with a WhatsApp button, and the pilot shows
on their My Bookings page.

## 5b. Drone owners and Flyers

Astro_Fly does not need to own every drone. People enrol, the team approves them, and the team assigns them to bookings.

* **Enrolment:** `/join` explains how it works and how people get paid (with the owner and Flyer terms).
  `/join/owner` (Become a Drone Owner) and `/join/flyer` (Become a Flyer) are the forms. Phones must be Nigerian numbers,
  account numbers 10 digits, uploads images or PDF up to 5 MB. Files go straight from the phone to the private
  `astrofly-partners` bucket through one time upload links. Everyone starts as **Pending**; the person and the team get
  an email.
* **Approval:** dashboard tabs **Approvals**, **Drone Owners** and **Flyers**. Open a person to see their documents and
  drone photos (short lived private links), then Approve or Reject (with a reason they receive by email). Approving
  emails them a branded link to set their password. You can also suspend, reactivate, remove (keeps history), edit,
  resend the sign in link, email them, or delete them with all their files.
* **Their dashboard:** `/partner`. Owners and Flyers see their status, accept or decline jobs, set days they are not
  free, see payouts and edit their details. Owners add drones (reviewed in Approvals) and switch each one Available or
  Unavailable. Bank changes are only requests until the team approves them in Approvals.
* **Catalogue:** each model shows "N available" = drones we own (the **Ours** count in the Catalogue tab; Mini 4K and
  Lito 1 start at 1) plus approved owner drones marked Available and not on a day off. With none it shows Coming soon.
  "Others" drones are flagged in the Catalogue tab: **Add to catalogue** creates the model (name, photo, specs) and links
  it to that owner, or **Same as a listed model** links it to an existing one.
* **Jobs:** open a booking, section **Owners and Flyers**. People in the booking's state are listed first, with warnings
  for days off and other jobs that day. Assigning emails them; they accept or decline in their dashboard and the team is
  emailed. When a Flyer accepts a booking that needs a pilot, they become the customer's pilot and the customer gets the
  "Meet your pilot" email. Mark a job completed and record the payout (amount, date, reference) in one step; the person
  gets an email and it shows in their payment history. The **Payouts** tab lists all payouts and completed jobs not paid.
* **Reminders:** Vercel Cron calls `/api/cron/reminders` every day at 09:00 Lagos time (`vercel.json`) and emails
  everyone with a job the next day. Set `CRON_SECRET` in Vercel.
* **Messages:** the **Messages** tab emails one person, all owners, all Flyers, everyone in a state, or everyone, and
  keeps a log.
* **Privacy:** documents and bank details are only shown to the team and the person. Lists show only the last 4 digits
  of account numbers. Partners never see customer payment details, and see the customer's phone only after accepting.

Apply `supabase/migrations/20261130000006_astrofly_partners.sql` (and `20261207000008_astrofly_editors_videos_custom.sql` for
editors, video links and custom bookings) before using these features (until then the site runs
as before and the catalogue ignores owners).

## 5c. Editors and video links

Editors are the third kind of partner, next to drone owners and Flyers.

* **Enrolment:** `/join/editor` (Become an Editor): contact details, years of editing, the software they use, a link to past
  work (required), ID front and back, passport photo and bank account. Approve them in **Approvals**; they show in the
  **Editors** tab and sign in at `/partner` like owners and Flyers.
* **Who needs an editor:** customers who pick **Edited video** or **Social media reel** in step 3 of the booking, and custom
  bookings that tick "I want an edited video". The booking shows a **Needs editor** tag.
* **Routing:** when the booking becomes confirmed or paid (status change or recorded payment), the editing job is emailed to
  every approved editor in the booking's state, or to every editor if that state has none. The first editor to accept gets
  it; the other offers close and late clickers see "Another editor took this job first". In the booking's **Owners, Flyers
  and editors** section you can also press **Send to editors near them** at any time, or assign one editor by hand.
* **Raw footage:** after the shoot, the Flyer or owner on the job uploads to Google Drive (sharing set to anyone with the
  link) and pastes the link in their dashboard job card. The team can paste or replace it in the booking's **Videos**
  section. Saving emails the customer, the accepted editor and the team.
* **Edited video:** the editor sees the raw link in their dashboard (and gets it by email), then pastes the finished video
  link. The customer and team are emailed, the editor's job is marked completed and the booking moves to **completed**.
  Record the editor's payout like any other job.
* **Customer tracking:** My Bookings shows a **Your videos** card: Link to raw video, editing progress with the editor's first
  name, and the edited video link with "Video edited. Your project is done."

## 5d. Custom bookings

For jobs agreed in person (for example at a hotel, resort or recreation centre) that did not go through the website.

* The customer opens `/book/custom` (linked from the booking form, My Bookings and the footer) and enters their name, email,
  phone, the type of event, what it is about, the amount they were told to pay, date, time, venue and whether they want an
  edited video.
* The booking arrives as **pending** with a **Custom booking** label and no price, so nobody pays early. The team gets the
  usual alert.
* Open it in the dashboard: **Check this custom booking** shows the amount they were told. **Accept and send payment details**
  sets the price (editable) and confirms it; the customer gets an email with the amount and bank details. **Decline this
  booking** cancels it with your reason by email.
* Record their transfer as usual. Once paid, send the drone team; editors are offered the job when it is confirmed.

## 5e. Ratings after a completed booking

When a booking is **completed** (for example when the editor delivers the video), My Bookings shows a **How did we do?**
card, and the completed and edited video emails have a **Rate your experience** button that opens it.

* Customers tap 1 to 5 stars, with no numbers to type, for the Astro_Fly website and app, their Flyer, and their editor.
  The Flyer and editor rows only show when someone filled that role (from accepted or completed jobs, or the pilot and
  editor names on the booking). Then they can write a review (optional).
* One rating per booking, checked against the booking email and reference. Saved in `astrofly_booking_ratings`.
* The team gets an email with the stars. The booking in the dashboard shows a **Customer rating** card.
* A written review also goes to the **Reviews** tab as pending (with the website stars), so you can approve it for the
  home page as usual.
* Flyer and editor averages show in the Flyers and Editors lists, on each person's details, and on their own dashboard
  overview.

## 5f. Reviews

The **Write a Review** button on the home page opens a form (name, email, 1 to 5 stars, message up to 500 characters).
Reviews are saved in `astrofly_reviews` as **pending**, the team gets an email, and they show on the site only after
someone approves them in the dashboard **Reviews** tab (Pending, Approved and Rejected, with a count badge). The public
section shows approved reviews newest first with the first name, stars, message and date, plus the average rating and
total. Spam protection: a hidden honeypot field and one review per email per day. Row Level Security lets the public
only insert pending reviews and read approved ones, and column grants hide emails and full names.

## 6. Payments (bank transfer)

Customers pay by transfer to **Fidelity Bank, 6060500990, Samfred Robotics LTD**, using their booking reference
(for example `AF2026K7Q2`) as the narration. The details are shown after booking, in My Bookings and in the
emails, with tap to copy and a WhatsApp button to send proof of payment.

When money lands, open the booking in `/admin`, enter the amount under **Record a bank transfer** and press
Record. The customer gets a receipt by email. A deposit on a pending booking confirms the date; once the total
paid reaches the price, the booking moves to **paid**.

(Paystack routes are still in `src/app/api/paystack` if you ever want online card payments. They stay inactive
without `PAYSTACK_SECRET_KEY`.)

---

## 7. Emails

Sent through Resend from `orders@samfredrobotics.com`:

* Customer confirmation for every booking (with bank details when they chose to pay now)
* "Meet your pilot" when the team matches a pilot
* Team alert to `orders@samfredrobotics.com` for every booking
* Status updates when the team changes the status (the "confirmed" email includes the price and bank details)
* Payment receipts when the team records a transfer
* Free messages written in the dashboard under **Write to the customer**
* "Your raw footage is ready" and "Your edited video is ready" with the Google Drive links
* Editors: "An editing job is available near you" and "Raw footage is ready to edit"

Emails go out over **SMTP through Resend** (`smtp.resend.com`, port 465, user `resend`, password = the Resend API
key). If SMTP ever fails, the app retries through the Resend API with `RESEND_API_KEY`. The samfredrobotics.com
domain is verified in Resend, and delivery to `orders@samfredrobotics.com` has been tested. Templates are in
`src/emails/`. Without any email keys, emails are saved as HTML files in `.mock_emails/` instead.

---

## 8. Install as a phone app

Astro_Fly is a Progressive Web App:

* **Android (Chrome):** an Install button appears in the app, or use the menu > Install app.
* **iPhone and iPad (Safari):** tap Share, then Add to Home Screen. The app shows these steps itself.
* There is an **Install the app** button in the footer and on the Chat page.

Installing needs the site on HTTPS (any Vercel deployment works) or `localhost`.

---

## 9. The 3D drone

The hero renders a detailed procedural foldable camera drone with reflections, a green rim light, bloom, scroll
poses and cursor or phone tilt. It picks a quality tier per device, uses a lighter tier when there is no GPU,
and shows a floating product photo if a device has no WebGL. Add `?quality=low|mid|high` to the URL to force a tier.

To use a real model: download "DJI 3 mini Pro" (CC BY) from
https://sketchfab.com/3d-models/a67e84ebcec145818e122cdf40705fb0 as `.glb`, save it as
`public/models/drone-source.glb`, run `npm run optimize:model`, and set `NEXT_PUBLIC_MODEL_CREDIT`.

---

## 10. Deploy to Vercel

1. Sign in at https://vercel.com with the GitHub account `Adetayo224`.
2. **Add New > Project**, pick **Astro_Fly**, and keep the detected settings (Framework: Next.js, root `./`).
3. Before clicking Deploy, open **Environment Variables** and add these (values are in your `.env.local`):

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | `https://YOUR_PROJECT.vercel.app` (or your own domain later) |
   | `NEXT_PUBLIC_CONTACT_EMAIL` | `orders@samfredrobotics.com` |
   | `NEXT_PUBLIC_DEPOSIT_NGN` | `20000` |
   | `NEXT_PUBLIC_PILOT_FEE_NGN` | `10000` |
   | `NEXT_PUBLIC_SUPABASE_URL` | from `.env.local` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from `.env.local` |
   | `SUPABASE_SERVICE_ROLE_KEY` | from `.env.local` (secret) |
   | `EMAIL_FROM` | `Astro_Fly <orders@samfredrobotics.com>` |
   | `TEAM_EMAIL` | `orders@samfredrobotics.com` |
   | `SMTP_HOST` | `smtp.resend.com` |
   | `SMTP_PORT` | `465` |
   | `SMTP_USER` | `resend` |
   | `SMTP_PASS` | your Resend API key |
   | `RESEND_API_KEY` | your Resend API key |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | from `.env.local` |
   | `VAPID_PRIVATE_KEY` | from `.env.local` (secret) |

4. Click **Deploy**. When it finishes, copy the live URL. If it differs from what you put in
   `NEXT_PUBLIC_SITE_URL`, fix that variable and redeploy (Deployments > ... > Redeploy).
5. In Supabase: **Authentication > URL Configuration > Redirect URLs**, add `https://YOUR_PROJECT.vercel.app/**`
   (this adds to the list; do not change the Site URL, which your main website uses). Invite and password links
   then work on the live site.
6. Optional: **Settings > Domains** in Vercel to use something like `astrofly.samfredrobotics.com`, then add that
   domain to the Supabase Redirect URLs too and update `NEXT_PUBLIC_SITE_URL`.

Every push to `main` on GitHub redeploys automatically.

Production check locally: `npm run build && npm start`.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript |
| `npm run check:copy` | Hyphen, dash and filler word check for visible copy |
| `npm run optimize:model` | Optimise a downloaded GLB into `public/models/drone.glb` |
| `npm run seed:sql` | Regenerate the drone seed SQL from `src/lib/drones.ts` |

## Content you can add later

* **Gallery:** photos in `public/gallery/`, listed in `src/lib/gallery.ts`.
* **Videos:** the "Six moves" section shows two credited YouTube videos by other creators (`FEATURED_VIDEOS` in
  `src/lib/gallery.ts`). Swap the ids for your own showreel when it is ready.
* **Reviews:** written by customers on the site and approved in the dashboard Reviews tab (section 5c).
* **Drones:** edit the `astrofly_drones` table (status `available` or `coming_soon`).

## Credits

DJI product images © DJI, used to show the drones in the fleet. Fonts: Sora, Inter and JetBrains Mono
(SIL Open Font License).
