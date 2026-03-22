# 🚀 Landing Page Backend

Full-stack backend + admin dashboard for the Facebook Ads landing page.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# Dev mode (auto-restart on changes)
npm run dev
```

Server runs at **http://localhost:3000**

## URLs

| URL | Description |
|-----|-------------|
| `http://localhost:3000/` | Landing page (index.html) |
| `http://localhost:3000/admin` | Admin dashboard |
| `http://localhost:3000/api/...` | API endpoints |

## Admin Credentials

| Field | Value |
|-------|-------|
| Email | `admin@rafsan.com` |
| Password | `Rafsan1234` |

## File Structure

```
├── server.js          # Express server + all API routes
├── package.json
├── public/
│   ├── index.html     # Landing page (copy from frontend)
│   └── admin.html     # Admin dashboard
├── uploads/           # Uploaded media files (auto-created)
└── data/
    ├── content.json   # Current media info
    ├── settings.json  # WhatsApp number
    └── analytics.json # Visit + click logs
```

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/login` | — | Login → JWT |
| GET | `/api/content` | — | Get current media |
| POST | `/api/content/upload` | JWT | Upload image/video |
| DELETE | `/api/content` | JWT | Delete media |
| GET | `/api/settings` | — | Get WhatsApp number |
| PUT | `/api/settings` | JWT | Update WhatsApp number |
| POST | `/api/analytics/visit` | — | Log a page visit |
| POST | `/api/analytics/click` | — | Log a WA click |
| GET | `/api/analytics` | JWT | Full analytics data |

## Upload Specs

- **Recommended size**: 1080×1920px (9:16 ratio)
- **Max file size**: 10MB
- **Formats**: JPG, PNG, GIF, MP4

## Deployment

For production, set `JWT_SECRET` via environment variable and put behind nginx/Caddy with HTTPS.
