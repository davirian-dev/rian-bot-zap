import { PREFIX } from "../../config.js";
import { getWeeklyScheduleText } from "../../services/weeklyAgenda.js";

export default {
  name: "dinamica",
  description: "Mostra a Dinâmica da Semana (+18) de hoje e a grade completa Seg–Dom",
  commands: ["dinamica", "grade", "agenda"],
  usage: `${PREFIX}dinamica`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ sendReply }) => {
    await sendReply(getWeeklyScheduleText());
  },
};
