import useMediaQuery from "./useMediaQuery";

/** Mouse e teclado como ponteiro principal (computador). Toque e caneta no tablet/celular dão `false`. */
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

export default function useFinePointer(): boolean {
  return useMediaQuery(FINE_POINTER_QUERY);
}
