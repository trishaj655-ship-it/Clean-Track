from datetime import datetime, timedelta
from werkzeug.security import generate_password_hash

from app import create_app, db
from app.models import (
    User, Worker, Complaint, Assignment, ComplaintStatusHistory,
    Notification, RewardTransaction,
)

app = create_app()

with app.app_context():
    db.create_all()

    def ensure_user(name, email, password, role, phone=None):
        user = User.query.filter_by(email=email).first()
        if not user:
            user = User(
                name=name,
                email=email,
                phone=phone,
                password_hash=generate_password_hash(password),
                role=role,
                points=25 if role == "citizen" else 0,
            )
            db.session.add(user)
            db.session.flush()
        if role == "worker" and not Worker.query.filter_by(user_id=user.id).first():
            db.session.add(Worker(user_id=user.id, department="Sanitation", zone="Central Zone"))
        return user

    citizen = ensure_user("Aarav Citizen", "citizen@cleantrack.demo", "Citizen@123", "citizen", "9876543210")
    worker = ensure_user("Ravi Kumar", "worker@cleantrack.demo", "Worker@123", "worker", "9876543211")
    ensure_user("Municipal Admin", "admin@cleantrack.demo", "Admin@123", "admin", "9876543212")

    db.session.commit()

    from app.models import CollectionSchedule, State, City, Zone, Ward, Locality
    if CollectionSchedule.query.count() == 0:
        db.session.add(CollectionSchedule(
            locality="Central Zone",
            ward="Ward 1",
            wet_days="Monday, Wednesday, Friday",
            dry_days="Tuesday, Thursday, Saturday",
        ))
        db.session.commit()

    state = State.query.filter_by(name="Karnataka").first()
    if not state:
        state = State(name="Karnataka")
        db.session.add(state)
        db.session.flush()
        cities = ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi-Dharwad", "Belagavi",
                  "Kalaburagi", "Davanagere", "Shivamogga", "Tumakuru", "Ballari",
                  "Vijayapura", "Udupi"]
        for city_name in cities:
            db.session.add(City(state_id=state.id, name=city_name))
        db.session.flush()

    bengaluru = City.query.filter_by(name="Bengaluru").first()
    if bengaluru:
        zone = Zone.query.filter_by(city_id=bengaluru.id, name="Demo Zone 1").first()
        if not zone:
            zone = Zone(city_id=bengaluru.id, name="Demo Zone 1")
            db.session.add(zone)
            db.session.flush()
        ward = Ward.query.filter_by(zone_id=zone.id, name="Configurable Ward").first()
        if not ward:
            ward = Ward(zone_id=zone.id, name="Configurable Ward")
            db.session.add(ward)
            db.session.flush()
        locality_names = ["Indiranagar", "Whitefield", "Jayanagar", "JP Nagar", "Koramangala",
                          "HSR Layout", "Electronic City", "Marathahalli", "Bellandur", "BTM Layout",
                          "Rajajinagar", "Malleshwaram", "Basavanagudi", "Vijayanagar", "Yelahanka",
                          "Hebbal", "Banashankari", "Basaveshwaranagar", "Kengeri", "KR Puram",
                          "Mahadevapura", "Sarjapur Road", "Brookefield", "MG Road", "Ulsoor"]
        for locality_name in locality_names:
            if not Locality.query.filter_by(ward_id=ward.id, name=locality_name).first():
                db.session.add(Locality(ward_id=ward.id, name=locality_name))
        db.session.commit()

    demo_locations = {
        "CT-DEMO-0001": ("Roadside garbage near market", "Roadside Garbage", 12.9719, 77.6412, "Demo: Indiranagar, Bengaluru"),
        "CT-DEMO-0002": ("Overflowing public dustbin", "Overflowing Dustbin", 12.9784, 77.6408, "Demo: 100 Feet Road, Indiranagar, Bengaluru"),
        "CT-DEMO-0003": ("Plastic waste at bus stop", "Plastic Waste", 12.9698, 77.6496, "Demo: Indiranagar bus stop, Bengaluru"),
        "CT-DEMO-0004": ("Drain blocked by waste", "Drainage Waste", 12.9730, 77.6240, "Demo: Indiranagar, Bengaluru"),
    }
    for complaint_id, values in demo_locations.items():
        complaint = Complaint.query.filter_by(complaint_id=complaint_id).first()
        if complaint:
            complaint.title, complaint.category, complaint.latitude, complaint.longitude, complaint.address = values
    db.session.commit()

    worker_record = Worker.query.filter_by(user_id=worker.id).first()
    if Complaint.query.count() == 0:
        samples = [
            ("Roadside garbage near market", "Garbage bags left beside the main market road.", "Roadside Garbage", 12.9719, 77.6412, "Demo: Indiranagar, Bengaluru", "Submitted", "Medium"),
            ("Overflowing public dustbin", "The community dustbin has overflowed onto the pavement.", "Overflowing Dustbin", 12.9784, 77.6408, "Demo: 100 Feet Road, Indiranagar, Bengaluru", "Assigned", "High"),
            ("Plastic waste at bus stop", "Plastic bottles and bags are accumulating at the bus stop.", "Plastic Waste", 12.9698, 77.6496, "Demo: Indiranagar bus stop, Bengaluru", "In Progress", "Medium"),
            ("Drain blocked by waste", "Sanitation waste is blocking the roadside drain.", "Drainage Waste", 12.9730, 77.6240, "Demo: Indiranagar, Bengaluru", "Resolved", "High"),
        ]

        for index, (title, description, category, latitude, longitude, address, status, priority) in enumerate(samples):
            complaint = Complaint(
                complaint_id=f"CT-DEMO-{index + 1:04d}",
                citizen_id=citizen.id,
                title=title,
                description=description,
                category=category,
                latitude=latitude,
                longitude=longitude,
                address=address,
                photo_path=None,
                ai_result="Pending manual verification",
                ai_confidence=None,
                ai_objects="",
                status=status,
                priority=priority,
                deadline=datetime.utcnow() + timedelta(days=3),
                created_at=datetime.utcnow() - timedelta(days=index),
            )
            db.session.add(complaint)
            db.session.flush()
            db.session.add(ComplaintStatusHistory(
                complaint_id=complaint.id,
                status="Submitted",
                remarks="Demo complaint submitted",
                changed_by=citizen.id,
            ))

            if status in ("Assigned", "In Progress", "Resolved"):
                db.session.add(Assignment(
                    complaint_id=complaint.id,
                    worker_id=worker_record.id,
                    assigned_by=1,
                    status="Assigned",
                ))
                db.session.add(ComplaintStatusHistory(
                    complaint_id=complaint.id,
                    status="Assigned",
                    remarks="Assigned by municipal administrator",
                    changed_by=1,
                ))

            if status == "In Progress":
                db.session.add(ComplaintStatusHistory(
                    complaint_id=complaint.id,
                    status="In Progress",
                    remarks="Cleaning work started",
                    changed_by=worker.id,
                ))

            if status == "Resolved":
                complaint.resolved_at = datetime.utcnow() - timedelta(hours=8)
                db.session.add(ComplaintStatusHistory(
                    complaint_id=complaint.id,
                    status="Resolved",
                    remarks="Resolution verified and approved",
                    changed_by=1,
                ))
                existing = RewardTransaction.query.filter_by(
                    citizen_id=citizen.id,
                    complaint_id=complaint.id,
                    reason="Verified complaint resolution",
                ).first()
                if not existing:
                    db.session.add(RewardTransaction(
                        citizen_id=citizen.id,
                        complaint_id=complaint.id,
                        points=10,
                        reason="Verified complaint resolution",
                    ))

    db.session.commit()

    print("CleanTrack seed data created.")
    print("Citizen: citizen@cleantrack.demo / Citizen@123")
    print("Worker:  worker@cleantrack.demo / Worker@123")
    print("Admin:   admin@cleantrack.demo / Admin@123")
