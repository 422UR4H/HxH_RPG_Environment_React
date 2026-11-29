import ProgressBar from "../ions/ProgressBar";
import { colors } from "../../styles/tokens";

interface HpBarProps {
  current?: number;
  max?: number;
  mirrored?: boolean;
}

export default function HpBar({ current = 0, max = 0, mirrored }: HpBarProps) {
  return (
    <ProgressBar
      current={current}
      max={max}
      mirrored={mirrored}
      color={colors.vitalHp}
      deepColor={colors.vitalHpDeep}
    />
  );
}
