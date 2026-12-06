import { createCipheriv, createDecipheriv, generateKeyPairSync, randomBytes } from "node:crypto";

/**
 * Custodial Solana wallets, encrypted at rest with envelope encryption:
 *
 *   secret key (64 B) ──AES-256-GCM, per-wallet DEK──▶ ciphertext
 *   DEK (32 B)        ──AES-256-GCM, master KEK─────▶ wrapped DEK
 *
 * - The KEK (WALLET_ENCRYPTION_KEY) lives only in the server env, never in the DB,
 *   so a database leak alone reveals nothing.
 * - Every wallet has its own random DEK and random 96-bit IVs.
 * - Both layers authenticate `aad(userId, address)`, so a ciphertext copied onto
 *   another user's row (or edited in place) fails to decrypt instead of signing
 *   for the wrong account.
 * - The secret key never leaves this module except through `decryptSecretKey`,
 *   which no HTTP route calls today; it exists for future server-side signing.
 *
 * The format (and the AAD string) is unchanged from the first version, so wallets
 * created then still decrypt with the same WALLET_ENCRYPTION_KEY.
 */

export const WALLET_KEY_VERSION = 1;

export type Chain = "solana";

const ALG = "aes-256-gcm";
const IV_BYTES = 12;

/** All base64. */
export interface WalletEnvelope {
  keyVersion: number;
  ciphertext: string;
  iv: string;
  authTag: string;
  wrappedDek: string;
  dekIv: string;
  dekAuthTag: string;
}

export interface NewWallet {
  chain: Chain;
  address: string;
  envelope: WalletEnvelope;
}

export interface WalletVault {
  create(userId: string): NewWallet;

  /** The caller must zero the returned buffer when done (`buf.fill(0)`). */
  decryptSecretKey(userId: string, address: string, envelope: WalletEnvelope): Buffer;
}

export function parseMasterKey(base64: string): Buffer {
  const key = Buffer.from(base64, "base64");
  if (key.length !== 32) throw new Error("WALLET_ENCRYPTION_KEY must be 32 random bytes, base64-encoded");

  return key;
}

const aad = (userId: string, address: string) => Buffer.from(`umbra:platform-wallet:v${WALLET_KEY_VERSION}:${userId}:${address}`);

function seal(key: Buffer, plaintext: Buffer, ad: Buffer) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALG, key, iv);
  cipher.setAAD(ad);

  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);

  return { ciphertext, iv, tag: cipher.getAuthTag() };
}

function open(key: Buffer, ciphertext: Buffer, iv: Buffer, tag: Buffer, ad: Buffer) {
  const decipher = createDecipheriv(ALG, key, iv);
  decipher.setAAD(ad);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

const b64 = (b: Buffer) => b.toString("base64");
const unb64 = (s: string) => Buffer.from(s, "base64");

export function createWalletVault(masterKeyBase64: string): WalletVault {
  const kek = parseMasterKey(masterKeyBase64);

  return {
    create(userId) {
      const { address, secret } = newSolanaKey();
      const dek = randomBytes(32);
      const ad = aad(userId, address);

      try {
        const body = seal(dek, secret, ad);
        const wrap = seal(kek, dek, ad);

        return {
          chain: "solana",
          address,
          envelope: {
            keyVersion: WALLET_KEY_VERSION,
            ciphertext: b64(body.ciphertext),
            iv: b64(body.iv),
            authTag: b64(body.tag),
            wrappedDek: b64(wrap.ciphertext),
            dekIv: b64(wrap.iv),
            dekAuthTag: b64(wrap.tag),
          },
        };
      } finally {
        secret.fill(0);
        dek.fill(0);
      }
    },

    decryptSecretKey(userId, address, e) {
      if (e.keyVersion !== WALLET_KEY_VERSION) throw new Error(`Unsupported wallet key version ${e.keyVersion}`);

      const ad = aad(userId, address);
      const dek = open(kek, unb64(e.wrappedDek), unb64(e.dekIv), unb64(e.dekAuthTag), ad);

      try {
        return open(dek, unb64(e.ciphertext), unb64(e.iv), unb64(e.authTag), ad);
      } finally {
        dek.fill(0);
      }
    },
  };
}

/** ed25519 keypair; secret in Solana's 64-byte format (seed ‖ public key). */
function newSolanaKey() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const seed = Buffer.from(privateKey.export({ format: "jwk" }).d!, "base64url");
  const pub = Buffer.from(publicKey.export({ format: "jwk" }).x!, "base64url");
  const secret = Buffer.concat([seed, pub]);
  seed.fill(0);

  return { address: base58(pub), secret };
}

/** Bitcoin alphabet, as Solana uses. */
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function base58(bytes: Uint8Array): string {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);

  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }

  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }

  return out;
}
