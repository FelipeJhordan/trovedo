import google from '../../modules/google-auth';
import { GoogleApiError } from './googleTasksApi';

export const googleAvailable = google !== null;

// só em memória: o Play Services guarda a concessão
let cached: string | null = null;

/** Falso se a pessoa cancelar a tela do Google. */
export async function connectGoogle(): Promise<boolean> {
  cached = (await google?.authorize(true)) ?? null;
  return cached !== null;
}

export async function accessToken(refresh = false): Promise<string> {
  if (refresh && cached) await google?.clearToken(cached);
  cached = (await google?.authorize(false)) ?? null;
  if (cached === null) throw new GoogleApiError('auth', 'autorizar');
  return cached;
}

/** Melhor esforço: sem rede, o acesso ainda pode ser removido na conta Google. */
export async function revokeGoogle(): Promise<boolean> {
  try {
    const token = await accessToken();
    // no corpo, para o token não ir em URL
    const response = await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `token=${encodeURIComponent(token)}`,
    });
    await google?.clearToken(token);
    return response.ok;
  } catch {
    console.warn('Não foi possível revogar o acesso ao Google.');
    return false;
  } finally {
    cached = null;
  }
}
