import { createContext, useContext } from "react";

/**
 * Ficha × folha de status: quem abriu por último fica na frente. A página sabe a ordem (guarda quando a ficha abriu
 * por cima de uma tela de status) e o `MasterStatusEditor` a repassa às folhas por aqui, sem fiar a prop por cada
 * tela (aplicar, editar, tirar, lista). Só as folhas leem; a janela central do computador é modal e não muda.
 */
const StatusBehindContext = createContext(false);

export const StatusBehindProvider = StatusBehindContext.Provider;

/** A folha de status está atrás da ficha (que abriu depois dela). */
export function useStatusBehind(): boolean {
  return useContext(StatusBehindContext);
}
