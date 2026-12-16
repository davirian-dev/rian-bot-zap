/**
 * Comandos que podem ser disparados tocando num item da lista do !menu.
 * Só comando sem argumento obrigatório entra aqui. A resposta interativa
 * (lista/botão) só vira comando se o id estiver nesta lista — id forjado
 * fora dela é ignorado na extração da mensagem.
 */
export const MENU_SELECTABLE_COMMANDS = Object.freeze([
  // Abas
  "menuclube",
  "jogos",
  "menuia",
  "menumidias",
  "menuadmin",
  "comousar",
  // Atalhos sem argumento
  "casalzaum",
  "regras",
  "grupos",
  "vip",
  "epicgratis",
  "bolao",
  "alerta",
  "menugamer",
  "wishlist",
  "menufutebol",
  "jogador",
  "meujogador",
  "rank",
  "jornalfutgamer",
  // Loja & ofertas (lote dinheiro)
  "menuloja",
  "loja",
  "carrinho",
  "achadinhos",
  "renovar",
  // Menu do cliente de aluguel (sem argumento)
  "catalogo",
  "agendar",
  "faq",
  "relatorio",
  "cliente",
]);

const SELECTABLE_SET = new Set(MENU_SELECTABLE_COMMANDS);

/**
 * Valida um id de resposta interativa no formato "<prefixo><comando>".
 * Aceita os prefixos que o bot já reconhece (! / = . #).
 */
export function isMenuSelectableId(id) {
  if (typeof id !== "string") {
    return false;
  }

  const match = id.trim().match(/^[!/=.#]([a-z0-9_-]+)$/i);

  if (match) {
    return SELECTABLE_SET.has(match[1].toLowerCase());
  }

  // Catálogo tocável da loja: só ações benignas com número limitado.
  // Id forjado fora deste formato exato continua ignorado.
  return /^[!/=.#]loja (ver|add) \d{1,3}$/i.test(id.trim()) ||
    /^[!/=.#]loja finalizar$/i.test(id.trim()) ||
    /^[!/=.#]carrinho finalizar$/i.test(id.trim());
}
