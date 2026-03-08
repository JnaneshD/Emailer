# Team Recognition Hub — README

## 📋 Overview

Team Recognition Hub is a production-quality internal web application for sending beautifully formatted recognition emails inside your organization. It features:

- 🎯 **4 recognition categories** with unique themes (Innovation, Individual, Leadership, Team)
- 📧 **Premium HTML emails** rendered in Jinja2, compatible with Outlook/Gmail/Mobile
- 🔐 **Dual authentication** — team password + admin login
- 📊 **Admin analytics dashboard** with Recharts charts and CSV export
- 🖼️ **Live email preview** as you compose
- ✅ **Smart recipient parsing** with live chip validation
- 🚀 **SMTP + sendmail delivery** with auto-detection

---

## 🚀 Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- npm

---

### 1. Clone & Setup Environment

Copy the sample env file and configure it:

```bash
cp .env.example .env
```

Edit `.env` with your values:

- `RECOG_APP_PASSWORD` — Team login password
- `RECOG_ADMIN_USER` / `RECOG_ADMIN_PASSWORD` — Admin login
- `SMTP_*` — Your SMTP settings (Gmail, SendGrid, etc.)
- `COMPANY_NAME` — Your company name (appears in emails)
- `SESSION_SECRET` — Change to a random 64-char string!

---

### 2. Start the Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The backend runs at: `http://localhost:8000`

API docs: `http://localhost:8000/api/docs`

---

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs at: `http://localhost:5173`

---

### 4. Seed Sample Data (optional)

```bash
cd backend
python seed.py
```

This inserts 30 sample recognitions for testing the admin dashboard.

---

## 📁 Project Structure

```
RewardsEmailer/
├── Images/                     # Category banner images (served as static files)
│   ├── Innovation.png
│   ├── Individual Recognition.png
│   ├── Leadership.png
│   └── RecognizingTeam.png
├── backend/
│   ├── app/
│   │   ├── main.py             # FastAPI entry point
│   │   ├── config.py           # Env-driven config (Pydantic Settings)
│   │   ├── database.py         # SQLAlchemy async SQLite
│   │   ├── models.py           # ORM models (Recognition, AdminUser)
│   │   ├── schemas.py          # Pydantic request/response schemas
│   │   ├── auth.py             # HMAC cookie auth + bcrypt
│   │   ├── email_utils.py      # RFC email validation pipeline
│   │   ├── mail_engine.py      # SMTP + sendmail delivery
│   │   ├── categories.py       # Category themes & config
│   │   ├── routers/
│   │   │   ├── auth.py         # Login/logout endpoints
│   │   │   ├── recognitions.py # Send, validate, preview, history
│   │   │   └── admin.py        # Analytics, activity, CSV export
│   │   └── templates/
│   │       └── base_email.html # Jinja2 premium email template
│   ├── requirements.txt
│   └── seed.py
├── frontend/
│   └── src/
│       ├── App.tsx             # Router + ToastProvider
│       ├── types.ts            # Shared TypeScript types
│       ├── api/client.ts       # Typed API client
│       ├── contexts/           # Toast notifications
│       ├── hooks/              # useTeamAuth, useAdminAuth
│       ├── components/
│       │   ├── AppLayout.tsx
│       │   ├── CategorySelector.tsx
│       │   ├── RecipientChipInput.tsx
│       │   ├── EmailPreview.tsx
│       │   └── SuccessAnimation.tsx
│       └── pages/
│           ├── LoginPage.tsx
│           ├── AdminLoginPage.tsx
│           ├── RecognitionFormPage.tsx
│           ├── HistoryPage.tsx
│           └── AdminDashboard.tsx
├── .env.example
└── README.md
```

---

## 🌐 Pages

| Route          | Description              |
| -------------- | ------------------------ |
| `/login`       | Team password login      |
| `/`            | Recognition compose form |
| `/history`     | Send history             |
| `/admin/login` | Admin login              |
| `/admin`       | Analytics dashboard      |

---

## 📧 Email Delivery

The backend auto-selects the delivery mode:

1. **SMTP** (if `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` are set) — Uses `aiosmtplib`
2. **sendmail** (fallback) — Uses `/usr/sbin/sendmail -t`

For Gmail, use an [App Password](https://support.google.com/accounts/answer/185833):

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_TLS=true
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

---

## 🔒 Security

- Passwords hashed with **bcrypt**
- Sessions use **HMAC-SHA256 signed cookies** (HttpOnly)
- Header injection prevented in all email headers
- Rate limiting on login (10 attempts/min) and send (5/min)
- All user input is HTML-escaped in Jinja2 templates
- No `eval()` anywhere in the codebase

---

## 🛠️ Development Tips

**Reset DB:**

```bash
rm backend/recognition.db
```

**View API docs:**
`http://localhost:8000/api/docs`

**Change company name:**
Set `COMPANY_NAME` in `.env` — it appears in emails and the UI.
