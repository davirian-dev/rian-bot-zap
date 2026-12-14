import { isAdmin, isBotOwner } from "../middlewares/index.js";

// Dono do bot ou admin do grupo (mesmo padrão do bolao/torneio).
// No PV só o dono (ou a própria conta do bot) conta como interno.
export async function ehDonoOuAdmin({ remoteJid, userLid, socket, webMessage }) {
  if (webMessage?.key?.fromMe || isBotOwner({ userLid })) return true;
  if (!remoteJid?.endsWith("@g.us") || !socket) return false;
  try {
    return await isAdmin({ remoteJid, userLid, socket });
  } catch {
    return false;
  }
}
