import { getApiUrl } from '../config/api.config';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

/**
 * Sube un archivo (imagen, comprobante, banner o video) al bucket de Backblaze B2
 * mediante el endpoint del backend `/api/b2/upload` y devuelve su URL pública.
 */
export async function uploadFileToB2(
  file: File,
  folder: string = 'uploads',
  onProgress?: (percent: number) => void
): Promise<string> {
  const dataBase64 = await readFileAsDataUrl(file);
  const endpoint = getApiUrl('/api/b2/upload');
  const payload = JSON.stringify({
    dataBase64,
    folder,
    fileName: file.name || 'archivo',
    contentType: file.type || 'application/octet-stream',
  });

  if (onProgress) {
    return new Promise<string>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint, true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };
      xhr.onload = () => {
        try {
          const res = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && res.url) {
            onProgress(100);
            resolve(res.url);
          } else {
            reject(new Error(res.error || `Error HTTP ${xhr.status} subiendo a B2`));
          }
        } catch {
          reject(new Error(`Error HTTP ${xhr.status} subiendo a B2`));
        }
      };
      xhr.onerror = () => reject(new Error('Error de red al subir archivo a Backblaze B2'));
      xhr.send(payload);
    });
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.url) {
    throw new Error(data.error || `Error HTTP ${response.status} al subir archivo a B2`);
  }

  return data.url;
}
