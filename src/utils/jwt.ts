// Dados locais para a interface. A assinatura e os prazos são validados no servidor.
export function jwtTimes(token: string): { expires: number; login: number } | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const { exp, auth_time } = JSON.parse(atob(padded));
    if (typeof exp !== "number" || !Number.isFinite(exp)) return null;
    // JWT anterior ao auth_time tinha validade fixa de sete dias.
    const origin = typeof auth_time === "number" ? auth_time : exp - 7 * 86400;
    return { expires: exp * 1000, login: origin * 1000 };
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string, nowMs: number = Date.now()): boolean {
  const times = jwtTimes(token);
  return !times || times.expires <= nowMs;
}
