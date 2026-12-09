"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import {
  Camera,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  ShieldCheck,
} from "lucide-react";

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (selfieBase64: string) => void;
  actionType: "PUNCH_IN" | "PUNCH_OUT";
  isSubmitting?: boolean;
}

export function CameraModal({
  isOpen,
  onClose,
  onCapture,
  actionType,
  isSubmitting = false,
}: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const deviceOrientationRef = useRef<{ beta: number; gamma: number } | null>(null);

  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [capturedSizeKb, setCapturedSizeKb] = useState<number | null>(null);

  useEffect(() => {
    const handleDeviceOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      deviceOrientationRef.current = {
        beta: event.beta,
        gamma: event.gamma,
      };
    };

    window.addEventListener("deviceorientation", handleDeviceOrientation);
    return () => {
      window.removeEventListener("deviceorientation", handleDeviceOrientation);
    };
  }, []);

  // Stop camera tracks cleanly
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Start live front camera feed
  const startCamera = useCallback(async () => {
    setCameraError(null);
    setIsInitializing(true);
    setCapturedImage(null);

    // Stop existing stream if any
    stopCamera();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          "Camera access (getUserMedia) is not supported in this browser."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 640 },
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsInitializing(false);
    } catch (err: unknown) {
      setIsInitializing(false);
      let errorMsg =
        "Live camera access was denied or is unavailable. Front camera verification is mandatory for biometric check-in.";
      if (err instanceof Error) {
        if (
          err.name === "NotAllowedError" ||
          err.name === "PermissionDeniedError"
        ) {
          errorMsg =
            "Camera permission denied. Please allow camera permissions in your browser address bar/site settings to verify your identity.";
        } else if (
          err.name === "NotFoundError" ||
          err.name === "DevicesNotFoundError"
        ) {
          errorMsg =
            "No front camera detected on your device. Please ensure a camera is connected.";
        } else {
          errorMsg = err.message || errorMsg;
        }
      }
      setCameraError(errorMsg);
    }
  }, [stopCamera]);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
      setCapturedImage(null);
      setCameraError(null);
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  // Capture an upright portrait frame and compress it for upload.
  const handleCapture = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    if (video.videoWidth === 0 || video.videoHeight === 0) return;

    let source: HTMLVideoElement | HTMLCanvasElement = video;
    let sourceWidth = video.videoWidth;
    let sourceHeight = video.videoHeight;

    const rawScreenAngle =
      window.screen.orientation?.angle ??
      (window as Window & { orientation?: number }).orientation ??
      0;
    const screenAngle = ((rawScreenAngle % 360) + 360) % 360;
    const deviceOrientation = deviceOrientationRef.current;
    const isUpsideDown =
      screenAngle === 180 ||
      (screenAngle === 0 &&
        deviceOrientation !== null &&
        Math.abs(deviceOrientation.gamma) < 45 &&
        (deviceOrientation.beta < -45 || deviceOrientation.beta > 135));
    let rotationDegrees = 0;
    if (isUpsideDown) {
      rotationDegrees = sourceWidth > sourceHeight ? 90 : 180;
    } else if (screenAngle === 270) {
      rotationDegrees = 90;
    } else if (sourceWidth > sourceHeight) {
      rotationDegrees = -90;
    }

    if (rotationDegrees !== 0) {
      const isQuarterTurn = Math.abs(rotationDegrees) === 90;
      const uprightCanvas = document.createElement("canvas");
      uprightCanvas.width = isQuarterTurn ? sourceHeight : sourceWidth;
      uprightCanvas.height = isQuarterTurn ? sourceWidth : sourceHeight;
      const uprightContext = uprightCanvas.getContext("2d");
      if (!uprightContext) return;

      uprightContext.translate(uprightCanvas.width / 2, uprightCanvas.height / 2);
      uprightContext.rotate((rotationDegrees * Math.PI) / 180);
      uprightContext.drawImage(video, -sourceWidth / 2, -sourceHeight / 2);
      source = uprightCanvas;
      sourceWidth = uprightCanvas.width;
      sourceHeight = uprightCanvas.height;
    }

    const canvas = document.createElement("canvas");
    const targetWidth = 360;
    const targetHeight = 480;
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const targetAspect = targetWidth / targetHeight;
    let cropWidth = sourceWidth;
    let cropHeight = sourceHeight;
    if (sourceWidth / sourceHeight > targetAspect) {
      cropWidth = sourceHeight * targetAspect;
    } else {
      cropHeight = sourceWidth / targetAspect;
    }
    const startX = (sourceWidth - cropWidth) / 2;
    const startY = (sourceHeight - cropHeight) / 2;

    // Flip horizontally to match live mirror perspective
    ctx.translate(targetWidth, 0);
    ctx.scale(-1, 1);

    ctx.drawImage(
      source,
      startX,
      startY,
      cropWidth,
      cropHeight,
      0,
      0,
      targetWidth,
      targetHeight
    );

    // Compress to JPEG with 0.7 quality factor
    const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
    const sizeBytes = Math.round((dataUrl.length * 3) / 4);
    const sizeKb = Math.round(sizeBytes / 1024);

    setCapturedSizeKb(sizeKb);
    setCapturedImage(dataUrl);

    // Stop camera feed while reviewing captured photo
    stopCamera();
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setCapturedSizeKb(null);
    startCamera();
  };

  const handleConfirm = () => {
    if (!capturedImage) return;
    onCapture(capturedImage);
  };

  if (!isOpen) return null;

  return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4">
        {/* Dim backdrop */}
        <div
          className="fixed inset-0 bg-neutral-900/60 backdrop-blur-xs transition-opacity"
          onClick={isSubmitting ? undefined : onClose}
        />

        {/* Terminal Modal Dialog */}
        <div
          className="relative w-full max-w-md bg-white border border-neutral-200 rounded-lg shadow-2xl overflow-hidden z-10 flex flex-col max-h-[92dvh] font-sans animate-in fade-in zoom-in-95 duration-150"
          role="dialog"
          aria-modal="true"
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-[#004D29] bg-[#004D29] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FFD200]" />
              <h3 className="text-xs font-mono font-bold tracking-tight uppercase">
                {actionType === "PUNCH_IN" ? "Check In Verification" : "Check Out Verification"}
              </h3>
            </div>
            {!isSubmitting && (
              <button
                type="button"
                onClick={onClose}
                className="text-white/70 hover:text-white p-1 rounded-md hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Modal Body */}
          <div className="p-5 space-y-4">
            <div className="text-center">
              <p className="text-xs font-semibold text-[#111827]">
                Identity Verification
              </p>
              <p className="text-[11px] font-mono text-[#6B7280] mt-0.5">
                Please align your face within the frame
              </p>
            </div>

            {/* Camera Viewfinder / Preview Frame */}
              <div className="relative mx-auto w-56 h-56 sm:w-64 sm:h-64 rounded-xl border-2 border-[#E5E7EB] bg-neutral-950 overflow-hidden shadow-inner flex items-center justify-center">
                {/* Corner guide brackets */}
                <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-[#1E9A5A] z-20 pointer-events-none" />
                <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-[#1E9A5A] z-20 pointer-events-none" />
                <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-[#1E9A5A] z-20 pointer-events-none" />
                <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-[#1E9A5A] z-20 pointer-events-none" />

                {/* Error State */}
                {cameraError && (
                  <div className="p-4 text-center z-10 space-y-2">
                    <AlertCircle className="w-8 h-8 text-[#DC2626] mx-auto" />
                    <p className="text-xs font-medium text-rose-300 leading-snug">
                      {cameraError}
                    </p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-mono text-neutral-200 border border-neutral-700 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Retry Access
                    </button>
                  </div>
                )}

                {/* Initializing State */}
                {isInitializing && !cameraError && (
                  <div className="flex flex-col items-center gap-2 text-neutral-400 z-10">
                    <Loader2 className="w-7 h-7 animate-spin text-[#1E9A5A]" />
                    <span className="text-[11px] font-mono tracking-wider">
                      OPENING CAMERA...
                    </span>
                  </div>
                )}

                {/* Live Video Feed with Mirror Effect */}
                <video
                  ref={videoRef}
                  playsInline
                  autoPlay
                  muted
                  className={`w-full h-full object-cover transform scale-x-[-1] ${capturedImage || cameraError || isInitializing ? "hidden" : "block"
                    }`}
                />

                {/* Captured Still Preview */}
                {capturedImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={capturedImage}
                    alt="Captured Identity"
                    className="w-full h-full object-contain"
                  />
                )}

                {/* Live Badge overlay */}
                {!capturedImage && !cameraError && !isInitializing && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded bg-black/60 backdrop-blur-xs border border-white/20 text-[#1E9A5A] font-mono text-[9px] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1E9A5A] animate-pulse" />
                    LIVE CAMERA
                  </div>
                )}

                {/* Captured Badge */}
                {capturedImage && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded bg-black/70 backdrop-blur-xs border border-[#1E9A5A]/40 text-[#A9D8BC] font-mono text-[9px] flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#1E9A5A]" />
                    PHOTO CAPTURED
                  </div>
                )}
              </div>

              {/* Action Control Strip */}
              <div className="pt-2">
                {!capturedImage ? (
                  <button
                    type="button"
                    onClick={handleCapture}
                    disabled={isInitializing || !!cameraError}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
                  >
                    <Camera className="w-4 h-4 text-[#FFD200]" />
                    Take Photo
                  </button>
                ) : (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRetake}
                        disabled={isSubmitting}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F1F3F5] text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Retake Photo
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={isSubmitting}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Verifying location...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#FFD200]" />
                            Confirm & Submit
                          </>
                        )}
                      </button>
                    </div>
            )}
                  </div>
        </div>

              {/* Footer */}
                <div className="px-4 sm:px-5 py-2 border-t border-neutral-200 bg-neutral-50 text-[10px] font-mono text-neutral-500 flex flex-wrap items-center justify-between gap-2">
                  <span>Live photo required</span>
                  <span>Uploads not permitted</span>
                </div>
              </div>
            </div>
            );
}
