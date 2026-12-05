import { describe, expect, test } from "bun:test";
import { createPublicKey, sign, verify, createPrivateKey } from "node:crypto";
import { secp256k1 } from "@noble/curves/secp256k1";
import { base58, createWalletVault, ethereumAddress, parseMasterKey } from "../src/services/wallet-vault";

const KEY = Buffer.alloc(32, 9).toString("base64");
const USER = "6f1c1c0e-0000-4000-8000-000000000001";

/** Rebuild a node KeyObject from the Solana 64-byte secret (seed ‖ pubkey). */
const keyFromSecret = (secret: Buffer) =>
  createPrivateKey({
    format: "jwk",
    key: { kty: "OKP", crv: "Ed25519", d: secret.subarray(0, 32).toString("base64url"), x: secret.subarray(32).toString("base64url") },
  });

describe("wallet vault", () => {
  test("creates a Solana keypair whose address matches the encrypted secret", () => {
    const vault = createWalletVault(KEY);
    const { address, envelope } = vault.create(USER);
    expect(address).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);

    const secret = vault.decryptSecretKey(USER, address, envelope);
    expect(secret.length).toBe(64);
    expect(base58(secret.subarray(32))).toBe(address);

    // The decrypted key actually signs for that address.
    const msg = Buffer.from("umbra");
    const sig = sign(null, msg, keyFromSecret(secret));
    const pub = createPublicKey(keyFromSecret(secret));
    expect(verify(null, msg, pub, sig)).toBe(true);
    secret.fill(0);
  });

  test("stored envelope holds no plaintext key material", () => {
    const vault = createWalletVault(KEY);
    const { address, envelope } = vault.create(USER);
    const secret = vault.decryptSecretKey(USER, address, envelope);
    const stored = Buffer.from(Object.values(envelope).join("|"));
    expect(stored.includes(secret.subarray(0, 32))).toBe(false);
    expect(stored.includes(Buffer.from(secret.subarray(0, 32).toString("base64")))).toBe(false);
  });

  test("each wallet gets its own key and IVs", () => {
    const vault = createWalletVault(KEY);
    const a = vault.create(USER);
    const b = vault.create(USER);
    expect(a.address).not.toBe(b.address);
    expect(a.envelope.iv).not.toBe(b.envelope.iv);
    expect(a.envelope.wrappedDek).not.toBe(b.envelope.wrappedDek);
  });

  test("fails closed: wrong master key, another user, another address, or tampering", () => {
    const vault = createWalletVault(KEY);
    const { address, envelope } = vault.create(USER);

    expect(() => createWalletVault(Buffer.alloc(32, 1).toString("base64")).decryptSecretKey(USER, address, envelope)).toThrow();
    expect(() => vault.decryptSecretKey("someone-else", address, envelope)).toThrow();
    expect(() => vault.decryptSecretKey(USER, "11111111111111111111111111111111", envelope)).toThrow();

    const flipped = Buffer.from(envelope.ciphertext, "base64");
    flipped[0]! ^= 1;
    expect(() => vault.decryptSecretKey(USER, address, { ...envelope, ciphertext: flipped.toString("base64") })).toThrow();
  });

  test("rejects a master key that is not 32 bytes", () => {
    expect(() => parseMasterKey(Buffer.alloc(16).toString("base64"))).toThrow();
    expect(() => createWalletVault("not-a-key")).toThrow();
  });

  test("Ethereum: checksummed address that matches the encrypted private key", () => {
    const vault = createWalletVault(KEY);
    const { chain, address, envelope } = vault.create(USER, "ethereum");
    expect(chain).toBe("ethereum");
    expect(address).toMatch(/^0x[0-9a-fA-F]{40}$/);
    const secret = vault.decryptSecretKey(USER, address, envelope);
    expect(secret.length).toBe(32);
    expect(ethereumAddress(secret)).toBe(address);
    expect(secp256k1.utils.isValidPrivateKey(secret)).toBe(true);
    secret.fill(0);
    expect(() => vault.decryptSecretKey("someone-else", address, envelope)).toThrow();
  });

  test("Ethereum address derivation matches the known vector for private key 1", () => {
    const one = new Uint8Array(32);
    one[31] = 1;
    expect(ethereumAddress(one)).toBe("0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf");
  });

  test("base58 matches known Solana encodings", () => {
    expect(base58(new Uint8Array(32))).toBe("11111111111111111111111111111111");
    expect(base58(Uint8Array.from([0, 0, 1]))).toBe("112");
  });
});
