import path from "node:path";
import { ASSETS_DIR, BOT_NAME, PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import { readMore } from "../../utils/index.js";

export function menuAdminMessage(groupJid) {
  const p = getPrefix(groupJid);

  return `╭━━⪩ 🛡️ PAINEL DOS ADMINISTRADORES ⪨━━${readMore()}
▢
▢ • ${BOT_NAME}
▢ • Moderação, Segurança & Exclusivos do Dono
▢
╰━━─「👑」─━━

╭━━⪩ 👑 EXCLUSIVOS DO DONO (SÓ DAVI) ⪨━━
▢
▢ • ${p}aprovar-comunidade ➔ Libera o link oficial da Comunidade / Grupo Principal
▢ • ${p}aviso-grupos [--todos] [msg] ➔ Envia comunicado para todos os grupos ativos
▢ • ${p}anti-delete (on/off/status) ➔ Log de mensagens apagadas no PV do dono
▢ • ${p}tema [cor/fundo] ➔ Muda a cor ou imagem de fundo do chat do grupo
▢
╰━━─「👑」─━━

╭━━⪩ 🚪 TRIAGEM, GESTÃO & APROVAÇÃO (ADMS) ⪨━━
▢
▢ • ${p}aprovar / ${p}aprovar-triagem ➔ Aprova triagem e envia links da Portaria
▢ • ${p}portaria ➔ Envia instruções e link da Portaria Oficial (Grupo de Espera)
▢ • ${p}verificar @membro ➔ Envia passo a passo de validação +18 no PV
▢ • ${p}verificar aprovar @membro ➔ Dá o selo ✅ Verificado na ficha
▢ • ${p}leveling 1/0 ➔ Liga/desliga o XP do grupo
▢ • ${p}indicacao ➔ Controle de indicações dos admins
▢ • ${p}oferta add ➔ Cadastra oferta de afiliado (ML/Shopee)
▢ • ${p}produto add ➔ Cadastra produto da loja (digital/manual)
▢ • ${p}produto listar ➔ Produtos ativos da loja
▢ • ${p}pv ➔ Orientações de print, bloqueio e denúncia contra invasão de PV
▢ • ${p}anuncio-vip ➔ Dispara comunicado oficial de vendas do Club Casalzaum
▢ • ${p}enviar-portaria ➔ Manda link da Portaria após o comprovante
▢ • ${p}membros ➔ Relatório de membros e controle de vencimentos (6M / 1 Ano)
▢ • ${p}salvar-contatos ➔ Sincroniza e exporta contatos da comunidade
▢ • ${p}link-grupo / ${p}linkadm ➔ Envia o link de convite do grupo atual
▢ • ${p}configs ➔ Painel visual com status de todas as travas do grupo
▢ • ${p}saldoadm ➔ Consulta saldo/créditos da Spider X API
▢
╰━━─「📋」─━━

╭━━⪩ 🛡️ SEGURANÇA & TRAVAS ANTIS (1/0) ⪨━━
▢
▢ • ${p}anti-link (1/total/0) ➔ 1: flexível | total: bloqueia todos | 0: desliga
▢ • ${p}anti-spam (on/off/status) ➔ Bloqueia flood/spam automático
▢ • ${p}filtro on/off/add/listar ➔ Filtro automático de palavras proibidas
▢ • ${p}anti-call (1/0) ➔ Bloqueia ligações indesejadas no bot
▢ • ${p}anti-image / ${p}anti-video / ${p}anti-audio (1/0) ➔ Bloqueia mídias
▢ • ${p}anti-sticker / ${p}antistickeraudio (1/0) ➔ Bloqueia figurinhas / com som
▢ • ${p}anti-gemidao / ${p}anti-stealth (1/0) ➔ Bloqueia gemidão e msgs ocultas
▢ • ${p}anti-document / ${p}anti-payment (1/0) ➔ Bloqueia arquivos e pedidos de Pix
▢ • ${p}anti-status-grupo / ${p}anti-event / ${p}anti-product (1/0) ➔ Outros bloqueios
▢ • ${p}anti-lottie-sticker / ${p}block-wpp (1/0) ➔ Lottie e links de grupos/canais WPP
▢ • ${p}ativar-tudo ➔ Ativa todos os escudos de segurança de uma vez
▢
╰━━─「🔒」─━━

╭━━⪩ ⚙️ CONTROLE DO GRUPO ⪨━━
▢
▢ • ${p}fechar / ${p}abrir ➔ Fecha ou abre o grupo para apenas admins
▢ • ${p}ban [@membro] ➔ Remove o membro infrator do grupo
▢ • ${p}blacklist [@membro] ➔ Bane e bloqueia a reentrada (lista negra)
▢ • ${p}warn / ${p}unwarn / ${p}warn-reactivate ➔ Aplica, remove ou reativa advertência
▢ • ${p}mute / ${p}unmute ➔ Silencia ou desmuta membro no bot
▢ • ${p}promover / ${p}rebaixar ➔ Altera cargo de administrador
▢ • ${p}delete ➔ Apaga a mensagem marcada pelo admin
▢ • ${p}limpar-chat ➔ Limpa mensagens recentes do chat
▢ • ${p}set-name [nome] / ${p}set-desc [bio] ➔ Altera nome ou descrição do grupo
▢ • ${p}aplicar-tema [tema] ➔ Aplica nome, bio e regras prontas no grupo
▢ • ${p}welcome (1/0) / ${p}exit (1/0) ➔ Liga/desliga boas-vindas e despedida
▢ • ${p}legendabv / ${p}legendasaiu ➔ Personaliza textos de boas-vindas e saída
▢ • ${p}auto-sticker (1/0) ➔ Converte fotos/vídeos do grupo em figurinha
▢ • ${p}afk [motivo] ➔ Ativa aviso automático de ausência do admin
▢ • ${p}only-admin (1/0) ➔ Restringe uso de comandos apenas a admins
▢ • ${p}modo-hot (on/off/status) ➔ Ativa ou desativa comandos +18 neste grupo
▢ • ${p}ia (on/off/limpar/status) ➔ Ativa ou desativa a IA conversacional no grupo
▢
╰━━─「⚡」─━━

╭━━⪩ 🤖 AUTOMAÇÕES & ENGAJAMENTO ⪨━━
▢
▢ • ${p}auto-responder (1/0) ➔ Ativa/desativa respostas automáticas
▢ • ${p}add-auto-responder / ${p}list-auto-responder / ${p}delete-auto-responder
▢ • ${p}agendar-mensagem ➔ Programa recados e avisos para data/hora
▢ • ${p}agendar-enquete ➔ Agenda enquete por tempo/horário ou respondendo uma
▢ • ${p}sorteioadm [qtd] [prêmio] ➔ Sorteia membros aleatórios do grupo
▢ • ${p}inativos [dias] ➔ Lista membros fantasmas sem interagir no grupo
▢ • ${p}banghost ➔ Lista fantasmas do grupo (conta, não remove)
▢ • ${p}checkativo ➔ Ativos e inativos do grupo
▢ • ${p}antifake ➔ Lista números estrangeiros/suspeitos do grupo
▢ • ${p}enquete-casal ➔ Enquete: casal com os dois no grupo ou só um
▢ • ${p}enquetenicho ➔ Enquete interativa do nicho liberal
▢ • ${p}queridometro ➔ Queridômetro +18 com reação em emojis
▢
╰━━─「🤖」─━━

👉 Voltar ao início: *${p}menu* | Clube: *${p}menuclube* | Jogos: *${p}jogos*`;
}

export default {
  name: "menuadmin",
  description: "Aba exclusiva de ferramentas administrativas, moderação e dono",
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
  },
};
