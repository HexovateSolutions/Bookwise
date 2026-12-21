export function isSessionRevoked(issuedAt: number | undefined, revokedAt: Date | null | undefined): boolean {
  return Boolean(revokedAt && (!issuedAt || issuedAt <= revokedAt.getTime()));
}
