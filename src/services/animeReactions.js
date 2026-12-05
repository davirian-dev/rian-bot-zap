import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { TEMP_DIR } from "../config.js";
import { getRandomNumber, removeFileIfExists } from "../utils/index.js";

const REQUEST_TIMEOUT_MS = 15_000;
const USER_AGENT = "ClubCasalzaumBot/1.0";

const PROVIDER_MAP = {
  bite: { otaku: "bite", nekos: "bite" },
  blush: { otaku: "blush", nekos: "blush" },
  bonk: { otaku: "smack", nekos: "slap" },
  bully: { otaku: "pinch", nekos: "poke" },
  cringe: { otaku: "facepalm", nekos: "facepalm" },
  cry: { otaku: "cry", nekos: "cry" },
  cuddle: { otaku: "cuddle", nekos: "cuddle" },
  dance: { otaku: "dance", nekos: "dance" },
  glomp: { otaku: "hug", nekos: "hug" },
  handhold: { otaku: "handhold", nekos: "handhold" },
  happy: { otaku: "happy", nekos: "happy" },
  highfive: { otaku: "brofist", nekos: "highfive" },
  hug: { otaku: "hug", nekos: "hug" },
  kick: { nekos: "kick", otaku: "punch" },
  kill: { otaku: "punch", nekos: "shoot" },
  kiss: { otaku: "kiss", nekos: "kiss" },
  lick: { otaku: "lick", nekos: "bite" },
  nom: { otaku: "nom", nekos: "feed" },
  pat: { otaku: "pat", nekos: "pat" },
  poke: { otaku: "poke", nekos: "poke" },
  slap: { otaku: "slap", nekos: "slap" },
  smile: { otaku: "smile", nekos: "smile" },
  smug: { otaku: "smug", nekos: "smug" },
  wave: { otaku: "wave", nekos: "wave" },
  wink: { otaku: "wink", nekos: "wink" },
  yeet: { nekos: "yeet", otaku: "celebrate" },
};

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile("ffmpeg", args, { timeout: 25_000 }, (error, _stdout, stderr) => {
      if (error) {
        return reject(new Error(stderr || error.message));
      }
      resolve();
    });
  });
}

async function resolveGifUrl(category, signal) {
  const mapping = PROVIDER_MAP[category] || { otaku: category, nekos: category };
  const attempts = [];

  for (const [provider, endpoint] of Object.entries(mapping)) {
    if (provider === "otaku") {
      attempts.push(async () => {
        const res = await fetch(
          `https://api.otakugifs.xyz/gif?reaction=${encodeURIComponent(endpoint)}`,
          { signal, headers: { "User-Agent": USER_AGENT } },
        );
        if (!res.ok) throw new Error(`otakugifs HTTP ${res.status}`);
        const data = await res.json();
        if (!data?.url) throw new Error("otakugifs sem URL");
        return data.url;
      });
    } else if (provider === "nekos") {
      attempts.push(async () => {
        const res = await fetch(
          `https://nekos.best/api/v2/${encodeURIComponent(endpoint)}`,
          { signal, headers: { "User-Agent": USER_AGENT } },
        );
        if (!res.ok) throw new Error(`nekos.best HTTP ${res.status}`);
        const data = await res.json();
        const url = data?.results?.[0]?.url;
        if (!url) throw new Error("nekos.best sem URL");
        return url;
      });
    }
  }

  let lastError = null;
  for (const tryFetch of attempts) {
    try {
      return await tryFetch();
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error("Nenhum provedor de GIF respondeu.");
}

export async function fetchAnimeReactionMp4(category) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let gifPath = null;
  let mp4Path = null;

  try {
    const mediaUrl = await resolveGifUrl(category, controller.signal);

    const mediaRes = await fetch(mediaUrl, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (!mediaRes.ok) {
      throw new Error(`Falha ao baixar GIF (${mediaRes.status})`);
    }
    const arrayBuffer = await mediaRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!fs.existsSync(TEMP_DIR)) {
      fs.mkdirSync(TEMP_DIR, { recursive: true });
    }

    const stamp = `${Date.now()}_${getRandomNumber(10_000, 99_999)}`;
    gifPath = path.join(TEMP_DIR, `react_${stamp}.gif`);
    mp4Path = path.join(TEMP_DIR, `react_${stamp}.mp4`);

    fs.writeFileSync(gifPath, buffer);

    await runFfmpeg([
      "-y",
      "-i",
      gifPath,
      "-movflags",
      "faststart",
      "-pix_fmt",
      "yuv420p",
      "-vf",
      "scale=trunc(iw/2)*2:trunc(ih/2)*2",
      "-an",
      mp4Path,
    ]);

    removeFileIfExists(gifPath);
    gifPath = null;

    return mp4Path;
  } catch (err) {
    if (gifPath) removeFileIfExists(gifPath);
    if (mp4Path) removeFileIfExists(mp4Path);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
