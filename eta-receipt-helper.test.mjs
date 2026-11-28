import test from 'node:test';
import assert from 'node:assert/strict';
import { serializeEtaCanonical, computeEtaReceiptUuid, buildEtaReceiptQrUrl } from './eta-receipt-helper.mjs';

test('serializeEtaCanonical uppercases nested object keys and formats ETA leaf tokens', () => {
  const sample = {
    header: {
      dateTimeIssued: '2026-11-28T10:30:00Z',
      receiptNumber: 'POS-001',
    },
    itemData: [
      { internalCode: '100', total: '150.00' },
    ],
  };
  const canonical = serializeEtaCanonical(sample);
  assert.equal(
    canonical,
    '"HEADER""DATETIMEISSUED""2026-11-28T10:30:00Z""RECEIPTNUMBER""POS-001""ITEMDATA""INTERNALCODE""100""TOTAL""150.00"'
  );
  const uuid = computeEtaReceiptUuid(sample);
  assert.match(uuid, /^[0-9a-f]{64}$/);
});

test('buildEtaReceiptQrUrl formats official ETA verification hash link', () => {
  const qr = buildEtaReceiptQrUrl({
    portalBaseUrl: 'https://preprod.invoicing.eta.gov.eg/',
    uuid: 'a'.repeat(64),
    dateTimeIssued: '2026-11-28T10:30:00Z',
    totalAmount: '150.00',
    issuerRin: '123456789',
  });
  assert.equal(
    qr,
    `https://preprod.invoicing.eta.gov.eg/receipts/search/${'a'.repeat(64)}/share/2026-11-28T10:30:00Z#Total:150.00,IssuerRIN:123456789`
  );
});
