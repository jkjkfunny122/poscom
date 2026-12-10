/*
 * barcode-scanner.js - camera / photo barcode scanner (default: Code 128), built on zxing-wasm.
 *
 * Usage:
 *   <script src="/asset/js/barcode-scanner.js"></script>
 *   const scanner = BarcodeScanner.create({
 *     container: '#cameraBox',          // element that will hold the camera strip
 *     onScan: async code => { ... },    // called once per accepted code
 *   });
 *   scanner.start(); scanner.stop(); scanner.toggle(); await scanner.scanFile(file);
 *
 * The decoder (zxing-wasm) is loaded on demand from options.zxingBase, which must serve
 * node_modules/zxing-wasm/dist (see README). Requires HTTPS or localhost for the live camera;
 * scanFile() works anywhere.
 */
(function (global) {
  'use strict';

  const DEFAULTS = {
    container: null,
    onScan: null, // (code) => void | Promise; reads are ignored while it is pending
    onStateChange: null, // (isRunning) => void
    onError: null, // (message, kind) => void, kind: 'library' | 'insecure' | 'camera'
    formats: ['Code128'], // zxing-wasm format names, e.g. 'Code128', 'Code39', 'EAN13', 'QRCode'
    pattern: /^[A-Za-z0-9._-]{1,48}$/, // decoded text must match this to be accepted
    confirmReads: 2, // identical consecutive reads needed before a live scan is accepted
    confirmWindowMs: 1500,
    repeatGapMs: 1500, // a code held in view is not accepted again until it leaves for this long
    scanIntervalMs: 60,
    aspectRatio: 2.2, // width / height of the camera strip; the rest of the frame is cropped out
    maxDecodeWidth: 1600,
    enhance: true, // retry with sharpening + local threshold when a plain read fails (helps webcams)
    beep: true,
    hint: '',
    zxingBase: '/vendor/zxing-wasm',
    messages: {
      library: 'โหลดตัวสแกนไม่สำเร็จ',
      insecure: 'กล้องใช้ได้เฉพาะเว็บแบบ HTTPS (หรือ localhost) จึงต้องเปิดผ่าน https://',
      camera: 'เปิดกล้องไม่สำเร็จ ตรวจสอบสิทธิ์การใช้กล้อง',
    },
  };

  const NATIVE_FORMATS = {
    Codabar: 'codabar', Code39: 'code_39', Code93: 'code_93', Code128: 'code_128', ITF: 'itf',
    EAN13: 'ean_13', EAN8: 'ean_8', UPCA: 'upc_a', UPCE: 'upc_e', QRCode: 'qr_code',
    DataMatrix: 'data_matrix', PDF417: 'pdf417', Aztec: 'aztec',
  };

  const STYLE = `
    .bcs-frame { position: relative; overflow: hidden; border-radius: 8px; background: #000; }
    .bcs-frame video { display: block; width: 100%; height: 100%; object-fit: cover; }
    .bcs-guide { position: absolute; inset: 14% 6%; border: 2px dashed rgba(255,255,255,.9); border-radius: 6px; box-shadow: 0 0 0 999px rgba(0,0,0,.35); pointer-events: none; }
    .bcs-guide::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; background: rgba(239,68,68,.95); }
    .bcs-hint { margin-top: 6px; font-size: 11px; opacity: .75; }
  `;

  let libraryPromise = null;
  const loadedBases = new Set();

  function injectStyle() {
    if (document.getElementById('bcs-style')) return;
    const style = document.createElement('style');
    style.id = 'bcs-style';
    style.textContent = STYLE;
    document.head.appendChild(style);
  }

  function loadLibrary(base) {
    if (global.ZXingWASM && loadedBases.has(base)) return Promise.resolve();
    if (libraryPromise) return libraryPromise;
    libraryPromise = new Promise((resolve, reject) => {
      const configure = () => {
        global.ZXingWASM.setZXingModuleOverrides({
          locateFile: (path, prefix) => (path.endsWith('.wasm') ? `${base}/reader/${path}` : prefix + path),
        });
        loadedBases.add(base);
        resolve();
      };
      if (global.ZXingWASM) return configure();
      const script = document.createElement('script');
      script.src = `${base}/iife/reader/index.js`;
      script.onload = configure;
      script.onerror = () => reject(new Error(`Cannot load ${script.src}`));
      document.head.appendChild(script);
    }).catch(error => {
      libraryPromise = null; // allow a retry
      throw error;
    });
    return libraryPromise;
  }

  function boxBlur(src, width, height, radius, horizontal) {
    const out = new Float32Array(src.length);
    const lines = horizontal ? height : width;
    const length = horizontal ? width : height;
    const step = horizontal ? 1 : width;
    for (let line = 0; line < lines; line++) {
      const base = horizontal ? line * width : line;
      let sum = 0;
      let count = 0;
      for (let i = 0; i <= radius && i < length; i++) { sum += src[base + i * step]; count++; }
      for (let i = 0; i < length; i++) {
        out[base + i * step] = sum / count;
        const leaving = i - radius;
        const entering = i + radius + 1;
        if (leaving >= 0) { sum -= src[base + leaving * step]; count--; }
        if (entering < length) { sum += src[base + entering * step]; count++; }
      }
    }
    return out;
  }

  function gaussianH(src, width, height, radius) {
    return boxBlur(boxBlur(boxBlur(src, width, height, radius, true), width, height, radius, true), width, height, radius, true);
  }

  // Webcam frames are often soft and low-contrast. Bars are vertical, so average a few rows to cut noise,
  // sharpen along x only, then binarise with a local threshold.
  function enhanceForBarcode(imageData) {
    const { data, width, height } = imageData;
    const gray = new Float32Array(width * height);
    for (let i = 0, j = 0; j < gray.length; i += 4, j++) gray[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const smooth = boxBlur(gray, width, height, 3, false);
    const blurred = gaussianH(smooth, width, height, 3);
    const sharp = smooth.map((value, i) => value + 4 * (value - blurred[i]));
    const local = gaussianH(boxBlur(sharp, width, height, 12, false), width, height, 25);
    const out = new Uint8ClampedArray(data.length);
    for (let i = 0, j = 0; j < sharp.length; i += 4, j++) {
      out[i] = out[i + 1] = out[i + 2] = sharp[j] < local[j] - 8 ? 0 : 255;
      out[i + 3] = 255;
    }
    return new ImageData(out, width, height);
  }

  function create(userOptions = {}) {
    const options = { ...DEFAULTS, ...userOptions, messages: { ...DEFAULTS.messages, ...userOptions.messages } };
    const container = typeof options.container === 'string' ? document.querySelector(options.container) : options.container;
    if (!container) throw new Error('BarcodeScanner: container not found');

    injectStyle();
    container.replaceChildren();
    const frame = document.createElement('div');
    frame.className = 'bcs-frame';
    frame.style.aspectRatio = `${options.aspectRatio} / 1`;
    const video = document.createElement('video');
    video.playsInline = true;
    video.muted = true;
    const guide = document.createElement('div');
    guide.className = 'bcs-guide';
    frame.append(video, guide);
    container.appendChild(frame);
    if (options.hint) {
      const hint = document.createElement('div');
      hint.className = 'bcs-hint';
      hint.textContent = options.hint;
      container.appendChild(hint);
    }
    container.hidden = true;

    const canvas = document.createElement('canvas');
    let session = null;
    let nativeDetector;
    let audioContext = null;
    let busy = false;
    let candidate = { code: '', reads: 0, at: 0 };
    let last = { code: '', at: 0 };

    // Load the decoder in the background so the first scan is not delayed
    loadLibrary(options.zxingBase).catch(() => {});

    function fail(kind) {
      options.onError?.(options.messages[kind], kind);
    }

    function setRunning(isRunning) {
      container.hidden = !isRunning;
      options.onStateChange?.(isRunning);
    }

    async function getNativeDetector() {
      if (nativeDetector !== undefined) return nativeDetector;
      nativeDetector = null;
      if ('BarcodeDetector' in global) {
        try {
          const wanted = options.formats.map(format => NATIVE_FORMATS[format]);
          const supported = await BarcodeDetector.getSupportedFormats();
          // Only use the native detector when it can read every requested format
          if (wanted.every(format => format && supported.includes(format))) nativeDetector = new BarcodeDetector({ formats: wanted });
        } catch (error) {
          console.warn('BarcodeDetector unavailable:', error);
        }
      }
      return nativeDetector;
    }

    async function readWithZXing(imageData) {
      const results = await global.ZXingWASM.readBarcodes(imageData, { formats: options.formats, tryHarder: true, maxNumberOfSymbols: 1 });
      return results[0]?.text || '';
    }

    // source: <video>, ImageBitmap or <img>; region is the part of it to read, in source pixels
    async function decode(source, region) {
      const ratio = Math.min(1, options.maxDecodeWidth / region.width);
      canvas.width = Math.round(region.width * ratio);
      canvas.height = Math.round(region.height * ratio);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(source, region.x, region.y, region.width, region.height, 0, 0, canvas.width, canvas.height);

      const detector = await getNativeDetector();
      if (detector) {
        try {
          const found = await detector.detect(canvas);
          if (found[0]?.rawValue) return found[0].rawValue;
        } catch (error) {
          console.warn('Native detect failed:', error);
        }
      }
      const frameData = context.getImageData(0, 0, canvas.width, canvas.height);
      const plain = await readWithZXing(frameData);
      if (plain || !options.enhance) return plain;
      return readWithZXing(enhanceForBarcode(frameData));
    }

    // The part of the video shown in the strip (centre crop with the strip's aspect ratio)
    function visibleRegion() {
      const box = frame.getBoundingClientRect();
      const aspect = box.width / box.height;
      const width = Math.min(video.videoWidth, video.videoHeight * aspect);
      const height = width / aspect;
      return { x: (video.videoWidth - width) / 2, y: (video.videoHeight - height) / 2, width, height };
    }

    function signalSuccess() {
      if (!options.beep) return;
      navigator.vibrate?.(60);
      try {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        audioContext = audioContext || new AudioCtx();
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.frequency.value = 1100;
        gain.gain.value = 0.08;
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.1);
      } catch (error) {
        console.warn('Beep failed:', error);
      }
    }

    async function deliver(code) {
      candidate = { code: '', reads: 0, at: 0 };
      last = { code, at: Date.now() };
      busy = true;
      signalSuccess();
      try {
        await options.onScan?.(code);
      } finally {
        busy = false;
        last.at = Date.now();
      }
    }

    // Live reads must repeat before being accepted, which filters out one-off misreads
    async function handleLiveRead(text) {
      const code = String(text ?? '').trim();
      if (!options.pattern.test(code)) return;
      const now = Date.now();

      // Same code still in view: keep it "held" so it is not accepted again until it leaves the frame
      if (code === last.code && now - last.at < options.repeatGapMs) {
        last.at = now;
        return;
      }
      if (busy) return;

      if (code === candidate.code && now - candidate.at <= options.confirmWindowMs) candidate.reads += 1;
      else candidate = { code, reads: 1, at: now };
      candidate.at = now;
      if (candidate.reads < options.confirmReads) return;
      await deliver(code);
    }

    async function loop(current) {
      while (session === current) {
        if (video.readyState >= 2 && video.videoWidth) {
          try {
            const text = await decode(video, visibleRegion());
            if (text && session === current) await handleLiveRead(text);
          } catch (error) {
            console.warn('Frame decode error:', error);
          }
        }
        await new Promise(resolve => setTimeout(resolve, options.scanIntervalMs));
      }
    }

    async function start() {
      if (session) return;
      try {
        await loadLibrary(options.zxingBase);
      } catch (error) {
        console.error(error);
        return fail('library');
      }
      if (!global.isSecureContext || !navigator.mediaDevices?.getUserMedia) return fail('insecure');

      const current = { stream: null };
      session = current;
      setRunning(true);
      try {
        current.stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (session !== current) {
          current.stream.getTracks().forEach(track => track.stop());
          return;
        }
        const [track] = current.stream.getVideoTracks();
        if (track.getCapabilities?.().focusMode?.includes('continuous')) {
          await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
        video.srcObject = current.stream;
        await video.play();
        candidate = { code: '', reads: 0, at: 0 };
        loop(current);
      } catch (error) {
        console.error('Camera error:', error);
        fail('camera');
        stop();
      }
    }

    function stop() {
      const current = session;
      session = null;
      current?.stream?.getTracks().forEach(track => track.stop());
      video.pause();
      video.srcObject = null;
      setRunning(false);
    }

    // Decode a photo (works without HTTPS). Returns the accepted code, or '' when none was read.
    async function scanFile(file) {
      try {
        await loadLibrary(options.zxingBase);
      } catch (error) {
        console.error(error);
        fail('library');
        return '';
      }
      let bitmap;
      try {
        bitmap = await createImageBitmap(file);
        const code = String(await decode(bitmap, { x: 0, y: 0, width: bitmap.width, height: bitmap.height }) || '').trim();
        if (!options.pattern.test(code)) return '';
        await deliver(code);
        return code;
      } catch (error) {
        console.warn('Photo scan failed:', error);
        return '';
      } finally {
        bitmap?.close();
      }
    }

    function destroy() {
      stop();
      container.replaceChildren();
    }

    return {
      start,
      stop,
      toggle: () => (session ? stop() : start()),
      scanFile,
      destroy,
      get isRunning() { return session !== null; },
    };
  }

  global.BarcodeScanner = { create };
})(window);
