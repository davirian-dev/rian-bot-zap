import fs from "node:fs"; import { execFile } from "node:child_process"; import { promisify } from "node:util";
import { PREFIX } from "../../config.js"; import { getRandomName } from "../../utils/index.js";
const exec=promisify(execFile);
export default {name:"ocr",description:"Lê texto de imagem",commands:["ocr","lerimagem","lertexto"],usage:`${PREFIX}ocr (respondendo imagem)`,
handle:async({isImage,webMessage,downloadImage,sendReply,sendErrorReply})=>{
if(!isImage)return sendErrorReply(`Responde uma imagem com ${PREFIX}ocr`);
const input=await downloadImage(webMessage,getRandomName());if(!input)return sendErrorReply("Não consegui baixar a imagem.");
try{const {stdout}=await exec("tesseract",[input,"stdout","-l","por"],{timeout:60000});
await sendReply("🔤 *TEXTO DA IMAGEM*\n\n"+(stdout.trim()||"Nenhum texto encontrado."));}
catch{await sendErrorReply("Não consegui ler essa imagem.");}
try{fs.unlinkSync(input);}catch{}}};
