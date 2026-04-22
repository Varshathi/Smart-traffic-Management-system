from ultralytics import YOLO
import cv2

# Load YOLOv8
model = YOLO("yolov8n.pt")

# Open webcam
cap = cv2.VideoCapture("http://10.25.71.92:8080/video")

# ✅ Keep a set of unique IDs for each vehicle type
unique_ids = {"car": set(), "bus": set(), "truck": set(), "motorcycle": set(), "bicycle": set()}

while True:
    ret, frame = cap.read()
    if not ret:
        break

    # Run YOLO with tracking (ByteTrack by default)
    results = model.track(frame, persist=True, verbose=False)

    # Draw detections
    annotated_frame = results[0].plot()

    # Loop through detections
    for box in results[0].boxes:
        cls = int(box.cls[0])   # class index
        label = model.names[cls]
        track_id = int(box.id[0]) if box.id is not None else None  # get track ID

        if label in unique_ids and track_id is not None:
            unique_ids[label].add(track_id)   # ✅ only add new IDs

    # Display unique counts
    y = 30
    for vehicle, ids in unique_ids.items():
        cv2.putText(annotated_frame, f"{vehicle}: {len(ids)}", (10, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0,255,0), 2)
        y += 30

    cv2.imshow("Unique Vehicle Counting", annotated_frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
cv2.destroyAllWindows()