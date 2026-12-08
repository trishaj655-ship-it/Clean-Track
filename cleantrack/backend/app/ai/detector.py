from pathlib import Path

class GarbageDetector:
    """Optional YOLO adapter. Without a YOLO model, processing is explicitly marked pending."""

    def __init__(self):
        self.model = None
        model_path = Path(__file__).resolve().parents[2] / "models" / "garbage-yolo.pt"
        try:
            if model_path.exists():
                from ultralytics import YOLO
                self.model = YOLO(str(model_path))
        except Exception:
            self.model = None

    def analyze(self, image_path):
        if self.model is None:
            return {
                "result": "Pending manual verification",
                "confidence": None,
                "objects": [],
                "processed": False,
                "severity_estimate": "Not model-estimated",
                "priority_estimate": "Requires review",
            }
        predictions = self.model.predict(source=image_path, conf=0.25, verbose=False)
        names = []
        confidence = 0.0
        for prediction in predictions:
            for box in prediction.boxes:
                names.append(prediction.names[int(box.cls[0])])
                confidence = max(confidence, float(box.conf[0]))
        unique_names = sorted(set(names))
        processed_confidence = round(confidence, 3)
        severity = "High" if len(unique_names) >= 3 or processed_confidence >= 0.75 else "Medium" if unique_names or processed_confidence >= 0.4 else "Low"
        priority = "High" if severity == "High" else "Medium" if severity == "Medium" else "Low"
        return {
            "result": "Garbage detected" if unique_names else "No garbage detected",
            "confidence": processed_confidence,
            "objects": unique_names,
            "processed": True,
            "severity_estimate": f"Model estimate: {severity}",
            "priority_estimate": f"Model estimate: {priority}",
        }
