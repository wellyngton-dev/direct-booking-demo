import { randomBytes } from "node:crypto";

/**
 * Builds a Pix "copia e cola" payload (EMV BR Code) with a CRC16 checksum.
 * Demo only: the key and merchant are fictitious, so no real payment happens.
 * In production the provider (Asaas, Mercado Pago, Efí...) returns this payload.
 */
const tlv = (id: string, value: string) => id + value.length.toString().padStart(2, "0") + value;

export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function newTxid(): string {
  return randomBytes(13).toString("hex"); // 26 chars, within the 25-35 Pix limit
}

export function buildPixPayload(opts: { txid: string; amountCents: number }): string {
  const merchantAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", "pix@hotel-aurora.example");
  const body =
    tlv("00", "01") +
    tlv("26", merchantAccount) +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", (opts.amountCents / 100).toFixed(2)) +
    tlv("58", "BR") +
    tlv("59", "HOTEL AURORA DEMO") +
    tlv("60", "SAO PAULO") +
    tlv("62", tlv("05", opts.txid)) +
    "6304";
  return body + crc16(body);
}
