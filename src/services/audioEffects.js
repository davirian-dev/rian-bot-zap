import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { TEMP_DIR } from "../config.js";
import { getRandomNumber, removeFileIfExists } from "../utils/index.js";

export const AUDIO_EFFECTS = {
  grave: {
    label: "Grave / Bass",
    aliases: ["grave", "bass"],
    filter: "equalizer=f=94:width_type=o:width=2:g=14,asetrate=44100*0.82,aresample=44100,atempo=1.12",
  },
  esquilo: {
    label: "Voz de Esquilo (Agudo)",
    aliases: ["esquilo", "agudo", "chipmunk"],
    filter: "asetrate=44100*1.45,aresample=44100,atempo=0.85",
  },
  lento: {
    label: "Lento / Slowed",
    aliases: ["lento", "slowed", "devagar"],
    filter: "asetrate=44100*0.85,aresample=44100,atempo=0.9",
  },
  rapido: {
    label: "Rápido / Acelerado",
    aliases: ["rapido", "acelerado"],
    filter: "atempo=1.5",
  },
  eco: {
    label: "Eco / Caverna",
    aliases: ["eco", "echo"],
    filter: "aecho=0.8:0.88:60:0.4",
  },
  robo: {
    label: "Voz de Robô",
    aliases: ["robo", "robot"],
    filter: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75",
  },
  estourado: {
    label: "Áudio Estourado",
    aliases: ["estourado", "earrape"],
    filter: "acrusher=.1:1:64:0:log,volume=6dB",
  },
  reverso: {
    label: "Áudio ao Contrário",
    aliases: ["reverso", "reverse", "contrario"],
    filter: "areverse",
  },
};

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile("ffmpeg", args, { timeout: 30_000 }, (error, _stdout, stderr) => {
      if (error) {
        return reject(new Error(stderr || error.message));
      }
      resolve();
    });
  });
}

export async function applyAudioEffect(inputPath, effectKey) {
  const effect = AUDIO_EFFECTS[effectKey];
  if (!effect) {
    throw new Error(`Efeito de áudio desconhecido: ${effectKey}`);
  }

  if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
  }

  const outputPath = path.join(
    TEMP_DIR,
    `fx_${effectKey}_${Date.now()}_${getRandomNumber(10_000, 99_999)}.mp3`,
  );

  try {
    await runFfmpeg([
      "-y",
      "-i",
      inputPath,
      "-af",
      effect.filter,
      "-c:a",
      "libmp3lame",
      "-b:a",
      "128k",
      outputPath,
    ]);
    return outputPath;
  } catch (err) {
    removeFileIfExists(outputPath);
    throw err;
  }
}
