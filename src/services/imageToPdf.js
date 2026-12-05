import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { TEMP_DIR } from "../config.js";
import { getRandomNumber, removeFileIfExists } from "../utils/index.js";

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

function getJpegDimensions(buf) {
  let i = 2; // pula SOI (FFD8)
  while (i < buf.length) {
    if (buf[i] !== 0xff) break;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    // SOF0..SOF3
    if (marker >= 0xc0 && marker <= 0xc3) {
      const height = buf.readUInt16BE(i + 5);
      const width = buf.readUInt16BE(i + 7);
      return { width, height };
    }
    i += 2 + len;
  }
  return { width: 595, height: 842 };
}

function buildSingleImagePdf(jpegBuf, width, height) {
  // Ajusta para caber em uma página mantendo proporção (máx 595pt largura)
  const maxWidth = 595;
  const scale = width > maxWidth ? maxWidth / width : 1;
  const pageW = Math.max(1, Math.round(width * scale));
  const pageH = Math.max(1, Math.round(height * scale));

  const chunks = [];
  const offsets = [0];
  let byteLen = 0;

  const push = (part) => {
    const b = Buffer.isBuffer(part) ? part : Buffer.from(part, "latin1");
    chunks.push(b);
    byteLen += b.length;
  };

  push("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  const addObj = (id, body) => {
    offsets[id] = byteLen;
    push(`${id} 0 obj\n`);
    push(body);
    push("\nendobj\n");
  };

  addObj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  addObj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  addObj(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );

  offsets[4] = byteLen;
  push(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBuf.length} >>\nstream\n`,
  );
  push(jpegBuf);
  push("\nendstream\nendobj\n");

  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  addObj(
    5,
    `<< /Length ${Buffer.byteLength(contentStream, "latin1")} >>\nstream\n${contentStream}endstream`,
  );

  const xrefOffset = byteLen;
  push("xref\n0 6\n0000000000 65535 f \n");
  for (let id = 1; id <= 5; id++) {
    push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return Buffer.concat(chunks);
}

export async function convertImageToPdf(imagePath) {
  if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
  }

  const stamp = `${Date.now()}_${getRandomNumber(10_000, 99_999)}`;
  const jpegPath = path.join(TEMP_DIR, `pdfsrc_${stamp}.jpg`);
  const pdfPath = path.join(TEMP_DIR, `doc_${stamp}.pdf`);

  try {
    await runFfmpeg([
      "-y",
      "-i",
      imagePath,
      "-pix_fmt",
      "yuvj420p",
      "-q:v",
      "3",
      jpegPath,
    ]);

    const jpegBuf = fs.readFileSync(jpegPath);
    const { width, height } = getJpegDimensions(jpegBuf);
    const pdfBuf = buildSingleImagePdf(jpegBuf, width, height);
    fs.writeFileSync(pdfPath, pdfBuf);

    removeFileIfExists(jpegPath);
    return pdfPath;
  } catch (err) {
    removeFileIfExists(jpegPath);
    removeFileIfExists(pdfPath);
    throw err;
  }
}
