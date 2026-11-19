export function bytesOfBase64url(text: string) {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));

  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
