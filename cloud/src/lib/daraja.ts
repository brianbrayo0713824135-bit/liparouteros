export type DarajaEnvironment = 'sandbox' | 'production';
export type DarajaTransactionType = 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';

export interface DarajaCredentials {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  environment: DarajaEnvironment;
  transactionType: DarajaTransactionType;
}

function getBaseUrl(env: DarajaEnvironment): string {
  return env === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
}

export function formatDarajaTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear().toString() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

/**
 * Acquires an OAuth access token from Safaricom Daraja.
 * Never logs or exposes consumer keys/secrets.
 */
export async function fetchDarajaOAuthToken(
  consumerKey: string,
  consumerSecret: string,
  environment: DarajaEnvironment,
  timeoutMs = 10000
): Promise<{ ok: boolean; accessToken?: string; expiresIn?: number; error?: string }> {
  const url = `${getBaseUrl(environment)}/oauth/v1/generate?grant_type=client_credentials`;
  const basic = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Basic ${basic}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        ok: false,
        error: `Daraja OAuth rejected credentials (HTTP ${res.status}). Verify Consumer Key, Consumer Secret, and environment (${environment}).`,
      };
    }
    const data = (await res.json()) as { access_token?: string; expires_in?: string };
    if (!data.access_token) {
      return { ok: false, error: 'Daraja OAuth response did not include an access token.' };
    }
    return { ok: true, accessToken: data.access_token, expiresIn: Number(data.expires_in || 3599) };
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      return { ok: false, error: `Connection to Daraja (${environment}) timed out after ${timeoutMs}ms.` };
    }
    return { ok: false, error: `Network error contacting Daraja (${environment}): ${(err as Error).message}` };
  } finally {
    clearTimeout(timer);
  }
}

export async function queryDarajaStkPayment(
  credentials: Pick<DarajaCredentials, 'consumerKey' | 'consumerSecret' | 'shortcode' | 'passkey' | 'environment'>,
  checkoutRequestId: string,
  timeoutMs = 10000
): Promise<{ ok: boolean; pending?: boolean; resultCode?: string; error?: string }> {
  const token = await fetchDarajaOAuthToken(
    credentials.consumerKey,
    credentials.consumerSecret,
    credentials.environment,
    timeoutMs
  );
  if (!token.ok || !token.accessToken) {
    return { ok: false, error: token.error ?? 'Could not authenticate with Daraja.' };
  }

  const timestamp = formatDarajaTimestamp();
  const password = Buffer.from(`${credentials.shortcode}${credentials.passkey}${timestamp}`).toString('base64');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(
      `${getBaseUrl(credentials.environment)}/mpesa/stkpushquery/v1/query`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          BusinessShortCode: credentials.shortcode,
          Password: password,
          Timestamp: timestamp,
          CheckoutRequestID: checkoutRequestId,
        }),
        signal: controller.signal,
      }
    );
    const data = (await response.json()) as {
      ResponseCode?: string;
      ResultCode?: string | number;
      errorMessage?: string;
    };
    if (!response.ok || data.ResponseCode !== '0') {
      return {
        ok: false,
        error: data.errorMessage ?? `Daraja STK query was rejected (HTTP ${response.status}).`,
      };
    }
    if (data.ResultCode === undefined) return { ok: true, pending: true };
    return { ok: true, pending: false, resultCode: String(data.ResultCode) };
  } catch (err) {
    const error = err as Error;
    return {
      ok: false,
      error: error.name === 'AbortError'
        ? `Daraja STK query timed out after ${timeoutMs}ms.`
        : `Could not verify the Daraja payment: ${error.message}`,
    };
  } finally {
    clearTimeout(timer);
  }
}
