export const SIDES = [4, 6, 8, 10, 12, 20];

export function diceTerms(dice: number[]) {
  return SIDES.flatMap((side) => {
    const count = dice.filter((d) => d === side).length;
    return count ? [count > 1 ? `${count} D${side}` : `D${side}`] : [];
  });
}
