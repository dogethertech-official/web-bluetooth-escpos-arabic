import { createHash } from 'node:crypto';

/**
 * Deterministic canonical JSON serialization per Egypt ETA e-Receipt SDK (`sdk.invoicing.eta.gov.eg`):
 * - Property keys converted recursively to UPPERCASE (invariant casing)
 * - Primitive values formatted consistently as raw string literals inside arrays/objects
 * - Arrays preserve order; primitives inside arrays emit parent UPPERCASE property name per ETA Spec
 */
export function serializeEtaCanonical(node, keyName = '') {
  if (node === null || node === undefined) {
    return '';
  }
  if (Array.isArray(node)) {
    return node.map((item) => serializeEtaCanonical(item, keyName)).join('');
  }
  if (typeof node === 'object') {
    return Object.keys(node)
      .map((k) => {
        const upperKey = k.toUpperCase();
        return `"${upperKey}"${serializeEtaCanonical(node[k], upperKey)}`;
      })
      .join('');
  }
  return `"${String(node)}"`;
}

export function computeEtaReceiptUuid(receiptPayloadWithoutUuid) {
  const canonical = serializeEtaCanonical(receiptPayloadWithoutUuid);
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function buildEtaReceiptQrUrl({
  portalBaseUrl = 'https://invoicing.eta.gov.eg',
  uuid,
  dateTimeIssued,
  totalAmount,
  issuerRin,
}) {
  const base = portalBaseUrl.replace(/\/+$/, '');
  return `${base}/receipts/search/${uuid}/share/${dateTimeIssued}#Total:${totalAmount},IssuerRIN:${issuerRin}`;
}
