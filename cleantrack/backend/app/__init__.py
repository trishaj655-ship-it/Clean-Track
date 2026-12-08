import os
from flask import Flask, send_from_directory, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from dotenv import load_dotenv

load_dotenv()

from config import Config
from app.models import db


def create_app(config=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if config:
        app.config.update(config)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    db.init_app(app)
    CORS(app, resources={r"/api/*": {"origins": "*"}})
    JWTManager(app)

    from app.routes.api import api
    app.register_blueprint(api, url_prefix="/api")

    @app.route("/uploads/<path:filename>")
    def uploaded_file(filename):
        return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

    @app.errorhandler(413)
    def file_too_large(_error):
        return jsonify({"message": "File exceeds the 10 MB upload limit"}), 413

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({"message": str(error.description)}), 404

    with app.app_context():
        db.create_all()

    return app
