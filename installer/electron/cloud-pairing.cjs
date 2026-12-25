const PAIRING_VERIFY_URL = 'https://liparouteros.ispflow.co.ke/api/router/pairing/verify';
const PAIRING_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{26}$/i;

async function verifyPairingCode(code, fetchImpl = globalThis.fetch) {
  if (typeof code !== 'string' || !PAIRING_CODE_PATTERN.test(code)) {
    return { ok: false, error: 'Enter the complete 26-character pairing code.' };
  }
  if (typeof fetchImpl !== 'function') {
    return { ok: false, error: 'Secure HTTPS verification is unavailable in this installer runtime.' };
  }

  let response;
  try {
    response = await fetchImpl(PAIRING_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pairing_code: code.toUpperCase() }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Could not reach LipaRouter OS over HTTPS: ${detail}` };
  }

  let data;
  try {
    data = await response.json();
  } catch {
    return { ok: false, error: 'The pairing service returned an invalid response.' };
  }

  if (!response.ok) {
    const message = typeof data?.error === 'string' ? data.error : 'Pairing-code verification failed.';
    return { ok: false, status: response.status, error: message };
  }
  if (
    !data?.router ||
    typeof data.router.id !== 'string' ||
    typeof data.router.router_uid !== 'string' ||
    typeof data.router.name !== 'string' ||
    typeof data.expires_at !== 'string'
  ) {
    return { ok: false, error: 'The pairing service response is missing the registered router details.' };
  }
  return {
    ok: true,
    router: {
      id: data.router.id,
      router_uid: data.router.router_uid,
      name: data.router.name,
      location: typeof data.router.location === 'string' ? data.router.location : null,
      deployment_type: typeof data.router.deployment_type === 'string' ? data.router.deployment_type : 'unspecified',
    },
    expires_at: data.expires_at,
  };
}

module.exports = { PAIRING_VERIFY_URL, verifyPairingCode };
