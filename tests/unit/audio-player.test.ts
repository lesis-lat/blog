import { beforeEach, expect, test, vi } from "vitest";
import { formatTime, initAudioPlayer } from "../../src/scripts/modules/audio-player.ts";
import { find } from "./helpers.ts";

let audio: HTMLAudioElement;
let paused: boolean;

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = "en";
  document.body.innerHTML = `
    <div id="root" data-title="Title" data-artist="Author" data-artwork="/cover.png">
      <audio></audio>
      <button data-post-audio-toggle data-label-play="Play" data-label-pause="Pause"></button>
      <input data-post-audio-seek type="range" min="0" max="125">
      <span data-post-audio-current></span>
      <button data-post-audio-speed data-label="Speed"></button>
      <p data-post-audio-error hidden></p>
    </div>`;
  audio = find<HTMLAudioElement>("audio");
  paused = true;
  Object.defineProperty(audio, "paused", { get: () => paused });
  audio.play = vi.fn(async () => {
    paused = false;
    audio.dispatchEvent(new Event("play"));
  });
  audio.pause = vi.fn(() => {
    paused = true;
    audio.dispatchEvent(new Event("pause"));
  });
});

const root = () => find("#root");
const toggle = () => find("[data-post-audio-toggle]");
const seek = () => find<HTMLInputElement>("[data-post-audio-seek]");
const speed = () => find("[data-post-audio-speed]");

test.each([[0, "0:00"], [9.9, "0:09"], [75, "1:15"], [-3, "0:00"], [Number.NaN, "0:00"]])("%d seconds reads %s", (value, text) => {
  expect(formatTime(value)).toBe(text);
});

test("plays, pauses and says which one the button does", () => {
  initAudioPlayer(root());
  toggle().click();
  expect(root().classList.contains("is-playing")).toBe(true);
  expect(toggle().getAttribute("aria-label")).toBe("Pause");
  toggle().click();
  expect(audio.pause).toHaveBeenCalledOnce();
  expect(root().classList.contains("is-playing")).toBe(false);
  expect(toggle().getAttribute("aria-label")).toBe("Play");
});

test("shows the button as stopped when the audio ends", () => {
  initAudioPlayer(root());
  toggle().click();
  Object.defineProperty(audio, "ended", { value: true });
  audio.dispatchEvent(new Event("ended"));
  expect(root().classList.contains("is-playing")).toBe(false);
});

test("recovers when the browser refuses to play", async () => {
  audio.play = vi.fn(() => Promise.reject(new Error("blocked")));
  initAudioPlayer(root());
  toggle().click();
  await vi.waitFor(() => expect(toggle().getAttribute("aria-label")).toBe("Play"));
});

test("follows the playback, except while the reader drags", () => {
  initAudioPlayer(root());
  audio.currentTime = 61;
  audio.dispatchEvent(new Event("timeupdate"));
  expect(seek().value).toBe("61");
  expect(find("[data-post-audio-current]").textContent).toBe("1:01");
  expect(seek().getAttribute("aria-valuetext")).toBe("1:01 / 2:05");

  seek().value = "90";
  seek().dispatchEvent(new Event("input"));
  expect(find("[data-post-audio-current]").textContent).toBe("1:30");
  audio.dispatchEvent(new Event("timeupdate"));
  expect(seek().value).toBe("90");

  seek().dispatchEvent(new Event("change"));
  expect(audio.currentTime).toBe(90);
  audio.currentTime = 10;
  audio.dispatchEvent(new Event("timeupdate"));
  expect(seek().value).toBe("10");
});

test("uses the real duration only when it is known", () => {
  initAudioPlayer(root());
  audio.dispatchEvent(new Event("loadedmetadata"));
  expect(seek().max).toBe("125");
  Object.defineProperty(audio, "duration", { value: 200 });
  audio.dispatchEvent(new Event("loadedmetadata"));
  expect(seek().max).toBe("200");
});

test("cycles through the speeds and remembers the choice", () => {
  initAudioPlayer(root());
  expect(speed().textContent).toBe("1×");
  const seen = Array.from({ length: 5 }, () => {
    speed().click();
    return [audio.playbackRate, localStorage.getItem("post-audio-speed")];
  });
  expect(seen).toEqual([[1.25, "1.25"], [1.5, "1.5"], [1.75, "1.75"], [2, "2"], [1, "1"]]);
  expect(speed().getAttribute("aria-label")).toBe("Speed 1×");
});

test("starts at the saved speed, ignoring invalid values", () => {
  localStorage.setItem("post-audio-speed", "1.5");
  initAudioPlayer(root());
  expect([audio.playbackRate, audio.defaultPlaybackRate]).toEqual([1.5, 1.5]);
  localStorage.setItem("post-audio-speed", "9");
  initAudioPlayer(root());
  expect(audio.playbackRate).toBe(1);
});

test("works when storage is blocked", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  });
  initAudioPlayer(root());
  speed().click();
  expect(audio.playbackRate).toBe(1.25);
});

test("describes the article to the system player", () => {
  const session: { metadata?: unknown } = {};
  vi.stubGlobal("navigator", { mediaSession: session });
  vi.stubGlobal("MediaMetadata", class {
    constructor(data: object) {
      Object.assign(this, data);
    }
  });
  initAudioPlayer(root());
  toggle().click();
  expect(session.metadata).toEqual({
    album: "LESIS Blog",
    artist: "Author",
    artwork: [{ src: "/cover.png" }],
    title: "Title",
  });
  toggle().click();
  delete root().dataset.artwork;
  toggle().click();
  expect(session.metadata).toMatchObject({ artwork: [] });
});

test("shows that the audio is loading until it plays", () => {
  const loading = () => root().classList.contains("is-loading");
  initAudioPlayer(root());
  toggle().click();
  audio.dispatchEvent(new Event("waiting"));
  expect(loading()).toBe(true);
  audio.dispatchEvent(new Event("playing"));
  expect(loading()).toBe(false);
  audio.dispatchEvent(new Event("waiting"));
  toggle().click();
  expect(loading()).toBe(false);
});

test("says when the audio cannot be loaded and lets the reader try again", () => {
  const message = () => find("[data-post-audio-error]");
  audio.load = vi.fn();
  initAudioPlayer(root());
  toggle().click();
  expect(audio.load).not.toHaveBeenCalled();
  audio.dispatchEvent(new Event("waiting"));
  audio.dispatchEvent(new Event("error"));
  expect(message().hidden).toBe(false);
  expect(root().classList.contains("is-loading")).toBe(false);
  expect(root().classList.contains("is-playing")).toBe(false);
  Object.defineProperty(audio, "error", { value: {} });
  toggle().click();
  expect(audio.load).toHaveBeenCalledOnce();
  expect(message().hidden).toBe(true);
  expect(root().classList.contains("is-playing")).toBe(true);
});

test("ignores incomplete markup", () => {
  speed().remove();
  initAudioPlayer(root());
  toggle().click();
  expect(audio.play).not.toHaveBeenCalled();
});
