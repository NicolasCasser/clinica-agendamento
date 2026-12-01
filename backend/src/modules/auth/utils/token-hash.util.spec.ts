import { hashesMatch, hashToken } from './token-hash.util';

describe('token-hash.util', () => {
  const token = 'um-token-de-acesso';

  it('gera hash SHA-256 hexadecimal estável', () => {
    const hash = hashToken(token);

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).toBe(hash);
    expect(hash).not.toBe(token);
  });

  it('compara hashes iguais', () => {
    expect(hashesMatch(hashToken(token), hashToken(token))).toBe(true);
  });

  it('rejeita hashes diferentes', () => {
    expect(hashesMatch(hashToken(token), hashToken('outro-token'))).toBe(false);
  });

  it('rejeita hashes com tamanhos diferentes', () => {
    expect(hashesMatch(hashToken(token), 'abc')).toBe(false);
  });
});
