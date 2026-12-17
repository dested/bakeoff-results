// Web stand-in for the camera: getUserMedia in a modal. Returns a data URL.
// On native the real camera is used via expo-image-picker instead.
export function webCameraSupported(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

// Stand-in file picker for web (used when the camera is unavailable too).
export function pickImageFileWeb(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") return resolve(null);
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.style.display = "none";
    document.body.appendChild(input);
    let done = false;
    const finish = (v: string | null) => {
      if (done) return;
      done = true;
      resolve(v);
    };
    input.addEventListener("change", () => {
      const f = input.files?.[0];
      if (!f) return finish(null);
      const reader = new FileReader();
      reader.onload = () => {
        finish(typeof reader.result === "string" ? reader.result : null);
        input.remove();
      };
      reader.onerror = () => finish(null);
      reader.readAsDataURL(f);
    });
    input.addEventListener("cancel", () => finish(null));
    input.click();
    setTimeout(() => {
      if (!done) {
        finish(null);
        input.remove();
      }
    }, 120000);
  });
}

export function captureWebPhoto(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      resolve(null);
      return;
    }
    const video = document.createElement("video");
    video.autoplay = true;
    video.playsInline = true;
    (video as any).muted = true;
    let stream: MediaStream | null = null;
    let done = false;
    const cleanup = () => {
      done = true;
      stream?.getTracks().forEach((t) => t.stop());
      modal.remove();
      document.removeEventListener("keydown", onKey);
    };
    const finish = (dataUrl: string | null) => {
      if (done) return;
      cleanup();
      resolve(dataUrl);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(null);
    };
    document.addEventListener("keydown", onKey);

    const modal = document.createElement("div");
    modal.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:rgba(10,6,16,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-family:system-ui";
    video.style.cssText = "width:min(86vw,420px);border-radius:24px;background:#000;transform:scaleX(-1)";
    const btnRow = document.createElement("div");
    btnRow.style.cssText = "display:flex;gap:12px";
    const snap = document.createElement("button");
    snap.textContent = "📸 Snap it";
    snap.style.cssText =
      "background:#FFC53D;color:#241B2E;border:0;border-radius:999px;padding:14px 26px;font-size:18px;font-weight:700;cursor:pointer";
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.style.cssText =
      "background:#FFF6E9;color:#241B2E;border:0;border-radius:999px;padding:14px 22px;font-size:16px;cursor:pointer";
    snap.onclick = () => {
      try {
        const c = document.createElement("canvas");
        c.width = video.videoWidth || 640;
        c.height = video.videoHeight || 480;
        const cx = c.getContext("2d")!;
        cx.translate(c.width, 0);
        cx.scale(-1, 1);
        cx.drawImage(video, 0, 0);
        finish(c.toDataURL("image/jpeg", 0.85));
      } catch {
        finish(null);
      }
    };
    cancel.onclick = () => finish(null);
    btnRow.append(snap, cancel);
    modal.append(video, btnRow);
    document.body.appendChild(modal);

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((s) => {
        stream = s;
        video.srcObject = s;
        return video.play().catch(() => {});
      })
      .catch(() => finish(null));
    // safety timeout
    setTimeout(() => finish(null), 25000);
  });
}
