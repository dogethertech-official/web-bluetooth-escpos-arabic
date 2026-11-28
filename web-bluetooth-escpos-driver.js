/**
 * DoGether Tech — Web Bluetooth ESC/POS Thermal Receipt Printer Driver
 * Zero-dependency client-side driver for thermal receipt printers (Epson, Sunmi, Xprinter, Bixolon, Star, Generic).
 *
 * Features:
 * - Direct Web Bluetooth API connectivity (Chrome, Edge on Android, Windows, Linux, ChromeOS)
 * - Standard GATT Service 0xFFE0 / Characteristic 0xFFE1 & automatic fallback negotiation
 * - Chunked BLE transmissions with flow control to prevent printer buffer overruns
 * - Binary ESC/POS command generation (ESC @, ESC p, GS V, GS !, ESC a)
 * - High-resolution 1-bit Canvas Rasterization (GS v 0) for pristine Arabic typography (RTL)
 * - Native QR code generation with ECC levels
 * - Electromagnetic cash drawer kickout (ESC p 0 60 120)
 *
 * @version 1.0.0
 * @license MIT
 * @author DoGether Tech <contact@dogethertech.com>
 * @see https://dogethertech.com/tools/pos-hardware-compatibility
 */

(function (global, factory) {
  if (typeof exports === 'object' && typeof module !== 'undefined') {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define(factory);
  } else {
    const exports = factory();
    global.WebBluetoothPrinter = exports.WebBluetoothPrinter;
    global.WebBluetoothEscposDriver = exports.WebBluetoothPrinter;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Standard BLE GATT Services for ESC/POS Thermal Printers
  const KNOWN_PRINTER_SERVICES = [
    '0000ffe0-0000-1000-8000-00805f9b34fb', // Standard 0xFFE0 (Xprinter, Sunmi, Generic ESC/POS)
    '000018f0-0000-1000-8000-00805f9b34fb', // Standard Service 18F0
    '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC Transparent Serial
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Serial Port Emulation
  ];

  const KNOWN_PRINTER_CHARACTERISTICS = [
    '0000ffe1-0000-1000-8000-00805f9b34fb', // Standard 0xFFE1 Writable
    '00002af1-0000-1000-8000-00805f9b34fb',
    '49535343-8841-43f4-a8d4-ecbe34729bb3',
    'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
  ];

  class WebBluetoothPrinter {
    /**
     * @param {Object} [options]
     * @param {string} [options.serviceUuid] - Target primary service UUID
     * @param {string} [options.charUuid] - Target characteristic UUID
     * @param {number} [options.chunkSize=100] - Safe BLE chunk size in bytes
     * @param {number} [options.chunkDelayMs=15] - Milliseconds between BLE chunk transmissions
     */
    constructor(options = {}) {
      this.serviceUuid = (options.serviceUuid || KNOWN_PRINTER_SERVICES[0]).toLowerCase();
      this.charUuid = (options.charUuid || KNOWN_PRINTER_CHARACTERISTICS[0]).toLowerCase();
      this.chunkSize = options.chunkSize || 100;
      this.chunkDelayMs = options.chunkDelayMs || 15;

      this.device = null;
      this.server = null;
      this.characteristic = null;
      this.isConnected = false;

      this.onDisconnected = options.onDisconnected || null;
      this._boundHandleDisconnect = this._handleDisconnect.bind(this);
    }

    /**
     * Checks if Web Bluetooth API is supported in current environment.
     * @returns {boolean}
     */
    static isSupported() {
      return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
    }

    /**
     * Prompts browser UI for user to pair with nearby Bluetooth thermal printer.
     * @returns {Promise<BluetoothDevice>}
     */
    async connect() {
      if (!WebBluetoothPrinter.isSupported()) {
        throw new Error('Web Bluetooth API is not supported in this browser. Please use Chrome or Edge.');
      }

      // Request device with optional services
      this.device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: KNOWN_PRINTER_SERVICES,
      });

      this.device.addEventListener('gattserverdisconnected', this._boundHandleDisconnect);

      // Connect to GATT Server
      this.server = await this.device.gatt.connect();

      // Discover Service
      let targetService = null;
      for (const serviceId of KNOWN_PRINTER_SERVICES) {
        try {
          targetService = await this.server.getPrimaryService(serviceId);
          if (targetService) break;
        } catch {
          // Continue scanning services
        }
      }

      if (!targetService) {
        throw new Error('Could not find compatible ESC/POS GATT Service on the selected device.');
      }

      // Discover Characteristic
      const characteristics = await targetService.getCharacteristics();
      this.characteristic = characteristics.find(
        (c) => c.properties.write || c.properties.writeWithoutResponse
      );

      if (!this.characteristic) {
        throw new Error('No writable characteristic found on thermal printer service.');
      }

      this.isConnected = true;
      return this.device;
    }

    _handleDisconnect() {
      this.isConnected = false;
      this.server = null;
      this.characteristic = null;
      if (typeof this.onDisconnected === 'function') {
        this.onDisconnected();
      }
    }

    /**
     * Disconnects active Bluetooth GATT connection.
     */
    disconnect() {
      if (this.device && this.device.gatt && this.device.gatt.connected) {
        this.device.gatt.disconnect();
      }
      this._handleDisconnect();
    }

    /**
     * Transmits raw bytes to the printer in safely sized chunks.
     * @param {Uint8Array|number[]} data
     * @returns {Promise<void>}
     */
    async raw(data) {
      if (!this.isConnected || !this.characteristic) {
        throw new Error('Printer is not connected. Call connect() first.');
      }

      const buffer = data instanceof Uint8Array ? data : new Uint8Array(data);
      const totalBytes = buffer.length;

      for (let offset = 0; offset < totalBytes; offset += this.chunkSize) {
        const slice = buffer.slice(offset, Math.min(offset + this.chunkSize, totalBytes));
        if (this.characteristic.properties.writeWithoutResponse) {
          await this.characteristic.writeValueWithoutResponse(slice);
        } else {
          await this.characteristic.writeValue(slice);
        }

        if (this.chunkDelayMs > 0 && offset + this.chunkSize < totalBytes) {
          await new Promise((resolve) => setTimeout(resolve, this.chunkDelayMs));
        }
      }
    }

    /**
     * Initializes the printer (ESC @: 0x1B 0x40).
     */
    async init() {
      await this.raw([0x1b, 0x40]);
    }

    /**
     * Sets text alignment (ESC a n).
     * @param {'left'|'center'|'right'} align
     */
    async setAlign(align) {
      const code = align === 'center' ? 1 : align === 'right' ? 2 : 0;
      await this.raw([0x1b, 0x61, code]);
    }

    /**
     * Sets bold mode (ESC E n).
     * @param {boolean} enable
     */
    async setBold(enable) {
      await this.raw([0x1b, 0x45, enable ? 1 : 0]);
    }

    /**
     * Sets underline mode (ESC - n).
     * @param {boolean} enable
     */
    async setUnderline(enable) {
      await this.raw([0x1b, 0x2d, enable ? 1 : 0]);
    }

    /**
     * Sets text double width and height (GS ! n).
     * @param {number} widthMultiplier (1-8)
     * @param {number} heightMultiplier (1-8)
     */
    async setTextSize(widthMultiplier = 1, heightMultiplier = 1) {
      const w = Math.max(1, Math.min(8, widthMultiplier)) - 1;
      const h = Math.max(1, Math.min(8, heightMultiplier)) - 1;
      const n = (w << 4) | h;
      await this.raw([0x1d, 0x21, n]);
    }

    /**
     * Prints line feeds (LF: 0x0A).
     * @param {number} lines
     */
    async lineFeed(lines = 1) {
      const bytes = new Array(Math.max(1, lines)).fill(0x0a);
      await this.raw(bytes);
    }

    /**
     * Prints plain ASCII/Latin text with UTF-8 encoding.
     * @param {string} text
     */
    async printText(text) {
      const encoder = new TextEncoder();
      await this.raw(encoder.encode(text));
    }

    /**
     * Cuts paper (GS V m n).
     * @param {boolean} [partial=true] - Partial cut (true) or full cut (false)
     */
    async cut(partial = true) {
      // 0x1D 0x56 0x42 0x00 (GS V 66 0: Partial cut with feed)
      await this.raw([0x1d, 0x56, partial ? 0x42 : 0x41, 0x00]);
    }

    /**
     * Kicks open electromagnetic cash drawer (ESC p m t1 t2).
     */
    async openCashDrawer() {
      // Pin 2 pulse: 60ms ON, 120ms OFF (0x1B 0x70 0x00 0x3C 0x78)
      await this.raw([0x1b, 0x70, 0x00, 0x3c, 0x78]);
    }

    /**
     * Prints native ESC/POS QR Code (Model 2).
     * @param {string} text - QR Code content (e.g. TLV Base64 or URL)
     * @param {Object} [options]
     * @param {number} [options.moduleSize=6] - Size of QR module (1-16)
     * @param {number} [options.errorCorrection=48] - 48 (L: 7%), 49 (M: 15%), 50 (Q: 25%), 51 (H: 30%)
     */
    async printQRCode(text, options = {}) {
      const moduleSize = Math.max(1, Math.min(16, options.moduleSize || 6));
      const ecc = options.errorCorrection || 49; // Medium 15% default

      const textBytes = new TextEncoder().encode(text);
      const len = textBytes.length + 3;
      const pL = len % 256;
      const pH = Math.floor(len / 256);

      const commands = [
        // 1. Select QR Model (Model 2)
        0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00,
        // 2. Set Module Size
        0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, moduleSize,
        // 3. Set Error Correction Level
        0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, ecc,
        // 4. Store Data in QR Symbol Storage Area
        0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30,
        ...textBytes,
        // 5. Print Symbol Data
        0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30,
      ];

      await this.raw(commands);
    }

    /**
     * Converts an HTML5 Canvas into monochrome 1-bit raster data and prints via GS v 0.
     * Solves Arabic connected script rendering and arbitrary graphics on all ESC/POS printers.
     *
     * @param {HTMLCanvasElement} canvas
     * @returns {Promise<void>}
     */
    async printRasterCanvas(canvas) {
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not get 2D canvas context');

      const width = canvas.width;
      const height = canvas.height;
      const widthInBytes = Math.ceil(width / 8);
      const imgData = ctx.getImageData(0, 0, width, height).data;

      // Header: GS v 0 m xL xH yL yH
      const xL = widthInBytes % 256;
      const xH = Math.floor(widthInBytes / 256);
      const yL = height % 256;
      const yH = Math.floor(height / 256);

      const header = [0x1d, 0x76, 0x30, 0x00, xL, xH, yL, yH];
      const rasterData = new Uint8Array(widthInBytes * height);

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const pixelIndex = (y * width + x) * 4;
          const r = imgData[pixelIndex];
          const g = imgData[pixelIndex + 1];
          const b = imgData[pixelIndex + 2];
          const a = imgData[pixelIndex + 3];

          // Thresholding luminance (0.299R + 0.587G + 0.114B). If transparent or light => white (0)
          const isBlack = a > 128 && 0.299 * r + 0.587 * g + 0.114 * b < 140;

          if (isBlack) {
            const byteIndex = y * widthInBytes + Math.floor(x / 8);
            const bitPosition = 7 - (x % 8);
            rasterData[byteIndex] |= 1 << bitPosition;
          }
        }
      }

      const fullPayload = new Uint8Array(header.length + rasterData.length);
      fullPayload.set(header, 0);
      fullPayload.set(rasterData, header.length);

      await this.raw(fullPayload);
    }

    /**
     * High-level helper: renders right-to-left connected Arabic text onto offscreen canvas
     * and streams it as 1-bit raster image (GS v 0) to bypass printer ROM codepage limits.
     *
     * @param {string} text - Arabic text string
     * @param {Object} [options]
     * @param {number} [options.fontSize=26] - Font size in px
     * @param {boolean} [options.bold=false] - Bold style
     * @param {number} [options.paperWidthPx=576] - 576px for 80mm paper, 384px for 58mm paper
     * @param {'right'|'center'|'left'} [options.align='right'] - Alignment
     */
    async printArabicText(text, options = {}) {
      if (typeof document === 'undefined') {
        throw new Error('printArabicText requires browser DOM canvas environment.');
      }

      const paperWidth = options.paperWidthPx || 576; // Standard 80mm printable width at 203 DPI
      const fontSize = options.fontSize || 26;
      const isBold = Boolean(options.bold);
      const align = options.align || 'right';

      const canvas = document.createElement('canvas');
      canvas.width = paperWidth;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');

      ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px 'Cairo', 'Segoe UI', Tahoma, Arial, sans-serif`;
      ctx.textAlign = align;
      ctx.direction = 'rtl';
      ctx.textBaseline = 'top';

      const lines = text.split('\n');
      const lineHeight = Math.round(fontSize * 1.35);
      canvas.height = Math.max(30, lines.length * lineHeight + 10);

      // Reset context after resizing height
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#000000';
      ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px 'Cairo', 'Segoe UI', Tahoma, Arial, sans-serif`;
      ctx.textAlign = align;
      ctx.direction = 'rtl';
      ctx.textBaseline = 'top';

      const xPos = align === 'right' ? paperWidth - 8 : align === 'center' ? paperWidth / 2 : 8;

      lines.forEach((line, index) => {
        ctx.fillText(line, xPos, index * lineHeight + 4);
      });

      await this.printRasterCanvas(canvas);
    }
  }

  return { WebBluetoothPrinter };
});
