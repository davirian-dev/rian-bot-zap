import fs from "node:fs"; import path from "node:path"; import { execFile } from "node:child_process"; import { promisify } from "node:util";
import { PREFIX, TEMP_DIR } from "../../config.js"; import { getRandomName } from "../../utils/index.js";
const exec = promisify(execFile);
export default { name:"sfundo", description:"Remove o fundo da foto", commands:["sfundo","removerfundo","semfundo"], usage:`${PREFIX}sfundo (respondendo uma foto)`,
 handle: async ({isImage,webMessage,downloadImage,sendImageFromFile,sendErrorReply,sendWaitReact})=>{
  if(!isImage) return sendErrorReply(`Responde uma foto com ${PREFIX}sfundo`);
  await sendWaitReact?.();
  const input = await downloadImage(webMessage, getRandomName());
  if(!input) return sendErrorReply("Não consegui baixar a foto.");
  const output = path.resolve(TEMP_DIR, `${getRandomName()}.png`);
  try{ await exec("/root/rembg-env/bin/rembg",["i","-m","u2net",input,output],{timeout:120000});
   await sendImageFromFile(output,"✂️ Fundo removido! Pronta pra figurinha.");
  }catch(e){ await sendErrorReply("Não consegui remover o fundo dessa foto."); }
  try{fs.unlinkSync(input);fs.unlinkSync(output);}catch{}
 }};
