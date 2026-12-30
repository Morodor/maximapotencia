// src/utils/nativeShare.js
// Descarga y compartir nativo de imágenes PNG/JPG compatible con Web y APK Android (Capacitor)
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBase64(dataUrl) {
  const str = String(dataUrl || '');
  const idx = str.indexOf(',');
  return idx >= 0 ? str.slice(idx + 1) : str;
}

function triggerWebDownload(blobOrDataUrl, filename) {
  const isBlob = typeof Blob !== 'undefined' && blobOrDataUrl instanceof Blob;
  const url = isBlob ? URL.createObjectURL(blobOrDataUrl) : blobOrDataUrl;
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (isBlob) {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

/**
 * Guarda una imagen en el dispositivo (Android Documents / Cache + Share nativo, o descarga Web).
 * Devuelve { mode: 'saved' | 'shared' | 'web_download', path?: string }
 */
export async function saveImageUniversal({ blob = null, dataUrl = null, filename = 'imagen.png', title = 'Máxima Potencia' }) {
  if (Capacitor.isNativePlatform()) {
    const base64 = blob ? await blobToBase64(blob) : dataUrlToBase64(dataUrl);
    // 1. Intentar guardar directamente en Documentos/MaximaPotencia
    try {
      const res = await Filesystem.writeFile({
        path: `MaximaPotencia/${filename}`,
        data: base64,
        directory: Directory.Documents,
        recursive: true
      });
      return { mode: 'saved', path: res.uri };
    } catch {
      // 2. Fallback seguro en Android 11+ si Documents restringe escritura: escribir en Cache y abrir hoja nativa para Guardar/Enviar
      const cached = await Filesystem.writeFile({
        path: filename,
        data: base64,
        directory: Directory.Cache
      });
      await Share.share({
        title,
        files: [cached.uri],
        dialogTitle: 'Guardar o compartir imagen'
      });
      return { mode: 'shared', path: cached.uri };
    }
  }

  triggerWebDownload(blob || dataUrl, filename);
  return { mode: 'web_download' };
}

/**
 * Comparte una imagen PNG/JPG junto con texto (en Android abre la hoja nativa con la imagen adjunta lista para WhatsApp).
 */
export async function shareImageUniversal({
  blob = null,
  dataUrl = null,
  filename = 'imagen.png',
  title = 'Máxima Potencia',
  text = '',
  openWhatsAppFallbackOnDesktop = false
}) {
  // 1. Android / iOS nativo (Capacitor): escribir en Cache y abrir Share nativo con imagen adjunta
  if (Capacitor.isNativePlatform()) {
    const base64 = blob ? await blobToBase64(blob) : dataUrlToBase64(dataUrl);
    const cached = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache
    });
    await Share.share({
      title,
      text,
      files: [cached.uri],
      dialogTitle: 'Compartir en WhatsApp u otra app'
    });
    return { mode: 'native_share' };
  }

  // 2. Navegador móvil con Web Share Level 2 (archivos)
  let fileBlob = blob;
  if (!fileBlob && dataUrl) {
    const resp = await fetch(dataUrl);
    fileBlob = await resp.blob();
  }
  if (fileBlob && typeof File !== 'undefined' && navigator.share) {
    const file = new File([fileBlob], filename, { type: fileBlob.type || 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title, text });
      return { mode: 'web_share' };
    }
  }

  // 3. Escritorio: copiar al portapapeles + descargar archivo (+ abrir wa.me si se solicitó WhatsApp)
  let copied = false;
  if (fileBlob && navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ [fileBlob.type || 'image/png']: fileBlob })]);
      copied = true;
    } catch {}
  }
  triggerWebDownload(fileBlob || dataUrl, filename);
  if (openWhatsAppFallbackOnDesktop && text) {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }
  return { mode: 'desktop_download', copied };
}
