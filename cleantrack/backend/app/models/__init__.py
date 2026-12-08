from datetime import datetime
import enum
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

class Role(str, enum.Enum):
    CITIZEN = "citizen"
    WORKER = "worker"
    ADMIN = "admin"

class ComplaintStatus(str, enum.Enum):
    SUBMITTED = "Submitted"
    UNDER_REVIEW = "Under Review"
    ASSIGNED = "Assigned"
    IN_PROGRESS = "In Progress"
    RESOLVED = "Resolved"
    REJECTED = "Rejected"

class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(20))
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="citizen")
    points = db.Column(db.Integer, nullable=False, default=0)
    active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Worker(db.Model):
    __tablename__ = "workers"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False)
    department = db.Column(db.String(100), nullable=False, default="Sanitation")
    zone = db.Column(db.String(100))
    active = db.Column(db.Boolean, nullable=False, default=True)
    user = db.relationship("User")

class Complaint(db.Model):
    __tablename__ = "complaints"
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.String(30), unique=True, nullable=False, index=True)
    citizen_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    title = db.Column(db.String(180), nullable=False)
    description = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(80), nullable=False, index=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    address = db.Column(db.String(255))
    photo_path = db.Column(db.String(255))
    ai_result = db.Column(db.String(120), default="Pending manual verification")
    ai_confidence = db.Column(db.Float)
    ai_objects = db.Column(db.Text)
    status = db.Column(db.String(30), nullable=False, default="Submitted", index=True)
    priority = db.Column(db.String(20), nullable=False, default="Medium")
    overdue = db.Column(db.Boolean, nullable=False, default=False)
    deadline = db.Column(db.DateTime)
    resolution_remarks = db.Column(db.Text)
    resolved_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    citizen = db.relationship("User", foreign_keys=[citizen_id])

class Assignment(db.Model):
    __tablename__ = "assignments"
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.Integer, db.ForeignKey("complaints.id"), nullable=False, index=True)
    worker_id = db.Column(db.Integer, db.ForeignKey("workers.id"), nullable=False, index=True)
    assigned_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    status = db.Column(db.String(30), nullable=False, default="Assigned")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    complaint = db.relationship("Complaint")
    worker = db.relationship("Worker")

class ResolutionEvidence(db.Model):
    __tablename__ = "resolution_evidence"
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.Integer, db.ForeignKey("complaints.id"), nullable=False)
    worker_id = db.Column(db.Integer, db.ForeignKey("workers.id"), nullable=False)
    photo_path = db.Column(db.String(255), nullable=False)
    latitude = db.Column(db.Float)
    longitude = db.Column(db.Float)
    remarks = db.Column(db.Text)
    verification_status = db.Column(db.String(30), nullable=False, default="Pending")
    verified_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class ComplaintStatusHistory(db.Model):
    __tablename__ = "complaint_status_history"
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.Integer, db.ForeignKey("complaints.id"), nullable=False)
    status = db.Column(db.String(30), nullable=False)
    remarks = db.Column(db.Text)
    changed_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Notification(db.Model):
    __tablename__ = "notifications"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Feedback(db.Model):
    __tablename__ = "feedback"
    id = db.Column(db.Integer, primary_key=True)
    citizen_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    complaint_id = db.Column(db.Integer, db.ForeignKey("complaints.id"), nullable=False)
    rating = db.Column(db.Integer, nullable=False)
    comment = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Reward(db.Model):
    __tablename__ = "rewards"
    id = db.Column(db.Integer, primary_key=True)
    citizen_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    points = db.Column(db.Integer, nullable=False)
    reason = db.Column(db.String(180), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class RewardTransaction(db.Model):
    __tablename__ = "reward_transactions"
    id = db.Column(db.Integer, primary_key=True)
    citizen_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    complaint_id = db.Column(db.Integer, db.ForeignKey("complaints.id"))
    points = db.Column(db.Integer, nullable=False)
    reason = db.Column(db.String(180), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class CitizenProfile(db.Model):
    __tablename__ = "citizen_profiles"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False, index=True)
    locality = db.Column(db.String(120), nullable=False, default="Not set")
    ward = db.Column(db.String(50))
    language = db.Column(db.String(10), nullable=False, default="en")
    notification_preferences = db.Column(db.Text, nullable=False, default='{"status_updates":true,"collection_reminders":true,"nearby_reports":false}')
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    user = db.relationship("User")


class CollectionSchedule(db.Model):
    __tablename__ = "collection_schedules"
    id = db.Column(db.Integer, primary_key=True)
    locality = db.Column(db.String(120), nullable=False, index=True)
    ward = db.Column(db.String(50), index=True)
    wet_days = db.Column(db.String(120), nullable=False)
    dry_days = db.Column(db.String(120), nullable=False)
    wet_time = db.Column(db.String(40), nullable=False, default="6:00 AM - 9:00 AM")
    dry_time = db.Column(db.String(40), nullable=False, default="7:00 AM - 10:00 AM")
    active = db.Column(db.Boolean, nullable=False, default=True)


class MissedCollection(db.Model):
    __tablename__ = "missed_collections"
    id = db.Column(db.Integer, primary_key=True)
    citizen_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    locality = db.Column(db.String(120), nullable=False)
    ward = db.Column(db.String(50))
    waste_type = db.Column(db.String(20), nullable=False)
    scheduled_date = db.Column(db.DateTime, nullable=False)
    remarks = db.Column(db.Text)
    status = db.Column(db.String(30), nullable=False, default="Submitted")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class ComplaintSupport(db.Model):
    __tablename__ = "complaint_support"
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.Integer, db.ForeignKey("complaints.id"), nullable=False, index=True)
    citizen_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    __table_args__ = (db.UniqueConstraint("complaint_id", "citizen_id", name="uq_complaint_support"),)


class ComplaintFollow(db.Model):
    __tablename__ = "complaint_follows"
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.Integer, db.ForeignKey("complaints.id"), nullable=False, index=True)
    citizen_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    __table_args__ = (db.UniqueConstraint("complaint_id", "citizen_id", name="uq_complaint_follow"),)


class OperationalComplaintMetadata(db.Model):
    __tablename__ = "operational_complaint_metadata"
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.Integer, db.ForeignKey("complaints.id"), unique=True, nullable=False, index=True)
    ward = db.Column(db.String(50), index=True)
    severity_estimate = db.Column(db.String(40), nullable=False, default="Not model-estimated")
    severity_confidence = db.Column(db.Float)
    priority_estimate = db.Column(db.String(20), nullable=False, default="Requires review")
    model_name = db.Column(db.String(120), nullable=False, default="Local fallback")
    administrative_review = db.Column(db.String(30), nullable=False, default="Pending")
    recurring_hotspot = db.Column(db.Boolean, nullable=False, default=False)
    route_sequence = db.Column(db.Integer)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class State(db.Model):
    __tablename__ = "states"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)


class City(db.Model):
    __tablename__ = "cities"
    id = db.Column(db.Integer, primary_key=True)
    state_id = db.Column(db.Integer, db.ForeignKey("states.id"), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False, index=True)
    active = db.Column(db.Boolean, nullable=False, default=True)
    __table_args__ = (db.UniqueConstraint("state_id", "name", name="uq_city_state_name"),)


class Zone(db.Model):
    __tablename__ = "zones"
    id = db.Column(db.Integer, primary_key=True)
    city_id = db.Column(db.Integer, db.ForeignKey("cities.id"), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False)


class Ward(db.Model):
    __tablename__ = "wards"
    id = db.Column(db.Integer, primary_key=True)
    zone_id = db.Column(db.Integer, db.ForeignKey("zones.id"), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False)


class Locality(db.Model):
    __tablename__ = "localities"
    id = db.Column(db.Integer, primary_key=True)
    ward_id = db.Column(db.Integer, db.ForeignKey("wards.id"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False, index=True)
    active = db.Column(db.Boolean, nullable=False, default=True)
