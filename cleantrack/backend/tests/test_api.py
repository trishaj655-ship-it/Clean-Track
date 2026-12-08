import pytest
from app import create_app
from app.models import db


@pytest.fixture()
def client():
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
        "JWT_SECRET_KEY": "test-secret",
        "UPLOAD_FOLDER": "/tmp/cleantrack-test-uploads",
    })
    with app.app_context():
        db.create_all()
    with app.test_client() as test_client:
        yield test_client


def login(client, email, password):
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    return response


def register(client, name, email, password, role="citizen"):
    return client.post("/api/auth/register", json={
        "name": name,
        "email": email,
        "password": password,
        "role": role,
    })


def test_health(client):
    assert client.get("/api/health").status_code == 200


def test_citizen_registration_and_role_restriction(client):
    registered = register(client, "Test Citizen", "citizen@test.local", "Password123")
    assert registered.status_code == 201
    token = registered.get_json()["token"]

    forbidden = client.get("/api/admin/dashboard", headers={"Authorization": f"Bearer {token}"})
    assert forbidden.status_code == 403


def test_login_rejects_bad_password(client):
    register(client, "Test Worker", "worker@test.local", "Password123", "worker")
    assert login(client, "worker@test.local", "wrong-password").status_code == 401


def test_citizen_profile_and_nearby_endpoints(client):
    registered = register(client, "Map Citizen", "map@test.local", "Password123")
    token = registered.get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    profile = client.get("/api/citizen/profile", headers=headers)
    assert profile.status_code == 200

    updated = client.put("/api/citizen/profile", headers=headers, json={
        "locality": "Central Zone",
        "ward": "Ward 1",
        "language": "kn",
        "notification_preferences": {"status_updates": True, "collection_reminders": True},
    })
    assert updated.status_code == 200

    nearby = client.get("/api/citizen/nearby-reports?latitude=28.6139&longitude=77.2090", headers=headers)
    assert nearby.status_code == 200
