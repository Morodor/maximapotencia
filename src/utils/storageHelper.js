import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { storage } from '../config/firebase';

/**
 * Sube una imagen dataURL (base64) a Firebase Storage con timeout seguro.
 * Si no hay conexión, Storage no está habilitado o excede el timeout,
 * retorna null para permitir fallback silencioso sin romper el guardado.
 */
export const uploadDataUrlToStorage = async (dataUrl, storagePath, timeoutMs = 6000) => {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return null;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  try {
    const storageRef = ref(storage, storagePath);
    const uploadPromise = (async () => {
      await uploadString(storageRef, dataUrl, 'data_url');
      return await getDownloadURL(storageRef);
    })();

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('storage-upload-timeout')), timeoutMs)
    );

    const url = await Promise.race([uploadPromise, timeoutPromise]);
    return typeof url === 'string' && url.startsWith('http') ? url : null;
  } catch {
    return null;
  }
};

/**
 * Convierte el arreglo de capturas VBT (start, peak, catch) de base64 a URLs
 * alojadas en Firebase Storage para mantener livianos los documentos de Firestore.
 * Si alguna falla o está offline, conserva el dataUrl original como respaldo.
 */
export const offloadVbtSnapshotsToStorage = async (snapshots, gymId, recordId) => {
  if (!Array.isArray(snapshots) || snapshots.length === 0) return snapshots;
  const safeGym = String(gymId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeRec = String(recordId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '');

  const processed = await Promise.all(
    snapshots.map(async (snap, idx) => {
      if (!snap || typeof snap !== 'object') return snap;
      const src = snap.dataUrl || snap.imageUrl || snap.url;
      if (!src || typeof src !== 'string' || !src.startsWith('data:image/')) {
        return snap;
      }
      const phase = String(snap.phase || snap.key || idx).replace(/[^a-zA-Z0-9_-]/g, '');
      const path = `gyms/${safeGym}/vbt_snapshots/${safeRec}_${phase}.jpg`;
      const downloadUrl = await uploadDataUrlToStorage(src, path);
      if (downloadUrl) {
        return {
          ...snap,
          dataUrl: downloadUrl,
          imageUrl: downloadUrl,
          storagePath: path
        };
      }
      return snap;
    })
  );

  return processed;
};
