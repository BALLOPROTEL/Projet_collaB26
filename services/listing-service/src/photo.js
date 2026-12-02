const MAX_BYTES = 65535;

// Only a bounded, single-frame, lossy WebP from the upload flow is accepted.
export function decodeListingPhoto(value) {
  if (typeof value !== "string" || value.length > 87380 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const bytes = Buffer.from(value, "base64");
  if (bytes.length < 30 || bytes.length > MAX_BYTES || bytes.toString("base64") !== value) return null;
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 16) !== "WEBPVP8 ") return null;
  if (bytes.readUInt32LE(4) !== bytes.length - 8) return null;
  const size = bytes.readUInt32LE(16);
  if (size < 10 || 20 + size + size % 2 !== bytes.length) return null;
  if (bytes[20] & 1 || bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
  const width = bytes.readUInt16LE(26) & 0x3fff;
  const height = bytes.readUInt16LE(28) & 0x3fff;
  return width >= 1 && width <= 640 && height >= 1 && height <= 640 ? bytes : null;
}
