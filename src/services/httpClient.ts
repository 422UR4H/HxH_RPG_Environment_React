import { currentToken, loginPath } from "../features/auth/tableSession";
import axios from "axios";
import { apiUrl } from "./serverUrls";
import { expireSession } from "../features/auth/sessionNotice";

export const API_URL = apiUrl();

export const httpClient = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

export function isApiError(error: unknown, status: number): boolean {
  return axios.isAxiosError(error) && error.response?.status === status;
}

// Impede um segundo redirecionamento enquanto o primeiro acontece (várias requisições em voo
// podem receber 401 juntas).
let redirectingToLogin = false;

export function resetSessionRedirectForTests(): void {
  redirectingToLogin = false;
}

// Interceptor for global error handling
httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Só com token guardado: um login falho também é 401 e não pode apagar a própria mensagem.
    if (error.config?.url === "/auth/login") return Promise.reject(error);
    const status = error.response?.status;
    const needsPassword = status === 428 && /^\/matches\/[^/]+\/session$/.test(error.config?.url);
    if ((status === 401 || needsPassword) && localStorage.getItem("token") && !redirectingToLogin) {
      const bearer = error.config?.headers?.Authorization;
      if (bearer && bearer !== `Bearer ${currentToken()}`) return Promise.reject(error);
      redirectingToLogin = true;
      // Sessão expirada: limpa as chaves de auth, deixa o aviso para o login e volta para lá.
      expireSession();
      window.location.href = loginPath(window.location.pathname);
    }
    return Promise.reject(error);
  }
);
