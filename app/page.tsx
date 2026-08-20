"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Screen = "home" | "instructions" | "camera" | "processing" | "results";
type Result = { risk: "lower" | "higher"; message: string } | null;

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

const disclaimer =
  "This app provides an initial risk screening only. It cannot diagnose anemia. A blood test is required for confirmation.";

const checklist = [
  "Good lighting",
  "Steady camera",
  "Look straight ahead",
  "Gently pull down lower eyelid",
  "Conjunctiva clearly visible",
  "No filters or enhancements"
];

async function fileToDataUrl(file: File) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Page() {
  const [screen, setScreen] = useState<Screen>("home");
  const [captured, setCaptured] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingStep, setLoadingStep] = useState("image quality check");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const pipeline = useMemo(
    () => ["image quality check", "conjunctiva detection", "feature extraction", "model inference", "risk result"],
    []
  );

  async function submitImage(file: File) {
    setError(null);
    const preview = await fileToDataUrl(file);
    setCaptured(preview);
    setScreen("processing");

    for (const step of pipeline) {
      setLoadingStep(step);
      await new Promise((r) => setTimeout(r, 350));
    }

    const form = new FormData();
    form.append("file", file);
    const response = await fetch(`${API_BASE}/screen`, { method: "POST", body: form });
    const data = await response.json();

    if (!response.ok) {
      setError(data.detail ?? "Unable to analyse image. Please retake the photo.");
      setScreen("camera");
      return;
    }

    setResult(data);
    setScreen("results");
  }

  useEffect(() => {
    const startCamera = async () => {
      if (screen !== "camera" || !navigator.mediaDevices?.getUserMedia) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        setError("Camera access is blocked. Please enable camera permissions or upload a photo.");
      }
    };

    startCamera();

    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [screen]);

  async function captureFromCamera() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) return;

    await submitImage(new File([blob], "capture.jpg", { type: "image/jpeg" }));
  }

  return (
    <main className="app-shell">
      <section className="card">
        {screen === "home" && (
          <>
            <p className="eyebrow">Smartphone-first screening</p>
            <h1>AnemiaCheck AI</h1>
            <p className="lead">
              A quick preliminary anemia risk screening tool using a photo of the lower eyelid and conjunctiva.
            </p>
            <button onClick={() => setScreen("instructions")} className="primary">
              Start Screening
            </button>
          </>
        )}

        {screen === "instructions" && (
          <>
            <h2>Before you start</h2>
            <ul className="checklist">
              {checklist.map((item) => (
                <li key={item}>✓ {item}</li>
              ))}
            </ul>
            <button onClick={() => setScreen("camera")} className="primary">
              Take Photo
            </button>
            <button onClick={() => setScreen("home")} className="secondary">
              Back
            </button>
          </>
        )}

        {screen === "camera" && (
          <>
            <h2>Camera Capture</h2>
            <p className="lead">Allow camera access, line up the lower eyelid in the guide, then tap Use This Photo.</p>
            <div className="camera-frame">
              <video ref={videoRef} autoPlay playsInline muted />
              <div className="guide" />
            </div>
            <div className="row">
              <label className="secondary upload-label">
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && submitImage(e.target.files[0])}
                />
              </label>
              <button onClick={captureFromCamera} className="primary">
                Use This Photo
              </button>
            </div>
            {error && <p className="error">{error}</p>}
            <canvas ref={canvasRef} className="hidden" />
          </>
        )}

        {screen === "processing" && (
          <>
            <div className="spinner" />
            <h2>Analysing your image...</h2>
            <ol className="pipeline">
              {pipeline.map((step) => (
                <li key={step} className={step === loadingStep ? "active" : ""}>
                  {step}
                </li>
              ))}
            </ol>
          </>
        )}

        {screen === "results" && result && (
          <>
            <p className="eyebrow">Screening result</p>
            <h2>{result.risk === "higher" ? "Higher Risk of Anemia" : "Lower Risk of Anemia"}</h2>
            <p className="result-message">{result.message}</p>
            <p className="disclaimer">{disclaimer}</p>
            <div className="row wrap">
              <button onClick={() => setScreen("instructions")} className="primary">
                Take Another Test
              </button>
              <button onClick={() => setScreen("home")} className="secondary">
                Learn More
              </button>
            </div>
          </>
        )}
      </section>
      <footer className="footer">{disclaimer}</footer>
    </main>
  );
}
