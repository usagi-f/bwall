import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Gravity direction in 2D (normalized vector)
 */
export interface GravityDirection {
  x: number; // -1 (left) to 1 (right)
  y: number; // -1 (down) to 1 (up)
}

/**
 * Device motion permission state
 */
export type PermissionState = "unknown" | "prompt" | "granted" | "denied" | "unsupported";

/**
 * Device motion hook return type
 */
export interface UseDeviceMotionReturn {
  /** Current gravity direction (normalized) */
  gravity: GravityDirection;
  /** Permission state */
  permissionState: PermissionState;
  /** Whether device motion is supported */
  isSupported: boolean;
  /** Request permission (needed for iOS 13+) */
  requestPermission: () => Promise<boolean>;
  /** Whether permission request is needed */
  needsPermissionRequest: boolean;
}

// Smoothing factor for gravity values (0-1, lower = smoother)
const SMOOTHING_FACTOR = 0.15;

/**
 * Check if DeviceMotionEvent permission API is available (iOS 13+)
 */
function hasPermissionAPI(): boolean {
  return (
    typeof DeviceMotionEvent !== "undefined" &&
    typeof (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission === "function"
  );
}

/**
 * Check if device motion is supported
 */
function isDeviceMotionSupported(): boolean {
  return typeof window !== "undefined" && "DeviceMotionEvent" in window;
}

/**
 * Hook for accessing device motion sensors with iOS permission handling
 */
export function useDeviceMotion(): UseDeviceMotionReturn {
  const [gravity, setGravity] = useState<GravityDirection>({ x: 0, y: -1 });
  const [permissionState, setPermissionState] = useState<PermissionState>("unknown");
  const smoothedGravityRef = useRef<GravityDirection>({ x: 0, y: -1 });
  const isListeningRef = useRef(false);

  const isSupported = isDeviceMotionSupported();
  const needsPermissionRequest = hasPermissionAPI() && permissionState !== "granted";

  // Handle device motion event
  const handleDeviceMotion = useCallback((event: DeviceMotionEvent) => {
    const acc = event.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.y === null) return;

    // Normalize gravity vector
    // acc.x: positive = right, negative = left
    // acc.y: positive = up, negative = down (in portrait mode)
    const magnitude = Math.sqrt(acc.x * acc.x + acc.y * acc.y);
    if (magnitude < 0.1) return; // Ignore very small values

    // Normalize to unit vector
    // We want: x positive = fall right, y negative = fall down
    const rawX = -acc.x / magnitude; // Invert: gravity pulls opposite to acceleration
    const rawY = -acc.y / magnitude;

    // Apply smoothing
    const smoothed = smoothedGravityRef.current;
    smoothed.x = smoothed.x + (rawX - smoothed.x) * SMOOTHING_FACTOR;
    smoothed.y = smoothed.y + (rawY - smoothed.y) * SMOOTHING_FACTOR;

    // Re-normalize after smoothing
    const smoothedMag = Math.sqrt(smoothed.x * smoothed.x + smoothed.y * smoothed.y);
    if (smoothedMag > 0.01) {
      setGravity({
        x: smoothed.x / smoothedMag,
        y: smoothed.y / smoothedMag,
      });
    }
  }, []);

  // Start listening to device motion
  const startListening = useCallback(() => {
    if (isListeningRef.current) return;
    isListeningRef.current = true;
    window.addEventListener("devicemotion", handleDeviceMotion);
  }, [handleDeviceMotion]);

  // Stop listening
  const stopListening = useCallback(() => {
    if (!isListeningRef.current) return;
    isListeningRef.current = false;
    window.removeEventListener("devicemotion", handleDeviceMotion);
  }, [handleDeviceMotion]);

  // Request permission (for iOS 13+)
  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      setPermissionState("unsupported");
      return false;
    }

    if (hasPermissionAPI()) {
      try {
        const DeviceMotionEventWithPermission = DeviceMotionEvent as unknown as {
          requestPermission: () => Promise<"granted" | "denied">;
        };
        const result = await DeviceMotionEventWithPermission.requestPermission();
        if (result === "granted") {
          setPermissionState("granted");
          startListening();
          return true;
        } else {
          setPermissionState("denied");
          return false;
        }
      } catch (error) {
        console.error("Failed to request device motion permission:", error);
        setPermissionState("denied");
        return false;
      }
    } else {
      // No permission API (Android, older iOS, desktop)
      // Just start listening
      setPermissionState("granted");
      startListening();
      return true;
    }
  }, [isSupported, startListening]);

  // Initial setup
  useEffect(() => {
    if (!isSupported) {
      setPermissionState("unsupported");
      return;
    }

    if (hasPermissionAPI()) {
      // iOS 13+ - need explicit permission
      setPermissionState("prompt");
    } else {
      // Android/Desktop - try to start listening directly
      setPermissionState("granted");
      startListening();
    }

    return () => {
      stopListening();
    };
  }, [isSupported, startListening, stopListening]);

  return {
    gravity,
    permissionState,
    isSupported,
    requestPermission,
    needsPermissionRequest,
  };
}
