const SPEEDS = [1, 1.25, 1.5, 1.75, 2];
const SPEED_KEY = "post-audio-speed";

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function formatSpeed(speed: number): string {
  return `${speed.toLocaleString(document.documentElement.lang || undefined)}×`;
}

function readSpeed(): number {
  try {
    const saved = Number(window.localStorage.getItem(SPEED_KEY));
    return SPEEDS.includes(saved) ? saved : 1;
  } catch {
    return 1;
  }
}

function saveSpeed(speed: number): void {
  try {
    window.localStorage.setItem(SPEED_KEY, String(speed));
  } catch {
    return;
  }
}

export function initAudioPlayer(root: HTMLElement): void {
  const audio = root.querySelector("audio");
  const toggle = root.querySelector<HTMLButtonElement>("[data-post-audio-toggle]");
  const seek = root.querySelector<HTMLInputElement>("[data-post-audio-seek]");
  const current = root.querySelector<HTMLElement>("[data-post-audio-current]");
  const failure = root.querySelector<HTMLElement>("[data-post-audio-error]");
  const speedButton = root.querySelector<HTMLButtonElement>("[data-post-audio-speed]");
  if (!audio || !toggle || !seek || !current || !failure || !speedButton) return;

  let dragging = false;

  const renderState = (): void => {
    const playing = !audio.paused && !audio.ended;
    root.classList.toggle("is-playing", playing);
    toggle.setAttribute("aria-label", (playing ? toggle.dataset.labelPause : toggle.dataset.labelPlay) ?? "");
  };

  const setLoading = (loading: boolean): void => {
    root.classList.toggle("is-loading", loading);
  };

  const renderTime = (seconds: number): void => {
    current.textContent = formatTime(seconds);
    seek.setAttribute("aria-valuetext", `${formatTime(seconds)} / ${formatTime(Number(seek.max))}`);
  };

  const setSpeed = (speed: number): void => {
    audio.defaultPlaybackRate = speed;
    audio.playbackRate = speed;
    speedButton.textContent = formatSpeed(speed);
    speedButton.setAttribute("aria-label", `${speedButton.dataset.label} ${formatSpeed(speed)}`);
  };

  toggle.addEventListener("click", () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    failure.hidden = true;
    if (audio.error) audio.load();
    audio.play().catch(renderState);
  });

  seek.addEventListener("input", () => {
    dragging = true;
    renderTime(Number(seek.value));
  });
  seek.addEventListener("change", () => {
    audio.currentTime = Number(seek.value);
    dragging = false;
  });

  speedButton.addEventListener("click", () => {
    const next = SPEEDS[SPEEDS.indexOf(audio.playbackRate) + 1] ?? 1;
    setSpeed(next);
    saveSpeed(next);
  });

  audio.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) seek.max = String(audio.duration);
  });
  audio.addEventListener("timeupdate", () => {
    if (dragging) return;
    seek.value = String(audio.currentTime);
    renderTime(audio.currentTime);
  });
  audio.addEventListener("play", () => {
    renderState();
    if (!("mediaSession" in navigator)) return;
    const { artist = "", artwork, title = "" } = root.dataset;
    navigator.mediaSession.metadata = new MediaMetadata({
      album: "LESIS Blog",
      artist,
      artwork: artwork ? [{ src: artwork }] : [],
      title,
    });
  });
  audio.addEventListener("waiting", () => setLoading(true));
  audio.addEventListener("playing", () => setLoading(false));
  audio.addEventListener("pause", () => {
    setLoading(false);
    renderState();
  });
  audio.addEventListener("ended", renderState);
  audio.addEventListener("error", () => {
    audio.pause();
    setLoading(false);
    failure.hidden = false;
  });

  setSpeed(readSpeed());
  renderTime(0);
}
