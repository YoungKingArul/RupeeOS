import {EncryptedVaultEnvelope, FinanceState} from '../types/finance';

const STORAGE_KEY = 'rupeeos_encrypted_vault_v1';
const PBKDF2_ITERATIONS = 250000;
export const DEFAULT_DEVICE_PASSPHRASE = 'rupeeos-device-local-key';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    {name: 'PBKDF2'},
    false,
    ['deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {name: 'AES-GCM', length: 256},
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptVaultState(
  state: FinanceState,
  passphrase: string,
  hasCustomPassphrase: boolean,
): Promise<EncryptedVaultEnvelope> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);

  const plaintext = new TextEncoder().encode(JSON.stringify(state));
  const encryptedBuffer = await crypto.subtle.encrypt(
    {name: 'AES-GCM', iv: iv as unknown as BufferSource},
    key,
    plaintext,
  );

  const cipherBytes = new Uint8Array(encryptedBuffer);

  return {
    version: 1,
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(cipherBytes),
    payloadBytes: cipherBytes.byteLength,
    updatedAtIso: new Date().toISOString(),
    hasCustomPassphrase,
  };
}

export async function decryptVaultState(
  envelope: EncryptedVaultEnvelope,
  passphrase: string,
): Promise<FinanceState> {
  const salt = base64ToBytes(envelope.saltB64);
  const iv = base64ToBytes(envelope.ivB64);
  const ciphertext = base64ToBytes(envelope.ciphertextB64);

  const key = await deriveAesKey(
    passphrase,
    salt,
    envelope.iterations || PBKDF2_ITERATIONS,
  );

  try {
    const decryptedBuffer = await crypto.subtle.decrypt(
      {name: 'AES-GCM', iv: iv as unknown as BufferSource},
      key,
      ciphertext as unknown as BufferSource,
    );
    const json = new TextDecoder().decode(decryptedBuffer);
    return JSON.parse(json) as FinanceState;
  } catch {
    throw new Error('Incorrect vault passphrase or corrupted ciphertext.');
  }
}

export async function saveEncryptedVault(
  state: FinanceState,
  passphrase: string,
  hasCustomPassphrase: boolean,
): Promise<EncryptedVaultEnvelope> {
  const envelope = await encryptVaultState(
    state,
    passphrase,
    hasCustomPassphrase,
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  return envelope;
}

export function loadEncryptedEnvelope(): EncryptedVaultEnvelope | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EncryptedVaultEnvelope;
    if (!parsed.ciphertextB64 || !parsed.saltB64 || !parsed.ivB64) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearEncryptedVault(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function computeSha256Short(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  return crypto.subtle.digest('SHA-256', data).then((buf) => {
    const arr = Array.from(new Uint8Array(buf));
    return arr
      .slice(0, 8)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  });
}
