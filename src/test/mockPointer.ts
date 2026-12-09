import { FINE_POINTER_QUERY } from "../hooks/useFinePointer";

/**
 * Troca o `matchMedia` por um que só responde ao ponteiro: `mouse` casa `(hover: hover) and (pointer: fine)`
 * (computador); `touch` não casa (o padrão do setup). Devolve quem restaura; use no `afterEach`.
 */
export function mockPointer(kind: "mouse" | "touch"): () => void {
  const real = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: kind === "mouse" && query === FINE_POINTER_QUERY,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  return () => { window.matchMedia = real; };
}
