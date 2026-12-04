# Vitals Tracker

A full-stack Vitals Tracker single-page application built with **Vue.js**, **Node.js / Express**, and **PostgreSQL**, deployed on **Netlify** and **Render** using synthetic patient data.

## Live Links
- **Frontend:** https://vitals-tracker-sedinam.netlify.app
- **Backend API:** https://vitals-tracker-api-uk4e.onrender.com

## Features
- **Bearer Token Authentication:** HMAC-SHA256 signed tokens protecting API routes.
- **Patient Directory & Vitals History:** View synthetic patients, reading counts, blood pressure, heart rate, glucose (`mg/dL`), SVG vitals trend charts, and readings history, and record new readings.
- **Drug Lookup Studio:** Search generic drug names via openFDA for quick reference (not saved to the database).

## Screenshots

### Patients Overview
![Patients Overview](docs/patients-overview.png)

### Vitals Trend & Record New Reading
![Vitals Trend and Record New Reading](docs/vitals-trend-and-form.png)

### Readings History & Drug Lookup Studio
![Readings History and Drug Lookup Studio](docs/readings-and-drug-lookup.png)

## Tech Stack
- **Frontend:** Vue.js (hosted on Netlify)
- **Backend:** Node.js, Express, `pg` (hosted on Render)
- **Database:** PostgreSQL (`patients` and `readings` tables)

## Notes
- All patient records and vitals readings are **synthetic** for demonstration purposes.
- Free-tier Render web services spin down after inactivity, and free Render PostgreSQL instances have free-tier expiration limits.
