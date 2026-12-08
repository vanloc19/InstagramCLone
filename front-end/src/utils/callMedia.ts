// Call this only after the user starts or accepts a call; browser permissions remain authoritative.
export async function startCallMedia(
  target: MediaStream,
  type: "audio" | "video",
  isClosed: () => boolean,
  onTrack?: (track: MediaStreamTrack) => void,
): Promise<string> {
  const kinds = type === "video" ? ["audio", "video"] as const : ["audio"] as const;
  const errors = await Promise.all(kinds.map(async kind => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(kind === "audio"
        ? { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }
        : { video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (isClosed()) { stream.getTracks().forEach(track => track.stop()); return ""; }
      stream.getTracks().forEach(track => {
        track.enabled = true;
        target.addTrack(track);
        onTrack?.(track);
      });
      try {
        // Remember auto-start preference, never permission or device identifiers.
        document.cookie = `ig_call_auto_media=1; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
      } catch { /* Storage may be blocked; native media permission still works. */ }
      return "";
    } catch {
      return kind === "audio"
        ? "Không thể bật micro. Hãy cho phép micro trong cài đặt trình duyệt và kiểm tra thiết bị."
        : "Không thể bật camera. Hãy cho phép camera trong cài đặt trình duyệt và kiểm tra thiết bị.";
    }
  }));
  return errors.filter(Boolean).join(" ");
}
