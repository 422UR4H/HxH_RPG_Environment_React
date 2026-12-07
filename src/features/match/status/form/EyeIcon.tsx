import { IoEye } from "react-icons/io5";
import { colors } from "../../../../styles/tokens";

/** O olho de "Vê" (nunca emoji). */
export default function EyeIcon({ size = 15 }: { size?: number }) {
  return <IoEye aria-hidden size={size} color={colors.actionConfirm} style={{ flex: "none" }} />;
}
