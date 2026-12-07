import path from "node:path";
import { ASSETS_DIR, PREFIX, BOT_NAME } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import { readMore } from "../../utils/index.js";

export function menuAdminMessage(groupJid) {
  const p = getPrefix(groupJid);

  return `╭━━⪩ 🛡️ PAINEL DOS ADMINISTRADORES ⪨━━${readMore()}
▢
▢ • ${BOT_NAME}
▢ • Gerenciamento Oficial de Moderação
▢ • Club Casalzaum
▢
╰━━─「👑」─━━

╭━━⪩ 🚪 GESTÃO & APROVAÇÃO ⪨━━
▢
▢ • ${p}revelar ➔ Revela texto, foto, vídeo ou áudio de visualização única (1x)
▢ • ${p}configs ➔ Painel visual com status de todas as travas do grupo
▢ • ${p}aprovar ➔ Aprova e dá boas-vindas oficiais ao membro triado
▢ • ${p}portaria ➔ Envia o link da Portaria Oficial (Grupo de Espera) anti-fake
▢ • ${p}anuncio-vip ➔ Dispara o comunicado oficial de vendas do Club Casalzaum
▢ • ${p}aviso-grupos [--todos] [msg] ➔ Envia comunicado para todos os grupos ativos (dono)
▢ • ${p}membros ➔ Relatório de membros e controle de vencimentos
▢ • ${p}salvar-contatos ➔ Sincroniza e exporta contatos da comunidade
▢ • ${p}link-grupo ➔ Envia o link de convite do grupo atual
▢
╰━━─「📋」─━━

╭━━⪩ 🛡️ SEGURANÇA & ANTIS (1/0) ⪨━━
▢
▢ • ${p}anti-link (1/total/0) ➔ 1: flexível (libera Insta/Sexlog/+18/notícias) | total: bloqueia todos | 0: desliga
▢ • ${p}anti-spam (on/off/status) ➔ Bloqueia flood/spam automático no grupo
▢ • ${p}anti-delete (on/off/status) ➔ Log de mensagens apagadas no PV do dono (dono)
▢ • ${p}anti-call (1/0) ➔ Bloqueia ligações indesejadas no bot
▢ • ${p}anti-image (1/0) ➔ Bloqueia fotos não autorizadas
▢ • ${p}anti-video (1/0) ➔ Bloqueia vídeos pesados
▢ • ${p}anti-audio (1/0) ➔ Bloqueia áudios
▢ • ${p}anti-sticker (1/0) ➔ Bloqueia figurinhas flood
▢ • ${p}anti-sticker-audio (1/0) ➔ Bloqueia figurinhas com áudio
▢ • ${p}anti-gemidao (1/0) ➔ Bloqueia áudios de gemidão
▢ • ${p}anti-stealth (1/0) ➔ Protege contra mensagens ocultas/stealth
▢ • ${p}anti-document (1/0) ➔ Bloqueia arquivos e documentos
▢ • ${p}anti-payment (1/0) ➔ Bloqueia pedidos de Pix e golpes
▢ • ${p}anti-status-grupo (1/0) ➔ Bloqueia avisos de status
▢ • ${p}anti-event (1/0) ➔ Bloqueia envio de eventos no grupo
▢ • ${p}anti-product (1/0) ➔ Bloqueia anúncios de catálogo/produtos
▢ • ${p}anti-lottie-sticker (1/0) ➔ Bloqueia figurinhas animadas Lottie
▢ • ${p}block-wpp (1/0) ➔ Bloqueia links de canais/grupos oficiais do WhatsApp
▢ • ${p}ativar-tudo ➔ Ativa todos os escudos de segurança de uma vez
▢
╰━━─「🔒」─━━

╭━━⪩ ⚙️ CONTROLE DO GRUPO ⪨━━
▢
▢ • ${p}fechar / ${p}abrir ➔ Fecha ou abre o grupo para apenas admins
▢ • ${p}ban [@membro] ➔ Remove o membro infrator do grupo
▢ • ${p}warn / ${p}unwarn / ${p}warn-reactivate ➔ Aplica, remove ou reativa advertência
▢ • ${p}mute / ${p}unmute ➔ Silencia ou desmuta membro no bot
▢ • ${p}promover / ${p}rebaixar ➔ Altera cargo de administrador
▢ • ${p}delete (apagar) ➔ Apaga a mensagem marcada pelo admin
▢ • ${p}limpar-chat ➔ Limpa mensagens recentes do chat
▢ • ${p}hide-tag [texto] ➔ Marca todos os membros do grupo de forma limpa
▢ • ${p}set-name [nome] / ${p}set-desc [bio] ➔ Altera nome ou descrição do grupo
▢ • ${p}tema [cor/fundo] ➔ Muda a cor ou imagem de fundo do chat do grupo
▢ • ${p}aplicar-tema [tema] ➔ Aplica nome, bio e regras prontas no grupo
▢ • ${p}welcome (1/0) / ${p}exit (1/0) ➔ Liga/Desliga boas-vindas e despedida
▢ • ${p}legendabv / ${p}legendasaiu ➔ Personaliza textos de boas-vindas e saída
▢ • ${p}auto-sticker (1/0) ➔ Converte fotos/vídeos do grupo em figurinha
▢ • ${p}afk [motivo] ➔ Ativa aviso automático de ausência do admin
▢ • ${p}saldo ➔ Consulta saldo/créditos da API do bot
▢ • ${p}only-admin (1/0) ➔ Restringe uso de comandos apenas a admins
▢ • ${p}modo-hot (on/off/status) ➔ Ativa ou desativa comandos +18 neste grupo
▢ • ${p}ia (on/off/limpar/status) ➔ Ativa ou desativa a IA conversacional no grupo
▢
╰━━─「⚡」─━━

╭━━⪩ 🤖 AUTOMAÇÕES ⪨━━
▢
▢ • ${p}auto-responder (1/0) ➔ Ativa/desativa respostas automáticas
▢ • ${p}add-auto-responder ➔ Adiciona gatilho e resposta customizada
▢ • ${p}list-auto-responder ➔ Lista todas as automações salvas
▢ • ${p}delete-auto-responder ➔ Remove uma resposta automática
▢ • ${p}agendar-mensagem ➔ Programa recados e avisos para data/hora
▢ • ${p}agendar-enquete ➔ Agenda enquete por tempo/horário ou respondendo uma
▢ • ${p}sorteio ➔ Sorteia membros aleatórios do grupo para prêmios/VIP
▢ • ${p}verificar @membro ➔ Envia passo a passo de validação +18 no PV
▢ • ${p}filtro on/off/add/listar ➔ Filtro automático de palavras proibidas
▢ • ${p}inativos [dias] ➔ Lista membros fantasmas sem interagir no grupo
▢
╰━━─「🤖」─━━`;
}

export default {
  name: "menuadmin",
  description: "Aba exclusiva de ferramentas administrativas e moderação",
  commands: ["menuadmin", "adminmenu", "ajudaadmin", "paineladmin"],
  usage: `${PREFIX}menuadmin`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendSuccessReact, sendImageFromFile }) => {
    await sendSuccessReact();
    await sendImageFromFile(
      path.join(ASSETS_DIR, "images", "takeshi-bot.png"),
      `\n\n${menuAdminMessage(remoteJid)}`
    );
  }
};
