export interface GpsFixResult {
  lat: number;
  lng: number;
  accuracy: number;
  isLowAccuracy: boolean;
}

export interface AcquireGpsOptions {
  targetAccuracyMeters?: number;
  maxWaitMs?: number;
}

/**
 * Acquire the highest-accuracy GPS coordinates available within a bounded sampling window.
 * Unlike a single-shot getCurrentPosition (which often returns coarse cached/IP coordinates),
 * watchPosition lets hardware/network positioning refine until <= targetAccuracyMeters or maxWaitMs.
 */
export function acquireAccuratePosition(options: AcquireGpsOptions = {}): Promise<GpsFixResult> {
  const targetAccuracy = options.targetAccuracyMeters ?? 35;
  const maxWaitMs = options.maxWaitMs ?? 5500;

  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Browser atau perangkat tidak mendukung fitur GPS / Geolocation.'));
      return;
    }

    let bestPos: GeolocationPosition | null = null;
    let settled = false;
    let watchId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    const finishWithBest = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (!bestPos) {
        reject(new Error('Sinyal GPS tidak merespons tepat waktu. Silakan geser pin peta secara manual.'));
        return;
      }
      const accuracy = Math.round(bestPos.coords.accuracy || 0);
      resolve({
        lat: Number(bestPos.coords.latitude.toFixed(6)),
        lng: Number(bestPos.coords.longitude.toFixed(6)),
        accuracy,
        isLowAccuracy: accuracy > 500,
      });
    };

    timerId = setTimeout(finishWithBest, maxWaitMs);

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!bestPos || (pos.coords.accuracy || Infinity) < (bestPos.coords.accuracy || Infinity)) {
          bestPos = pos;
        }
        if ((pos.coords.accuracy || Infinity) <= targetAccuracy) {
          finishWithBest();
        }
      },
      (err) => {
        if (settled) return;
        if (bestPos) {
          finishWithBest();
          return;
        }
        settled = true;
        cleanup();
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Izin akses lokasi ditolak oleh browser. Aktifkan izin lokasi atau geser pin di peta.'));
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          reject(new Error('Lokasi GPS tidak tersedia (kemungkinan perangkat desktop tanpa GPS). Pilih titik di peta.'));
        } else {
          reject(new Error('Waktu pencarian GPS habis. Coba lagi atau klik titik langsung pada peta.'));
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: Math.max(8000, maxWaitMs + 3000),
      }
    );
  });
}
