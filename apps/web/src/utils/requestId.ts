/** getRandomValues is also available on HTTP LAN origins. */
export function createRequestId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2,'0')).join('');
}
