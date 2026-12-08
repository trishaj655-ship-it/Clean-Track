import os
import math
import uuid
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity, get_jwt
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

from app.models import (db, User, Worker, Complaint, Assignment, ResolutionEvidence,
                        ComplaintStatusHistory, Notification, Feedback, Reward, RewardTransaction,
                        CitizenProfile, CollectionSchedule, MissedCollection, ComplaintSupport,
                        ComplaintFollow, OperationalComplaintMetadata,
                        State, City, Zone, Ward, Locality)
from app.utils.security import role_required
from app.ai.detector import GarbageDetector

api = Blueprint("api", __name__)
detector = GarbageDetector()

CATEGORIES = ["Roadside Garbage", "Overflowing Dustbin", "Missed Garbage Collection",
              "Plastic Waste", "Construction Waste", "Drainage Waste", "Market Waste",
              "Sanitary Waste", "Public Place Littering", "Household Waste",
              "Industrial Waste", "Other Sanitation Issues"]


def complaint_json(item):
    operational = OperationalComplaintMetadata.query.filter_by(complaint_id=item.id).first()
    assignment = Assignment.query.filter_by(complaint_id=item.id).order_by(Assignment.id.desc()).first()
    worker_name = assignment.worker.user.name if assignment and assignment.worker and assignment.worker.user else None
    history = ComplaintStatusHistory.query.filter_by(complaint_id=item.id).order_by(ComplaintStatusHistory.created_at).all()
    evidence = ResolutionEvidence.query.filter_by(complaint_id=item.id).order_by(ResolutionEvidence.id.desc()).first()
    return {
        "id": item.id,
        "complaint_id": item.complaint_id,
        "title": item.title,
        "description": item.description,
        "category": item.category,
        "latitude": item.latitude,
        "longitude": item.longitude,
        "address": item.address,
        "photo_path": item.photo_path,
        "ai_result": item.ai_result,
        "ai_confidence": item.ai_confidence,
        "ai_objects": item.ai_objects,
        "status": item.status,
        "priority": item.priority,
        "overdue": item.overdue,
        "deadline": item.deadline.isoformat() if item.deadline else None,
        "resolution_remarks": item.resolution_remarks,
        "operational": {
            "ward": operational.ward if operational else None,
            "severity_estimate": operational.severity_estimate if operational else "Not model-estimated",
            "severity_confidence": operational.severity_confidence if operational else None,
            "priority_estimate": operational.priority_estimate if operational else "Requires review",
            "model_name": operational.model_name if operational else "Local fallback",
            "administrative_review": operational.administrative_review if operational else "Pending",
            "recurring_hotspot": operational.recurring_hotspot if operational else False,
            "route_sequence": operational.route_sequence if operational else None,
        },
        "resolved_at": item.resolved_at.isoformat() if item.resolved_at else None,
        "created_at": item.created_at.isoformat(),
        "citizen": item.citizen.name if item.citizen else None,
        "worker": worker_name,
        "history": [{"status": h.status, "remarks": h.remarks, "created_at": h.created_at.isoformat()} for h in history],
        "resolution_evidence": {
            "photo_path": evidence.photo_path,
            "remarks": evidence.remarks,
            "verification_status": evidence.verification_status,
            "latitude": evidence.latitude,
            "longitude": evidence.longitude,
            "created_at": evidence.created_at.isoformat(),
        } if evidence else None,
    }


def add_history(complaint, status, remarks=None, user_id=None):
    complaint.status = status
    db.session.add(ComplaintStatusHistory(complaint_id=complaint.id, status=status,
                                         remarks=remarks, changed_by=user_id))


def notify(user_id, title, message):
    db.session.add(Notification(user_id=user_id, title=title, message=message))


def saved_upload(file):
    if not file or file.filename == "":
        return None
    allowed = {"png", "jpg", "jpeg", "webp"}
    filename = secure_filename(file.filename)
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if extension not in allowed:
        raise ValueError("Only PNG, JPG, JPEG and WEBP images are allowed")
    unique_name = f"{uuid.uuid4().hex}.{extension}"
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], unique_name)
    file.save(path)
    return unique_name


def haversine(lat1, lon1, lat2, lon2):
    radius = 6371
    p1, p2 = math.radians(lat1), math.radians(lat2)
    delta_p = math.radians(lat2 - lat1)
    delta_l = math.radians(lon2 - lon1)
    value = math.sin(delta_p / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(delta_l / 2) ** 2
    return 2 * radius * math.asin(math.sqrt(value))


@api.get("/health")
def health():
    return jsonify({"status": "ok", "service": "CleanTrack API"})


@api.post("/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    name, email, password = data.get("name"), data.get("email", "").lower().strip(), data.get("password")
    role = data.get("role", "citizen")
    if not name or not email or not password:
        return jsonify({"message": "Name, email and password are required"}), 400
    if role not in ("citizen", "worker", "admin"):
        return jsonify({"message": "Invalid role"}), 400
    if len(password) < 6:
        return jsonify({"message": "Password must be at least 6 characters"}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists"}), 409
    user = User(name=name.strip(), email=email, phone=data.get("phone"),
                password_hash=generate_password_hash(password), role=role)
    db.session.add(user)
    db.session.flush()
    if role == "worker":
        db.session.add(Worker(user_id=user.id, department=data.get("department", "Sanitation"),
                              zone=data.get("zone")))
    db.session.commit()
    token = create_access_token(identity=str(user.id), additional_claims={"role": role})
    return jsonify({"token": token, "user": {"id": user.id, "name": user.name, "email": user.email,
                                            "role": user.role, "points": user.points}}), 201


@api.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").lower().strip()
    password = data.get("password", "")
    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"message": "Invalid email or password"}), 401
    if not user.active:
        return jsonify({"message": "This account is inactive"}), 403
    token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    return jsonify({"token": token, "user": {"id": user.id, "name": user.name, "email": user.email,
                                            "role": user.role, "points": user.points}})


@api.get("/auth/me")
@jwt_required()
def me():
    user = db.session.get(User, int(get_jwt_identity()))
    return jsonify({"id": user.id, "name": user.name, "email": user.email,
                    "role": user.role, "points": user.points, "phone": user.phone})


@api.get("/complaints/categories")
def categories():
    return jsonify(CATEGORIES)


@api.post("/complaints/check-duplicate")
@role_required("citizen")
def check_duplicate():
    data = request.get_json(silent=True) or {}
    try:
        latitude, longitude = float(data["latitude"]), float(data["longitude"])
    except (KeyError, ValueError, TypeError):
        return jsonify({"message": "Valid latitude and longitude are required"}), 400
    radius = current_app.config["DUPLICATE_RADIUS_KM"]
    matches = []
    open_statuses = {"Submitted", "Under Review", "Assigned", "In Progress"}
    for complaint in Complaint.query.filter(Complaint.status.in_(open_statuses)).all():
        distance = haversine(latitude, longitude, complaint.latitude, complaint.longitude)
        if distance <= radius:
            matches.append({"complaint_id": complaint.complaint_id, "title": complaint.title,
                            "status": complaint.status, "distance_km": round(distance, 2)})
    return jsonify({"possible_duplicates": matches})


@api.post("/complaints")
@role_required("citizen")
def create_complaint():
    user_id = int(get_jwt_identity())
    title = request.form.get("title", "").strip()
    description = request.form.get("description", "").strip()
    category = request.form.get("category", "")
    address = request.form.get("address", "")
    try:
        latitude = float(request.form.get("latitude"))
        longitude = float(request.form.get("longitude"))
    except (TypeError, ValueError):
        return jsonify({"message": "GPS latitude and longitude are required"}), 400
    if not title or not description or category not in CATEGORIES:
        return jsonify({"message": "Title, description and a valid category are required"}), 400

    photo = request.files.get("photo")
    try:
        photo_name = saved_upload(photo)
    except ValueError as error:
        return jsonify({"message": str(error)}), 400
    if not photo_name:
        return jsonify({"message": "A photograph is required"}), 400

    photo_path = os.path.join(current_app.config["UPLOAD_FOLDER"], photo_name)
    detection = detector.analyze(photo_path)
    complaint = Complaint(
        complaint_id=f"CT-{datetime.utcnow().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}",
        citizen_id=user_id, title=title, description=description, category=category,
        latitude=latitude, longitude=longitude, address=address, photo_path=photo_name,
        ai_result=detection["result"], ai_confidence=detection["confidence"],
        ai_objects=", ".join(detection["objects"]), priority="Medium",
        deadline=datetime.utcnow() + timedelta(days=3),
    )
    db.session.add(complaint)
    db.session.flush()
    citizen_profile = CitizenProfile.query.filter_by(user_id=user_id).first()
    db.session.add(OperationalComplaintMetadata(
        complaint_id=complaint.id,
        ward=citizen_profile.ward if citizen_profile and citizen_profile.ward else "Unassigned",
        severity_estimate=detection.get("severity_estimate", "Not model-estimated"),
        severity_confidence=detection["confidence"] if detection["processed"] else None,
        priority_estimate=detection.get("priority_estimate", "Requires review"),
        model_name="YOLO local adapter" if detection["processed"] else "Local fallback",
    ))
    db.session.add(ComplaintStatusHistory(complaint_id=complaint.id, status="Submitted", changed_by=user_id))
    db.session.commit()
    return jsonify(complaint_json(complaint)), 201


@api.get("/complaints")
@jwt_required()
def list_complaints():
    role = get_jwt()["role"]
    user_id = int(get_jwt_identity())
    if role == "citizen":
        items = Complaint.query.filter_by(citizen_id=user_id).order_by(Complaint.created_at.desc()).all()
    elif role == "worker":
        worker = Worker.query.filter_by(user_id=user_id).first()
        ids = [a.complaint_id for a in Assignment.query.filter_by(worker_id=worker.id).all()] if worker else []
        items = Complaint.query.filter(Complaint.id.in_(ids)).order_by(Complaint.created_at.desc()).all()
    else:
        items = Complaint.query.order_by(Complaint.created_at.desc()).all()
    return jsonify([complaint_json(item) for item in items])


@api.get("/complaints/<complaint_id>")
@jwt_required()
def get_complaint(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    role, user_id = get_jwt()["role"], int(get_jwt_identity())
    if role == "citizen" and complaint.citizen_id != user_id:
        return jsonify({"message": "Forbidden"}), 403
    if role == "worker":
        worker = Worker.query.filter_by(user_id=user_id).first()
        assigned = worker and Assignment.query.filter_by(worker_id=worker.id, complaint_id=complaint.id).first()
        if not assigned:
            return jsonify({"message": "Forbidden"}), 403
    return jsonify(complaint_json(complaint))


@api.get("/notifications")
@jwt_required()
def notifications():
    items = Notification.query.filter_by(user_id=int(get_jwt_identity())).order_by(Notification.created_at.desc()).all()
    return jsonify([{ "id": n.id, "title": n.title, "message": n.message,
                      "is_read": n.is_read, "created_at": n.created_at.isoformat()} for n in items])


@api.post("/notifications/<int:notification_id>/read")
@jwt_required()
def read_notification(notification_id):
    notification = db.session.get(Notification, notification_id)
    if not notification or notification.user_id != int(get_jwt_identity()):
        return jsonify({"message": "Notification not found"}), 404
    notification.is_read = True
    db.session.commit()
    return jsonify({"message": "Notification marked as read"})


@api.post("/complaints/<complaint_id>/feedback")
@role_required("citizen")
def feedback(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    user_id = int(get_jwt_identity())
    if not complaint or complaint.citizen_id != user_id:
        return jsonify({"message": "Complaint not found"}), 404
    data = request.get_json(silent=True) or {}
    rating = int(data.get("rating", 0))
    if rating < 1 or rating > 5:
        return jsonify({"message": "Rating must be between 1 and 5"}), 400
    if Feedback.query.filter_by(citizen_id=user_id, complaint_id=complaint.id).first():
        return jsonify({"message": "Feedback was already submitted"}), 409
    db.session.add(Feedback(citizen_id=user_id, complaint_id=complaint.id, rating=rating,
                            comment=data.get("comment", "")))
    if not RewardTransaction.query.filter_by(citizen_id=user_id, complaint_id=complaint.id, reason="Helpful feedback").first():
        user = db.session.get(User, user_id)
        user.points += 5
        db.session.add(Reward(citizen_id=user_id, points=5, reason="Helpful feedback"))
        db.session.add(RewardTransaction(citizen_id=user_id, complaint_id=complaint.id,
                                         points=5, reason="Helpful feedback"))
    db.session.commit()
    return jsonify({"message": "Feedback submitted"})


@api.get("/citizen/profile")
@role_required("citizen")
def citizen_profile_get():
    user_id = int(get_jwt_identity())
    profile = CitizenProfile.query.filter_by(user_id=user_id).first()
    if not profile:
        profile = CitizenProfile(user_id=user_id)
        db.session.add(profile)
        db.session.commit()
    import json
    try:
        preferences = json.loads(profile.notification_preferences)
    except (TypeError, json.JSONDecodeError):
        preferences = {"status_updates": True, "collection_reminders": True, "nearby_reports": False}
    user = db.session.get(User, user_id)
    return jsonify({"name": user.name, "email": user.email, "phone": user.phone,
                    "points": user.points, "locality": profile.locality, "ward": profile.ward,
                    "language": profile.language, "notification_preferences": preferences})


@api.put("/citizen/profile")
@role_required("citizen")
def citizen_profile_update():
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}
    profile = CitizenProfile.query.filter_by(user_id=user_id).first()
    if not profile:
        profile = CitizenProfile(user_id=user_id)
        db.session.add(profile)
    user = db.session.get(User, user_id)
    if data.get("name"):
        user.name = data["name"].strip()
    if data.get("phone") is not None:
        user.phone = data["phone"]
    if data.get("locality"):
        profile.locality = data["locality"].strip()
    if data.get("ward") is not None:
        profile.ward = data["ward"]
    if data.get("language") in ("en", "kn", "hi"):
        profile.language = data["language"]
    if isinstance(data.get("notification_preferences"), dict):
        import json
        profile.notification_preferences = json.dumps(data["notification_preferences"])
    db.session.commit()
    return jsonify({"message": "Profile updated"})


@api.get("/citizen/collection-schedule")
@role_required("citizen")
def citizen_collection_schedule():
    profile = CitizenProfile.query.filter_by(user_id=int(get_jwt_identity())).first()
    locality = profile.locality if profile else None
    schedule = CollectionSchedule.query.filter_by(active=True)
    if locality and locality != "Not set":
        schedule = schedule.filter(CollectionSchedule.locality.ilike(f"%{locality}%"))
    schedule = schedule.first()
    if not schedule:
        schedule = CollectionSchedule.query.filter_by(active=True).first()
    if not schedule:
        schedule = CollectionSchedule(locality="Central Zone", ward="Ward 1",
                                      wet_days="Monday, Wednesday, Friday",
                                      dry_days="Tuesday, Thursday, Saturday")
    return jsonify({"locality": schedule.locality, "ward": schedule.ward,
                    "wet_days": schedule.wet_days, "dry_days": schedule.dry_days,
                    "wet_time": schedule.wet_time, "dry_time": schedule.dry_time,
                    "reminders": ["Wet waste: place before 6:00 AM", "Dry waste: place before 7:00 AM"]})


@api.post("/citizen/missed-collection")
@role_required("citizen")
def report_missed_collection():
    data = request.get_json(silent=True) or {}
    locality = data.get("locality", "").strip()
    waste_type = data.get("waste_type")
    if not locality or waste_type not in ("Wet", "Dry"):
        return jsonify({"message": "Locality and waste type are required"}), 400
    try:
        scheduled_date = datetime.fromisoformat(data["scheduled_date"])
    except (KeyError, ValueError, TypeError):
        scheduled_date = datetime.utcnow()
    report = MissedCollection(citizen_id=int(get_jwt_identity()), locality=locality,
                              ward=data.get("ward"), waste_type=waste_type,
                              scheduled_date=scheduled_date, remarks=data.get("remarks"))
    db.session.add(report)
    db.session.commit()
    return jsonify({"id": report.id, "status": report.status,
                    "message": "Missed collection reported successfully"}), 201


@api.get("/citizen/nearby-reports")
@role_required("citizen")
def nearby_reports():
    try:
        latitude = float(request.args.get("latitude"))
        longitude = float(request.args.get("longitude"))
    except (TypeError, ValueError):
        return jsonify({"message": "Latitude and longitude are required"}), 400
    radius = float(request.args.get("radius_km", "5"))
    user_id = int(get_jwt_identity())
    items = []
    for complaint in Complaint.query.all():
        distance = haversine(latitude, longitude, complaint.latitude, complaint.longitude)
        if distance <= radius:
            support_count = ComplaintSupport.query.filter_by(complaint_id=complaint.id).count()
            followed = ComplaintFollow.query.filter_by(complaint_id=complaint.id, citizen_id=user_id).first() is not None
            supported = ComplaintSupport.query.filter_by(complaint_id=complaint.id, citizen_id=user_id).first() is not None
            items.append({"complaint_id": complaint.complaint_id, "title": complaint.title,
                          "category": complaint.category, "status": complaint.status,
                          "latitude": complaint.latitude, "longitude": complaint.longitude,
                          "distance_km": round(distance, 2), "support_count": support_count,
                          "supported": bool(supported), "followed": followed,
                          "created_at": complaint.created_at.isoformat()})
    items.sort(key=lambda item: item["distance_km"])
    return jsonify(items)


@api.post("/citizen/complaints/<complaint_id>/support")
@role_required("citizen")
def support_nearby_complaint(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    user_id = int(get_jwt_identity())
    support = ComplaintSupport.query.filter_by(complaint_id=complaint.id, citizen_id=user_id).first()
    if support:
        db.session.delete(support)
        action = "removed"
    else:
        db.session.add(ComplaintSupport(complaint_id=complaint.id, citizen_id=user_id))
        action = "added"
    db.session.commit()
    return jsonify({"action": action, "support_count": ComplaintSupport.query.filter_by(complaint_id=complaint.id).count()})


@api.post("/citizen/complaints/<complaint_id>/follow")
@role_required("citizen")
def follow_nearby_complaint(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    user_id = int(get_jwt_identity())
    follow = ComplaintFollow.query.filter_by(complaint_id=complaint.id, citizen_id=user_id).first()
    if follow:
        db.session.delete(follow)
        action = "unfollowed"
    else:
        db.session.add(ComplaintFollow(complaint_id=complaint.id, citizen_id=user_id))
        action = "followed"
    db.session.commit()
    return jsonify({"action": action})


@api.get("/locations/karnataka")
def karnataka_locations():
    state = State.query.filter_by(name="Karnataka").first()
    cities = City.query.filter_by(active=True)
    if state:
        cities = cities.filter_by(state_id=state.id)
    city_rows = cities.order_by(City.name).all()

    bengaluru = City.query.filter_by(name="Bengaluru").first()
    bengaluru_localities = []
    if bengaluru:
        for ward in Ward.query.join(Zone).filter(Zone.city_id == bengaluru.id).all():
            bengaluru_localities.extend([item.name for item in Locality.query.filter_by(ward_id=ward.id, active=True).all()])

    fallback_cities = ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi-Dharwad", "Belagavi",
                       "Kalaburagi", "Davanagere", "Shivamogga", "Tumakuru", "Ballari",
                       "Vijayapura", "Udupi"]
    fallback_localities = ["Indiranagar", "Whitefield", "Jayanagar", "JP Nagar", "Koramangala",
                           "HSR Layout", "Electronic City", "Marathahalli", "Bellandur", "BTM Layout",
                           "Rajajinagar", "Malleshwaram", "Basavanagudi", "Vijayanagar", "Yelahanka",
                           "Hebbal", "Banashankari", "Basaveshwaranagar", "Kengeri", "KR Puram",
                           "Mahadevapura", "Sarjapur Road", "Brookefield", "MG Road", "Ulsoor"]
    if not bengaluru_localities:
        bengaluru_localities = fallback_localities

    return jsonify({"state": "Karnataka", "cities": [row.name for row in city_rows] or fallback_cities,
                    "localities": {"Bengaluru": sorted(set(bengaluru_localities))}})


@api.get("/worker/tasks")
@role_required("worker")
def worker_tasks():
    user_id = int(get_jwt_identity())
    worker = Worker.query.filter_by(user_id=user_id).first()
    if not worker:
        return jsonify([])
    ids = [assignment.complaint_id for assignment in Assignment.query.filter_by(worker_id=worker.id).all()] 
    items = Complaint.query.filter(Complaint.id.in_(ids)).order_by(Complaint.created_at.desc()).all()
    return jsonify([complaint_json(item) for item in items])


@api.post("/worker/complaints/<complaint_id>/status")
@role_required("worker")
def worker_status(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    worker = Worker.query.filter_by(user_id=int(get_jwt_identity())).first()
    if not worker or not Assignment.query.filter_by(worker_id=worker.id, complaint_id=complaint.id).first():
        return jsonify({"message": "Complaint is not assigned to you"}), 403
    status = (request.get_json(silent=True) or {}).get("status")
    if status not in ("In Progress",):
        return jsonify({"message": "Workers can only move tasks to In Progress here"}), 400
    add_history(complaint, status, "Cleaning work started", worker.user_id)
    db.session.commit()
    notify(complaint.citizen_id, "Work started", f"Cleaning work for {complaint.complaint_id} is in progress.")
    db.session.commit()
    return jsonify(complaint_json(complaint))


@api.post("/worker/complaints/<complaint_id>/evidence")
@role_required("worker")
def submit_evidence(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    worker = Worker.query.filter_by(user_id=int(get_jwt_identity())).first()
    if not worker or not Assignment.query.filter_by(worker_id=worker.id, complaint_id=complaint.id).first():
        return jsonify({"message": "Complaint is not assigned to you"}), 403
    photo = request.files.get("photo")
    try:
        photo_name = saved_upload(photo)
    except ValueError as error:
        return jsonify({"message": str(error)}), 400
    if not photo_name:
        return jsonify({"message": "After-cleaning photograph is required"}), 400
    try:
        latitude = float(request.form.get("latitude")) if request.form.get("latitude") else None
        longitude = float(request.form.get("longitude")) if request.form.get("longitude") else None
    except ValueError:
        latitude, longitude = None, None
    remarks = request.form.get("remarks", "")
    db.session.add(ResolutionEvidence(complaint_id=complaint.id, worker_id=worker.id,
                                      photo_path=photo_name, latitude=latitude,
                                      longitude=longitude, remarks=remarks,
                                      verification_status="Pending"))
    add_history(complaint, "Under Review", "Resolution evidence submitted for admin verification", worker.user_id)
    db.session.commit()
    notify(complaint.citizen_id, "Evidence submitted", f"Cleaning evidence for {complaint.complaint_id} awaits municipal approval.")
    db.session.commit()
    return jsonify(complaint_json(complaint))


@api.get("/admin/dashboard")
@role_required("admin")
def admin_dashboard():
    all_complaints = Complaint.query.all()
    status_counts = {status: Complaint.query.filter_by(status=status).count() for status in
                     ["Submitted", "Under Review", "Assigned", "In Progress", "Resolved", "Rejected"]}
    category_counts = [{"category": category, "count": Complaint.query.filter_by(category=category).count()}
                       for category in CATEGORIES]
    now = datetime.utcnow()
    monthly = []
    for offset in range(5, -1, -1):
        month = (now.replace(day=1) - timedelta(days=30 * offset)).replace(day=1)
        end = (month.replace(year=month.year + 1, month=1) if month.month == 12
               else month.replace(month=month.month + 1))
        count = Complaint.query.filter(Complaint.created_at >= month, Complaint.created_at < end).count()
        monthly.append({"month": month.strftime("%b"), "count": count})
    workers = []
    for worker in Worker.query.all():
        worker_complaints = Assignment.query.filter_by(worker_id=worker.id).count()
        completed = Assignment.query.join(Complaint).filter(Assignment.worker_id == worker.id,
                                                             Complaint.status == "Resolved").count()
        workers.append({"name": worker.user.name, "assigned": worker_complaints, "completed": completed})

    resolved = status_counts["Resolved"]
    resolution_rate = round(resolved / len(all_complaints) * 100, 1) if all_complaints else 0

    hotspots = []
    for complaint in all_complaints:
        nearby = sum(1 for other in all_complaints
                     if haversine(complaint.latitude, complaint.longitude, other.latitude, other.longitude) <= 1.0)
        if nearby >= 1:
            level = "High" if nearby >= 5 else "Medium" if nearby >= 3 else "Low"
            hotspots.append({"latitude": complaint.latitude, "longitude": complaint.longitude,
                             "count": nearby, "priority": level, "address": complaint.address})

    return jsonify({
        "kpis": {
            "total_complaints": len(all_complaints), "pending": status_counts["Submitted"] + status_counts["Under Review"],
            "assigned": status_counts["Assigned"], "in_progress": status_counts["In Progress"],
            "resolved": resolved, "citizens": User.query.filter_by(role="citizen").count(),
            "workers": Worker.query.filter_by(active=True).count(), "resolution_rate": resolution_rate,
        },
        "status_counts": status_counts,
        "monthly_trends": monthly,
        "category_distribution": category_counts,
        "worker_performance": workers,
        "hotspots": hotspots,
        "recent_complaints": [complaint_json(item) for item in Complaint.query.order_by(Complaint.created_at.desc()).limit(8).all()],
    })


@api.get("/admin/users")
@role_required("admin")
def admin_users():
    users = User.query.order_by(User.created_at.desc()).all()
    result = []
    for user in users:
        worker = Worker.query.filter_by(user_id=user.id).first() if user.role == "worker" else None
        result.append({"id": user.id, "worker_id": worker.id if worker else None,
                       "name": user.name, "email": user.email, "phone": user.phone,
                       "role": user.role, "points": user.points, "active": user.active,
                       "created_at": user.created_at.isoformat()})
    return jsonify(result)


@api.post("/admin/complaints/<complaint_id>/assign")
@role_required("admin")
def assign_complaint(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    data = request.get_json(silent=True) or {}
    worker = db.session.get(Worker, int(data.get("worker_id", 0)))
    if not worker:
        return jsonify({"message": "Worker not found"}), 404
    existing = Assignment.query.filter_by(complaint_id=complaint.id).first()
    if existing:
        db.session.delete(existing)
    db.session.add(Assignment(complaint_id=complaint.id, worker_id=worker.id,
                              assigned_by=int(get_jwt_identity())))
    if data.get("priority"):
        complaint.priority = data["priority"]
    add_history(complaint, "Assigned", f"Assigned to {worker.user.name}", int(get_jwt_identity()))
    db.session.commit()
    notify(worker.user_id, "New assignment", f"You have been assigned {complaint.complaint_id}.")
    notify(complaint.citizen_id, "Complaint assigned", f"{complaint.complaint_id} has been assigned to a sanitation worker.")
    db.session.commit()
    return jsonify(complaint_json(complaint))


@api.post("/admin/complaints/<complaint_id>/verify")
@role_required("admin")
def verify_complaint(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    data = request.get_json(silent=True) or {}
    decision = data.get("decision")
    evidence = ResolutionEvidence.query.filter_by(complaint_id=complaint.id).order_by(ResolutionEvidence.id.desc()).first()
    if decision == "approve":
        if evidence:
            evidence.verification_status = "Approved"
            evidence.verified_by = int(get_jwt_identity())
        complaint.resolved_at = datetime.utcnow()
        add_history(complaint, "Resolved", "Resolution verified and approved", int(get_jwt_identity()))
        existing = RewardTransaction.query.filter_by(citizen_id=complaint.citizen_id,
                                                     complaint_id=complaint.id,
                                                     reason="Verified complaint resolution").first()
        if not existing:
            citizen = db.session.get(User, complaint.citizen_id)
            citizen.points += 10
            db.session.add(Reward(citizen_id=citizen.id, points=10, reason="Verified complaint resolution"))
            db.session.add(RewardTransaction(citizen_id=citizen.id, complaint_id=complaint.id,
                                             points=10, reason="Verified complaint resolution"))
        notify(complaint.citizen_id, "Complaint resolved", f"{complaint.complaint_id} was verified and resolved.")
    elif decision == "reject":
        if evidence:
            evidence.verification_status = "Rejected"
            evidence.verified_by = int(get_jwt_identity())
        add_history(complaint, "In Progress", data.get("reason", "Additional evidence required"), int(get_jwt_identity()))
        notify(complaint.citizen_id, "Evidence rejected", data.get("reason", "Additional evidence is required."))
    else:
        return jsonify({"message": "Decision must be approve or reject"}), 400
    db.session.commit()
    return jsonify(complaint_json(complaint))


@api.post("/admin/complaints/<complaint_id>/reject")
@role_required("admin")
def reject_complaint(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    reason = (request.get_json(silent=True) or {}).get("reason", "Rejected by municipal administrator")
    add_history(complaint, "Rejected", reason, int(get_jwt_identity()))
    notify(complaint.citizen_id, "Complaint rejected", reason)
    db.session.commit()
    return jsonify(complaint_json(complaint))


@api.post("/admin/escalate")
@role_required("admin")
def run_escalation():
    changed = 0
    for complaint in Complaint.query.filter(Complaint.status.not_in(["Resolved", "Rejected"])).all():
        if complaint.deadline and complaint.deadline < datetime.utcnow() and not complaint.overdue:
            complaint.overdue = True
            complaint.priority = "High"
            db.session.add(ComplaintStatusHistory(complaint_id=complaint.id, status=complaint.status,
                                                 remarks="Deadline exceeded - escalation triggered",
                                                 changed_by=int(get_jwt_identity())))
            notify(complaint.citizen_id, "Complaint overdue", f"{complaint.complaint_id} has exceeded its resolution deadline.")
            changed += 1
    db.session.commit()
    return jsonify({"escalated": changed})


@api.get("/admin/ward-analytics")
@role_required("admin")
def ward_analytics():
    wards = {}
    for complaint in Complaint.query.all():
        profile = CitizenProfile.query.filter_by(user_id=complaint.citizen_id).first()
        metadata = OperationalComplaintMetadata.query.filter_by(complaint_id=complaint.id).first()
        ward = (metadata.ward if metadata and metadata.ward not in (None, "Unassigned") else
                profile.ward if profile and profile.ward else "Unassigned")
        ward_row = wards.setdefault(ward, {"ward": ward, "total": 0, "resolved": 0,
                                           "overdue": 0, "open": 0})
        ward_row["total"] += 1
        ward_row["resolved"] += complaint.status == "Resolved"
        ward_row["overdue"] += complaint.overdue
        ward_row["open"] += complaint.status not in ("Resolved", "Rejected")
    return jsonify({"wards": sorted(wards.values(), key=lambda row: row["total"], reverse=True)})


@api.get("/admin/sla-monitor")
@role_required("admin")
def sla_monitor():
    items = []
    now = datetime.utcnow()
    for complaint in Complaint.query.filter(Complaint.status.not_in(["Resolved", "Rejected"])).all():
        deadline = complaint.deadline
        remaining_hours = round((deadline - now).total_seconds() / 3600, 1) if deadline else None
        items.append({"complaint_id": complaint.complaint_id, "title": complaint.title,
                      "priority": complaint.priority, "status": complaint.status,
                      "deadline": deadline.isoformat() if deadline else None,
                      "remaining_hours": remaining_hours,
                      "overdue": bool(deadline and deadline < now)})
    items.sort(key=lambda item: item["remaining_hours"] if item["remaining_hours"] is not None else float("inf"))
    return jsonify({"items": items, "overdue_count": sum(item["overdue"] for item in items)})


@api.get("/admin/monthly-report")
@role_required("admin")
def monthly_report():
    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    complaints = Complaint.query.filter(Complaint.created_at >= month_start).all()
    resolved = sum(item.status == "Resolved" for item in complaints)
    return jsonify({"month": now.strftime("%B %Y"), "total": len(complaints),
                    "resolved": resolved,
                    "resolution_rate": round(resolved / len(complaints) * 100, 1) if complaints else 0,
                    "overdue": sum(item.overdue for item in complaints),
                    "generated_at": now.isoformat()})


@api.post("/admin/complaints/<complaint_id>/operational")
@role_required("admin")
def update_operational_metadata(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    metadata = OperationalComplaintMetadata.query.filter_by(complaint_id=complaint.id).first()
    if not metadata:
        metadata = OperationalComplaintMetadata(complaint_id=complaint.id)
        db.session.add(metadata)
    data = request.get_json(silent=True) or {}
    if data.get("ward"):
        metadata.ward = data["ward"].strip()
    if data.get("severity_estimate"):
        metadata.severity_estimate = data["severity_estimate"]
    if data.get("priority_estimate"):
        metadata.priority_estimate = data["priority_estimate"]
        complaint.priority = data["priority_estimate"] if data["priority_estimate"] in ("Low", "Medium", "High") else complaint.priority
    if data.get("administrative_review"):
        metadata.administrative_review = data["administrative_review"]
    db.session.commit()
    return jsonify(complaint_json(complaint))


@api.get("/admin/route-suggestions")
@role_required("admin")
def route_suggestions():
    pending = Complaint.query.filter(Complaint.status.in_(["Assigned", "In Progress"])).all()
    pending.sort(key=lambda item: (0 if item.priority == "High" else 1 if item.priority == "Medium" else 2,
                                   item.created_at))
    route = []
    for sequence, complaint in enumerate(pending, start=1):
        metadata = OperationalComplaintMetadata.query.filter_by(complaint_id=complaint.id).first()
        if metadata:
            metadata.route_sequence = sequence
        route.append({"sequence": sequence, "complaint_id": complaint.complaint_id,
                      "latitude": complaint.latitude, "longitude": complaint.longitude,
                      "address": complaint.address, "priority": complaint.priority,
                      "status": complaint.status})
    db.session.commit()
    return jsonify({"suggested_route": route,
                    "notice": "Model/order estimates are administrative suggestions and require dispatch review."})


@api.post("/admin/complaints/<complaint_id>/hotspot-check")
@role_required("admin")
def hotspot_check(complaint_id):
    complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not complaint:
        return jsonify({"message": "Complaint not found"}), 404
    nearby = 0
    for other in Complaint.query.filter(Complaint.id != complaint.id).all():
        if haversine(complaint.latitude, complaint.longitude, other.latitude, other.longitude) <= 1.0:
            nearby += 1
    recurring = nearby >= 2
    metadata = OperationalComplaintMetadata.query.filter_by(complaint_id=complaint.id).first()
    if not metadata:
        metadata = OperationalComplaintMetadata(complaint_id=complaint.id)
        db.session.add(metadata)
    metadata.recurring_hotspot = recurring
    db.session.commit()
    return jsonify({"recurring_hotspot": recurring, "nearby_complaint_count": nearby,
                    "notice": "Recurring hotspot classification requires administrative review."})


@api.get("/rewards")
@jwt_required()
def rewards():
    user_id = int(get_jwt_identity())
    transactions = RewardTransaction.query.filter_by(citizen_id=user_id).order_by(RewardTransaction.created_at.desc()).all()
    leaderboard = User.query.filter_by(role="citizen").order_by(User.points.desc()).limit(10).all()
    return jsonify({
        "points": db.session.get(User, user_id).points,
        "transactions": [{"points": t.points, "reason": t.reason, "created_at": t.created_at.isoformat()} for t in transactions],
        "leaderboard": [{"name": u.name, "points": u.points} for u in leaderboard],
    })
