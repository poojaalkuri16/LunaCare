# 🌙 LunaCare
### Understand your body. Embrace your rhythm.

LunaCare is a personal wellness companion designed to help individuals understand their bodies, build healthier habits, and track their menstrual and overall wellness journey.

It brings nutrition tracking, menstrual cycle monitoring, symptom logging, lifestyle habits, and personal wellness insights together in one thoughtfully designed space.

The goal is simple: make taking care of yourself feel less overwhelming and more consistent.

---

## ✨ Preview

### Landing Page

Watch the complete landing-page experience, including sign-in and sign-up:

[▶ Watch the LunaCare landing page walkthrough](docs/landing-page.mp4)

### Inside LunaCare

| Home Dashboard | Food & Nutrition |
|---|---|
| ![Home Dashboard](docs/home-page.png) | ![Food and Nutrition](docs/food-page.png) |

| Period Tracker | Symptoms |
|---|---|
| ![Period Tracker](docs/period-page.png) | ![Symptoms](docs/symptoms-page.png) |

| Lifestyle | Insights & Progress |
|---|---|
| ![Lifestyle](docs/lifestyle-page.png) | ![Insights and Progress](docs/insights-and-progress-page.png) |

---

## 🌿 Features

### 1. Personal Wellness Dashboard
A central space to view daily wellness activity and access the different tracking sections.

### 2. Food & Nutrition
- Log daily meals and nutrition information.
- Explore the food library.
- Add custom food entries.
- Track calories, protein, carbohydrates, fats, fibre, and other nutrition details.
- Receive meal ratings and nutrition insights.

### 3. Menstrual Cycle Tracking
- Record menstrual periods.
- View cycle history.
- Track cycle patterns and predictions.
- Explore cycle-related information.

### 4. Symptom Tracking
Record symptoms and observe changes over time to better understand personal wellness patterns.

### 5. Lifestyle Tracking
Track everyday wellness habits and activities, including hydration and other lifestyle indicators.

### 6. Insights & Progress
View wellness summaries, discover patterns, and review progress through reports and visualisations.

### 7. Personal Wellness Journal
Maintain personal wellness records and reflect on your progress over time.

### 8. Privacy and Account Security
- Authenticated user accounts.
- User-specific wellness records.
- Account-level data isolation.
- Owner-controlled invitations for account registration.

---

## 🛠️ Tech Stack

| Area | Technology |
|---|---|
| Framework | Next.js |
| Frontend | React |
| Language | TypeScript |
| Styling | Tailwind CSS |
| UI Components | Base UI, Lucide React |
| Charts | Recharts |
| Database | LibSQL / SQLite |
| ORM | Drizzle ORM |
| Authentication | Better Auth |
| Package Manager | pnpm |

---

## 🚀 Getting Started

### Prerequisites

Make sure you have installed:

- Node.js
- pnpm 12.3.4

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd LunaCare
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root.

Configure the following variables:

```env
TURSO_DATABASE_URL=file:./lunacare.db
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=your-secure-secret
LUNACARE_OWNER_USER_ID=your-owner-user-id
```

Generate a secure authentication secret and configure the owner ID according to the project's account setup.

Never commit `.env.local` or share authentication secrets.

### 4. Start the development server

```bash
pnpm dev
```

Open:

```text
http://localhost:3000
```

---

## 🧪 Testing

Run the automated test suite:

```bash
pnpm test
```

Run TypeScript checks:

```bash
pnpm typecheck
```

Create a production build:

```bash
pnpm build
```

---

## 🔐 Privacy & Security

LunaCare handles personal wellness information. Its design therefore prioritises authenticated access and user-specific data separation.

- Keep environment variables and authentication secrets private.
- Do not expose local database files or backups publicly.
- Do not commit personal wellness records.
- Use secure production database credentials.
- Maintain regular database backups.

---

## 📄 License

All rights reserved unless a license is explicitly added to this repository.

---

**LunaCare — Understand your body. Embrace your rhythm.**