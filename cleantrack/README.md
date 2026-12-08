# CleanTrack

CleanTrack is a full-stack citizen garbage reporting and municipal sanitation management system built with React, Flask, SQLAlchemy and Leaflet.

## Features

- Citizen registration, complaint reporting, GPS capture, duplicate checks and status tracking
- Collection calendar, locality reminders and missed-collection reports
- Nearby complaint map with private follow/support actions
- English, Kannada and Hindi interface selection
- Waste segregation guide and citizen profile preferences
- Role-based citizen, sanitation worker and municipal administrator portals
- Local image storage and an optional YOLO garbage-detection adapter
- Worker assignment, in-progress updates and after-cleaning evidence uploads
- Administrator verification, ward/SLA analytics, recurrence checks and dynamic reports
- Interactive complaint hotspots, notifications and citizen reward points
- Responsive PWA-ready interface

## Karnataka bilingual mode

The interface supports English and Kannada through locale files in `frontend/src/locales/en.json` and `frontend/src/locales/kn.json`. The EN | ಕನ್ನಡ switch appears on every role dashboard and the login/registration screens, persists in `localStorage`, and changes labels without refreshing the page.

The location API provides Karnataka, the demonstration city list, and 25 Bengaluru localities. Bengaluru data and collection timings are demonstration values and are not official municipal records.

Location hierarchy: `GET /api/locations/karnataka`

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Citizen | citizen@cleantrack.demo | Citizen@123 |
| Worker | worker@cleantrack.demo | Worker@123 |
| Admin | admin@cleantrack.demo | Admin@123 |

## Requirements

- Windows with Python 3.11 or newer
- Node.js 18 or newer
- Optional MySQL 8 for production

## Quick setup

```bat
setup.bat
start.bat
```

Open `http://localhost:5173`.

## Manual setup

```bat
cd backend
python -m pip install -r requirements.txt
python seed.py
python run.py
```

In a second terminal:

```bat
cd frontend
npm install
npm run dev
```

Backend: `http://localhost:5000`  
Frontend: `http://localhost:5173`

## Environment

Copy `.env.example` to `.env` in the backend working directory or project root.

- `DATABASE_URL`: SQLite by default; use `mysql+pymysql://user:password@localhost/cleantrack` for MySQL
- `JWT_SECRET_KEY`: secret used to sign access tokens
- `UPLOAD_FOLDER`: uploaded image directory
- `DUPLICATE_RADIUS_KM`: radius for duplicate-report warnings

## AI setup

The application processes every uploaded image, but without a model it explicitly reports `Pending manual verification`. YOLO severity and priority values are clearly labeled model-generated estimates and require administrative review. Place a compatible YOLO weights file at:

```text
backend/models/garbage-yolo.pt
```

Install Ultralytics separately if YOLO inference is needed:

```bat
python -m pip install ultralytics
```

## Testing

```bat
cd backend
python -m pytest tests -v
```

Build the frontend:

```bat
cd frontend
npm run build
```
