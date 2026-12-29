# CareQueue — Clinic Token Management MVP

A two-portal clinic token application: patients can request a token and track their queue; doctors can view today's queue and call/complete/cancel tokens.

## Requirements
- Node.js 20.19+ (or a version supported by Angular 19)
- MySQL 8+
- VS Code

## 1. Create the database
1. Open MySQL Workbench and connect to your local MySQL server.
2. Open `backend/sql/schema.sql` and execute the complete script.

## 2. Start the backend
```bash
cd clinic-token-system/backend
npm install
```
Copy `.env.example` to `.env`, then set your MySQL password and a long random `JWT_SECRET`.
```bash
npm run dev
```
Backend runs at `http://localhost:5000`.

## 3. Start the Angular frontend
Open a second terminal:
```bash
cd clinic-token-system/frontend
npm install
npm start
```
Open `http://localhost:4200`.

## 4. First use
1. Create a **Doctor / Clinic** account first. Enter the clinic name and address.
2. Log out and create a **Patient** account.
3. Select the clinic and request a token.
4. Log in as the doctor to see today's queue and use Call patient / Complete / Cancel.
5. Patient can refresh their token view to see how many active tokens are ahead.

## API overview
- `POST /api/auth/register` — patient or doctor registration
- `POST /api/auth/login` — login
- `GET /api/clinics` — list clinics
- `POST /api/appointments` — patient requests token
- `GET /api/appointments/mine` — patient's tokens and queue estimate
- `GET /api/doctor/queue` — today's clinic queue
- `GET /api/doctor/summary` — today's counts
- `PATCH /api/doctor/appointments/:id/status` — update token status

Protected routes require `Authorization: Bearer <JWT>`.

## WhatsApp integration
The backend includes an optional WhatsApp Cloud API send endpoint. Add a valid Meta WhatsApp Cloud API access token and phone-number ID to `.env` to enable it. This MVP does not automatically send patient notifications yet; connect the send endpoint to token creation and status changes after configuring approved templates/opt-in as required by Meta.

## Important production work
This is a functional starter MVP, not a production-ready medical system. Before selling it, add clinic-specific receptionist permissions, patient identity/phone verification, password reset, audit logs, database backups, HTTPS, rate limiting, stronger validation, concurrency-safe token allocation, timezone-aware clinic settings, automated WhatsApp/SMS notifications, and privacy/security review. Do not store diagnoses or sensitive medical records in this MVP. Queue estimates are approximate (currently 10 minutes per patient ahead), not guaranteed appointment times.
