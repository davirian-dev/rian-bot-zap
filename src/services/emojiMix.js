import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { TEMP_DIR } from "../config.js";
import { getRandomNumber, removeFileIfExists } from "../utils/index.js";

const REQUEST_TIMEOUT_MS = 15_000;

function emojiToCodepoint(emoji) {
  return [...String(emoji || "").trim()]
    .map((ch) => ch.codePointAt(0).toString(16))
    .filter((hex) => hex !== "fe0f")
    .join("-");
}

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

export async function fetchEmojiMixSticker(emoji1, emoji2) {
  const cp1 = emojiToCodepoint(emoji1);
  const cp2 = emojiToCodepoint(emoji2);

  if (!cp1 || !cp2) {
    throw new Error("Emojis inválidos.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let pngPath = null;
  let webpPath = null;

  try {
    const urls = [
      `https://emojik.vercel.app/s/${encodeURIComponent(cp1)}_${encodeURIComponent(cp2)}?size=512`,
      `https://emojik.vercel.app/s/${encodeURIComponent(cp2)}_${encodeURIComponent(cp1)}?size=512`,
    ];

    let pngBuffer = null;
    for (const url of urls) {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "ClubCasalzaumBot/1.0" },
      });
      if (res.ok && (res.headers.get("content-type") || "").includes("image")) {
        pngBuffer = Buffer.from(await res.arrayBuffer());
        break;
      }
    }

    if (!pngBuffer || pngBuffer.length < 100) {
      throw new Error(
        "Essa combinação de emojis não existe no Google Emoji Kitchen. Tente outros 2 emojis!",
      );
    }

    if (!fs.existsSync(TEMP_DIR)) {
      fs.mkdirSync(TEMP_DIR, { recursive: true });
    }

    const stamp = `${Date.now()}_${getRandomNumber(10_000, 99_999)}`;
    pngPath = path.join(TEMP_DIR, `emix_${stamp}.png`);
    webpPath = path.join(TEMP_DIR, `emix_${stamp}.webp`);

    fs.writeFileSync(pngPath, pngBuffer);

    await runFfmpeg([
      "-y",
      "-i",
      pngPath,
      "-vf",
      "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000",
      "-vcodec",
      "libwebp",
      "-lossless",
      "1",
      "-q:v",
      "80",
      "-an",
      webpPath,
    ]);

    removeFileIfExists(pngPath);
    pngPath = null;

    return webpPath;
  } catch (err) {
    if (pngPath) removeFileIfExists(pngPath);
    if (webpPath) removeFileIfExists(webpPath);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
