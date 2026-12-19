# Web Bluetooth ESC/POS Arabic & Egypt ETA e-Receipt Helper (`@dogethertech/web-bluetooth-escpos`)

Zero-dependency MIT browser driver by **[DoGether Tech (دوجيذر تك)](https://dogethertech.com)** for printing connected **Arabic RTL receipts** over Web Bluetooth ESC/POS (`GS v 0` 1-bit rasterization) and generating deterministic **Egypt ETA e-Receipt SHA-256 UUIDs** without vendor codepage corruption.

Interactive browser compatibility guide: **[POS Hardware & Browser Thermal Compatibility Matrix](https://dogethertech.com/tools/pos-hardware-compatibility)**

---

## How do you print connected Arabic RTL text on Web Bluetooth ESC/POS printers without garbled characters?

Many budget Bluetooth thermal printers lack native CP864/Windows-1256 shaping or drop packets during fast bursts. `WebBluetoothEscPosDriver` renders Arabic strings cleanly in an offscreen HTML5 Canvas using native OS bidirectional shaping, encodes 1-bit raster monochrome (`GS v 0`), and paces BLE GATT writes using deterministic packet chunking (`chunkSize = 100`, `chunkDelayMs = 15`).

```js
import { WebBluetoothEscPosDriver } from './web-bluetooth-escpos-driver.js';

const printer = new WebBluetoothEscPosDriver({ chunkSize: 100, chunkDelayMs: 15 });
await printer.connect();
await printer.init();
await printer.printArabicText('دوجيذر تك — إيصال مبيعات ضريبي مبسط', {
  fontSize: 28,
  align: 'right',
  paperWidthPx: 384, // 58mm roll (use 576px for 80mm)
});
await printer.feedAndCut(3);
```

---

## How does Egypt ETA e-Receipt SHA-256 UUID differ from Saudi ZATCA Phase 2 TLV?

Egyptian Tax Authority (**ETA Law 206/2020**) e-Receipts compute a deterministic **SHA-256 `uuid`** over recursively canonicalized JSON (all object keys uppercased, leaf tokens formatted literally without extra JSON punctuation) rather than binary TLV. By contrast, Saudi **ZATCA** uses **binary Tag-Length-Value (TLV) Base64 QR** (Phase 1) and **UBL 2.1 XML + ECDSA `secp256k1` + PIH/ICV chaining** (Phase 2).

```js
import { buildEtaReceiptQrUrl } from './eta-receipt-helper.mjs';

const qrUrl = buildEtaReceiptQrUrl({
  portalBaseUrl: 'https://invoicing.eta.gov.eg',
  receiptUuid: 'A1B2C3...',
  dateTimeIssued: '2026-11-28T10:30:00Z',
  totalAmount: 1450.0,
  issuerRin: '123456789',
});
```

Compare both statutory implementations live in the browser:
- **[Egypt ETA e-Invoice & e-Receipt Compliance Checker](https://dogethertech.com/tools/eta-compliance-checker)**
- **[Saudi ZATCA Phase 2 Fatoora Compliance Checker](https://dogethertech.com/en/tools/zatca-compliance-checker)**
- **[Technical Study: ZATCA Phase 2 Fatoora Integration](https://dogethertech.com/technical-studies/zatca-phase2-fatoora-integration)**

---

## How do you verify tests locally?

Run the built-in Node.js test suite (`Node >= 18`, zero external dev dependencies):

```bash
npm test
# Runs: node --test eta-receipt-helper.test.mjs (2/2 passing)
```

---

## Related Engineering Resources by DoGether Tech (دوجيذر تك)

- **[Offline-First Retail POS Architecture Study](https://dogethertech.com/technical-studies/realtime-pos-offline-first-retail)** — `SQLite WAL` outbox queuing, BLE printing decoupling, and branch outage resilience.
- **[ETA e-Invoice & e-Receipt API Integration Guide (Egypt)](https://dogethertech.com/blog/eta-einvoice-ereceipt-api-integration-guide-egypt)** — Cloud HSM vs USB Token signing boundaries.
- **[Pharmacy Software in Egypt (GS1 DataMatrix 2D + EDA + ETA Law 206/2020)](https://dogethertech.com/pharmacy-software)** — 2D barcode scanning, FEFO expiry control & offline-first checkout.
- **[npm: `@dogethertech/egypt-eta-ereceipt-hasher`](https://www.npmjs.com/package/@dogethertech/egypt-eta-ereceipt-hasher)** · **[npm: `@dogethertech/zatca-phase2-tlv-validator`](https://www.npmjs.com/package/@dogethertech/zatca-phase2-tlv-validator)**
- **[Free 36-Month Custom vs. SaaS TCO Calculator](https://dogethertech.com/en/tools/tco-calculator)** — Model custom ownership (`0%` platform cut) vs SaaS subscriptions.

Contact: `info@dogethertech.com` · `dogethertech@gmail.com` · Website: [https://dogethertech.com](https://dogethertech.com) · License: [MIT](./LICENSE)
