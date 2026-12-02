const MAX_BYTES = 65535;
const MAX_EDGE = 640;

function bounded(width, height) {
  return width >= 1 && width <= MAX_EDGE && height >= 1 && height <= MAX_EDGE;
}

function frameSize(type, data) {
  if (type === "VP8 ") {
    if (data.length < 10 || data[0] & 1 || data[3] !== 0x9d || data[4] !== 0x01 || data[5] !== 0x2a) return null;
    return [data.readUInt16LE(6) & 0x3fff, data.readUInt16LE(8) & 0x3fff];
  }
  if (data.length < 5 || data[0] !== 0x2f) return null;
  const bits = data.readUInt32LE(1);
  if (bits >>> 29) return null;
  return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
}

// Chrome may emit a VP8X container with a color profile for a static canvas image.
export function decodeListingPhoto(value) {
  if (typeof value !== "string" || value.length > 87380 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const bytes = Buffer.from(value, "base64");
  if (bytes.length < 26 || bytes.length > MAX_BYTES || bytes.toString("base64") !== value) return null;
  if (bytes.toString("latin1", 0, 4) !== "RIFF" || bytes.toString("latin1", 8, 12) !== "WEBP") return null;
  if (bytes.readUInt32LE(4) !== bytes.length - 8) return null;

  let canvas = null;
  let frame = null;
  let flags = 0;
  let color = false;
  let alpha = false;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const type = bytes.toString("latin1", offset, offset + 4);
    const length = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + length;
    const next = end + length % 2;
    if (next > bytes.length || (next !== end && bytes[end] !== 0) || frame) return null;
    const data = bytes.subarray(start, end);

    if (type === "VP8X") {
      if (offset !== 12 || length !== 10 || (data[0] & ~0x30) !== 0 || data.readUIntLE(1, 3) !== 0) return null;
      flags = data[0];
      canvas = [data.readUIntLE(4, 3) + 1, data.readUIntLE(7, 3) + 1];
      if (!bounded(...canvas)) return null;
    } else if (type === "ICCP") {
      if (!canvas || !(flags & 0x20) || color || alpha || !length) return null;
      color = true;
    } else if (type === "ALPH") {
      if (!canvas || !(flags & 0x10) || alpha || !length) return null;
      alpha = true;
    } else if (type === "VP8 " || type === "VP8L") {
      if (next !== bytes.length || (type === "VP8L" && alpha) || Boolean(flags & 0x20) !== color) return null;
      frame = frameSize(type, data);
      if (!frame || !bounded(...frame)) return null;
      if (canvas && (canvas[0] !== frame[0] || canvas[1] !== frame[1])) return null;
    } else {
      return null;
    }
    offset = next;
  }
  return frame ? bytes : null;
}
