import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ACTIVE_PROFILE,
  BOT_PROFILE_NAME,
  isBackgroundJobEnabled,
  isModuleEnabled,
} from "./config/profile.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carrega variáveis do .env (tokens de sincronização com o site etc.)
try {
  process.loadEnvFile(path.resolve(__dirname, "../.env"));
} catch (_) {}

export {
  ACTIVE_PROFILE,
  BOT_PROFILE_NAME,
  isBackgroundJobEnabled,
  isModuleEnabled,
};

export const BOT_INSTANCE_ID = (process.env.BOT_INSTANCE_ID || "")
  .trim()
  .replace(/[^a-zA-Z0-9_-]/g, "");

// Prefixo padrão dos comandos.
export const PREFIX = ACTIVE_PROFILE.prefix;

// Emoji do bot (mude se preferir).
export const BOT_EMOJI = ACTIVE_PROFILE.botEmoji;

// Nome do bot (mude se preferir).
export const BOT_NAME = ACTIVE_PROFILE.botName;

// LID do bot (no caso, o que você rodará o bot).
// Para obter o LID do bot, use o comando <prefixo>lid respondendo em cima de uma mensagem do número do bot
// Troque o <prefixo> pelo prefixo do bot (ex: /lid).
export const BOT_LID = process.env.BOT_LID || "160602467102822@lid";

// LID do dono do bot (no caso, o seu!).
// Para obter o LID do dono do bot, use o comando <prefixo>meu-lid
// Troque o <prefixo> pelo prefixo do bot (ex: /meu-lid).
export const OWNER_LID = process.env.OWNER_LID || "160602467102822@lid";

// Diretório dos comandos
export const COMMANDS_DIR = path.join(__dirname, "commands");

// Diretório de arquivos de banco de dados (isolado quando BOT_INSTANCE_ID estiver definido).
export const DATABASE_DIR = BOT_INSTANCE_ID
  ? path.resolve(__dirname, "..", "database", "instances", BOT_INSTANCE_ID)
  : path.resolve(__dirname, "..", "database");

// Diretório de sessão Baileys (isolado quando BOT_INSTANCE_ID estiver definido).
export const AUTH_DIR = BOT_INSTANCE_ID
  ? path.resolve(__dirname, "..", "assets", "auth", BOT_INSTANCE_ID)
  : path.resolve(__dirname, "..", "assets", "auth", "baileys");

// Diretório de arquivos de mídia.
export const ASSETS_DIR = path.resolve(__dirname, "..", "assets");

// Diretório de arquivos temporários.
export const TEMP_DIR = BOT_INSTANCE_ID
  ? path.resolve(__dirname, "..", "assets", "temp", BOT_INSTANCE_ID)
  : path.resolve(__dirname, "..", "assets", "temp");

// Timeout em milissegundos por evento (evita banimento).
export const TIMEOUT_IN_MILLISECONDS_BY_EVENT = 500;

// Plataforma de API's
export const SPIDER_API_BASE_URL = "https://api.spiderx.com.br/api";

// Obtenha seu token, criando uma conta em: https://api.spiderx.com.br.
export const SPIDER_API_TOKEN = process.env.SPIDER_API_TOKEN || "";

// Plataforma recomendada para o comando gerar-link.
// Com chave propria do Linker, os links seguem a duracao do plano Linker.
// Com token da Spider X API, os links duram 1 dia.
export const LINKER_BASE_URL = "https://linker.devgui.dev/api";

// Obtenha sua chave em: https://linker.devgui.dev.
// Se não configurar esta chave, o bot usa automaticamente o token da Spider X API.
export const LINKER_API_KEY = "seu_token_aqui";

// Caso queira responder apenas um grupo específico,
// coloque o ID dele na configuração abaixo.
// Para saber o ID do grupo, use o comando <prefixo>get-group-id
// Troque o <prefixo> pelo prefixo do bot (ex: /get-group-id).
export const ONLY_GROUP_ID = process.env.ONLY_GROUP_ID || "";

// Configuração para modo de desenvolvimento
// mude o valor para ( true ) sem os parênteses
// caso queira ver os logs de mensagens recebidas
export const DEVELOPER_MODE = false;
