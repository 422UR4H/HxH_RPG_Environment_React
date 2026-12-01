/*
 * Os eventos de mouse que o navegador inventa depois de um toque: `mousedown` e `click` chegam depois do
 * `pointerup` e caem no que estiver debaixo do dedo AGORA, não no que foi tocado.
 */

/** Quanto, no máximo, o `click` inventado demora a chegar depois do `pointerup`. */
export const GHOST_PRESS_MS = 500;

/** Ninguém mais recebe este evento. */
export const claimEvent = (e: Event): void => {
  e.preventDefault();
  e.stopImmediatePropagation();
};

/** Ouve `mousedown` e `click` antes de todos. `detail` 0 é teclado ou leitor de tela: não passa por aqui. */
export function listenPress(onPress: (e: MouseEvent) => void): () => void {
  const handle = (e: MouseEvent) => {
    if (e.detail > 0) onPress(e);
  };
  window.addEventListener("mousedown", handle, true);
  window.addEventListener("click", handle, true);
  return () => {
    window.removeEventListener("mousedown", handle, true);
    window.removeEventListener("click", handle, true);
  };
}

/**
 * Para um toque que já agiu: chamado no `pointerup` dele, ou logo que o que ele abriu aparece debaixo do dedo (a
 * ficha). O `mousedown` e o `click` dele não valem em lugar nenhum.
 */
export function swallowGhostPress(): void {
  const stopListening = listenPress((e) => {
    claimEvent(e);
    if (e.type === "click") stop();
  });
  const timer = window.setTimeout(stop, GHOST_PRESS_MS);
  window.addEventListener("pointerdown", stop, true);
  function stop() {
    window.clearTimeout(timer);
    window.removeEventListener("pointerdown", stop, true);
    stopListening();
  }
}
