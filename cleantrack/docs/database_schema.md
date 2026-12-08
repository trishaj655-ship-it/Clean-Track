# CleanTrack Database Schema

The SQLAlchemy models create the following tables:

- `users`: citizen, worker and administrator accounts
- `workers`: worker department and zone metadata
- `complaints`: reports, GPS coordinates, AI fields and resolution state
- `assignments`: complaint-to-worker assignment records
- `resolution_evidence`: worker after-cleaning photos and verification state
- `complaint_status_history`: immutable status timeline
- `notifications`: in-app role/user notifications
- `feedback`: complaint ratings and comments
- `rewards`: reward ledger entries
- `reward_transactions`: complaint/feedback-linked points with duplicate prevention

Location and status fields are indexed for map and dashboard queries. SQLite is the local default; set `DATABASE_URL` to a MySQL URL for production.
