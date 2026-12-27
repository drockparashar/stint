let audio: AudioContext | undefined;

// Browsers block sound until the user interacts with the page
for (const type of ["pointerdown", "keydown"]) {
  addEventListener(type, () => {
    audio ??= new AudioContext();
    void audio.resume();
  });
}

function chime() {
  if (audio?.state !== "running") return;
  [523, 659, 784].forEach((frequency, i) => {
    const at = audio!.currentTime + i * 0.28;
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.25, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 1.4);
    tone.connect(volume).connect(audio!.destination);
    tone.start(at);
    tone.stop(at + 1.5);
  });
}

export function askToNotify() {
  if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
}

export function announceEnd(title: string) {
  chime();
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification("Time is up", { body: title });
    } catch {
      // Chrome on Android only allows notifications from a service worker
    }
  }
}
