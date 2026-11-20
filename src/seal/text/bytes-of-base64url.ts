const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const sextets = new Int8Array(128).fill(-1);

for (let at = 0; at < alphabet.length; at++) sextets[alphabet.charCodeAt(at)] = at;

const notEncoded = () =>
  new DOMException("The string to be decoded is not correctly encoded.", "InvalidCharacterError");

// One pass from the text to the bytes, with no base64 or binary string copy between.
export function bytesOfBase64url(text: string, from = 0) {
  const length = text.length - from;

  if (length % 4 === 1) throw notEncoded();

  const bytes = new Uint8Array(Math.floor((length * 3) / 4));
  let bits = 0;
  let held = 0;
  let out = 0;

  for (let at = from; at < text.length; at++) {
    const sextet = sextets[text.charCodeAt(at)] ?? -1;

    if (sextet === -1) throw notEncoded();

    held = ((held << 6) | sextet) & 0x3fff;
    bits += 6;

    if (bits >= 8) {
      bits -= 8;
      bytes[out++] = held >> bits;
    }
  }

  return bytes;
}
