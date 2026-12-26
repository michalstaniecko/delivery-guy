import { toString } from 'qrcode';

/** A picture for an `img` that leads a phone to the address. */
export async function drawQrCode(address: string): Promise<string> {
  const svg = await toString(address, { type: 'svg', margin: 2 });
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
