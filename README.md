# Web Bluetooth ESC/POS Driver (`@dogethertech/web-bluetooth-escpos`) + Arabic 1-Bit Rasterization & Egypt ETA e-Receipt Spec

**MIT-Licensed** zero-dependency browser ESC/POS thermal printing library engineered by **[DoGether Tech (`دوجيذر تك`)](https://dogethertech.com/tools/pos-hardware-compatibility)** for Offline-First Web POS (`Sunmi`, `Epson`, `Xprinter`, `Bixolon`, 58mm & 80mm thermal printers).

- **POS Hardware Compatibility Checker:** [dogethertech.com/tools/pos-hardware-compatibility](https://dogethertech.com/tools/pos-hardware-compatibility)
- **Egypt ETA Compliance Checker:** [dogethertech.com/tools/eta-compliance-checker](https://dogethertech.com/tools/eta-compliance-checker)
- **Download Original Script:** [dogethertech.com/resources/web-bluetooth-escpos-driver.js](https://dogethertech.com/resources/web-bluetooth-escpos-driver.js)

---

## Why This Exists (The Arabic Thermal Printing & ETA Gap)

1. **Connected Arabic Shaping on Legacy Thermal Printers:** Most ESC/POS thermal printers lack reliable native RTL shaping and ship inconsistent `CP864` / `Windows-1256` ROM tables. `printArabicText()` renders RTL Arabic typography onto an offscreen HTML5 Canvas, converts pixels via luminance thresholding to **monochrome 1-bit raster payloads (`GS v 0`)**, and streams 512-byte Bluetooth GATT packets cleanly (`0x18f0` / `0x2af1` services).
2. **Egypt ETA e-Receipt vs. Saudi ZATCA Separation:**
   - **Saudi Arabia (ZATCA Phase 2)** encodes TLV Tags inside binary Base64 QR strings ([DoGether ZATCA Checker](https://dogethertech.com/tools/zatca-compliance-checker)).
   - **Egypt (ETA e-Receipt SDK — `sdk.invoicing.eta.gov.eg`)** computes a **64-char SHA-256 deterministic `uuid`** over recursively serialized **UPPERCASE JSON property keys** and raw stringified values, encoding the live verification HTTPS URL into the QR code (`{portalBaseUrl}/receipts/search/{UUID}/share/{dateTimeIssued}#Total:{totalAmount},IssuerRIN:{issuerRIN}`).

## Included Files (`MIT License`)

- `web-bluetooth-escpos-driver.js` — UMD module exposing `WebBluetoothPrinter` (`connect`, `raw` chunked BLE writer, `printText`, `printArabicText`, `printRasterCanvas`, `printQRCode` Model 2, `openCashDrawer`, `cut`).
- `eta-receipt-helper.mjs` — Pure Node/ES module implementing `serializeEtaCanonical`, `computeEtaReceiptUuid` (SHA-256), and `buildEtaReceiptQrUrl` (`node:test` verified).

## Quick Start

```js
const printer = new WebBluetoothPrinter({ paperWidthMm: 80, chunkSize: 100, chunkDelayMs: 15 });
await printer.connect();
await printer.init();
await printer.printArabicText('شركة دوجيذر تك — إيصال مبيعات رقم #1042', { align: 'right', bold: true });
await printer.printQRCode('https://invoicing.eta.gov.eg/receipts/search/<uuid>/share/<dateTimeIssued>#Total:150.00,IssuerRIN:<rin>');
await printer.lineFeed(3);
await printer.cut();
```

```js
import { computeEtaReceiptUuid, buildEtaReceiptQrUrl } from './eta-receipt-helper.mjs';
const uuid = computeEtaReceiptUuid(receiptWithoutUuid);
const qrText = buildEtaReceiptQrUrl({ uuid, dateTimeIssued: '2026-11-28T10:30:00Z', totalAmount: '150.00', issuerRin: '123456789' });
```

## License

MIT © [DoGether Tech (`دوجيذر تك`)](https://dogethertech.com/software-company)
