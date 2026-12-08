# CleanTrack API

Base URL: `http://localhost:5000/api`

Send `Authorization: Bearer <token>` to protected endpoints.

## Authentication

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`

## Complaints

- `GET /complaints/categories`
- `POST /complaints/check-duplicate`
- `POST /complaints` multipart fields: title, description, category, latitude, longitude, address, photo
- `GET /complaints`
- `GET /complaints/<complaint_id>`
- `POST /complaints/<complaint_id>/feedback`

## Citizen expansion

- `GET /citizen/profile`
- `PUT /citizen/profile`
- `GET /citizen/collection-schedule`
- `POST /citizen/missed-collection`
- `GET /citizen/nearby-reports`
- `POST /citizen/complaints/<complaint_id>/support`
- `POST /citizen/complaints/<complaint_id>/follow`

## Worker

- `GET /worker/tasks`
- `POST /worker/complaints/<complaint_id>/status`
- `POST /worker/complaints/<complaint_id>/evidence` multipart photo and remarks

## Admin

- `GET /admin/dashboard`
- `GET /admin/users`
- `POST /admin/complaints/<complaint_id>/assign`
- `POST /admin/complaints/<complaint_id>/verify`
- `POST /admin/complaints/<complaint_id>/reject`
- `POST /admin/escalate`
- `GET /admin/ward-analytics`
- `GET /admin/sla-monitor`
- `GET /admin/monthly-report`
- `POST /admin/complaints/<complaint_id>/operational`
- `GET /admin/route-suggestions`
- `POST /admin/complaints/<complaint_id>/hotspot-check`

## Karnataka locations

- `GET /locations/karnataka`

Returns the Karnataka state name, Karnataka demonstration cities and Bengaluru locality options.

## Notifications and rewards

- `GET /notifications`
- `POST /notifications/<notification_id>/read`
- `GET /rewards`
