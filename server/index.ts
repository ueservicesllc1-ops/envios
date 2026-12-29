import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getProductsFromCollection, getProductStats } from './services/shopifyScraper';
import { getImageFromB2, uploadImageToB2, uploadBufferToB2 } from './services/b2Service';
import { getVisits, recordVisit } from './services/visitService';
import { notificationService } from './services/notificationService';
import { posRouter } from './routes/pos';
import { perfumeAdvisorRouter } from './routes/perfumeAdvisor';
import { sendSaleReceiptEmail } from './services/posEmailService';

const app = express();
const PORT = process.env.RAILWAY_ENVIRONMENT ? (Number(process.env.PORT) || 5000) : (Number(process.env.SERVER_PORT) || 5000);

// Dominios permitidos
const defaultDomains = ['https://web-production-4cbab.up.railway.app', 'http://localhost:3000', 'http://localhost:3001', 'http://localhost:5000', 'http://127.0.0.1:3000', 'http://127.0.0.1:5000', 'http://192.168.1.240:5000', 'http://192.168.1.240:3000', 'https://localhost', 'capacitor://localhost'];
const allowedDomains = [
  ...defaultDomains,
  ...(process.env.ALLOWED_DOMAINS ? process.env.ALLOWED_DOMAINS.split(',').map(d => d.trim()) : [])
];

// Middleware CORS dinámico
app.use(cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (como mobile apps o curl)
    if (!origin) return callback(null, true);

    // Verificar si el origin está en la lista de permitidos
    const isAllowed = allowedDomains.some(domain =>
      origin.includes(domain) || domain === '*'
    );

    if (isAllowed) {
      callback(null, true);
    } else {
      console.warn(`Origin no permitido: ${origin}`);
      callback(null, true); // Permitir de todos modos en desarrollo
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '60mb' }));
app.use(express.urlencoded({ extended: true, limit: '60mb' }));

// Envío de nota de venta / comprobante por email para POS Móvil Web
app.post('/api/pos/send-receipt', async (req, res) => {
  try {
    const data = req.body;
    if (!data || !data.toEmail) {
      return res.status(400).json({ error: 'toEmail es requerido' });
    }
    const result = await sendSaleReceiptEmail({
      ...data,
      date: data.date ? new Date(data.date) : new Date(),
    });
    res.json(result);
  } catch (error: any) {
    console.error('Error enviando nota de venta POS:', error);
    res.status(500).json({ error: error.message || 'Error al enviar comprobante' });
  }
});

// API del Punto de Venta Android (ventas validadas en servidor)
app.use('/api/pos', posRouter);

// API del Asesor de Perfumes (identificación con IA, escaneo, notas, dupes)
app.use('/api/perfumes', perfumeAdvisorRouter);

// Proxy para imágenes de B2 (con CORS)
app.get('/api/b2/image', async (req, res) => {
  try {
    const path = req.query.path as string;

    if (!path) {
      return res.status(400).json({ error: 'Path parameter is required' });
    }

    const imageBuffer = await getImageFromB2(path);

    // Detectar content type
    const contentType = path.endsWith('.webp') ? 'image/webp' :
      path.endsWith('.png') ? 'image/png' :
        'image/jpeg';

    // Headers CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache 1 año

    res.send(imageBuffer);
    } catch (error) {
    console.error('Error proxy B2:', error);
    res.status(500).json({ error: 'Error fetching image' });
  }
});

// Proxy general para imágenes (útil para saltarse CORS de Firebase Storage u otros)
app.get('/api/proxy-image', async (req, res) => {
  try {
    const url = req.query.url as string;
    if (!url) {
      return res.status(400).json({ error: 'URL parameter is required' });
    }

    const axios = require('axios');
    const response = await axios.get(url, { responseType: 'arraybuffer' });

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', response.headers['content-type'] || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache 1 año

    const buffer = Buffer.from(response.data);

    res.send(buffer);
  } catch (error) {
    console.error('Error in proxy-image:', error);
    res.status(500).json({ error: 'Failed to proxy image' });
  }
});

// Subida genérica de archivos (imágenes, comprobantes, banners, videos) directo a Backblaze B2
app.post('/api/b2/upload', async (req, res) => {
  try {
    const { dataBase64, folder = 'uploads', fileName = 'file', contentType: reqContentType } = req.body || {};
    if (!dataBase64 || typeof dataBase64 !== 'string') {
      return res.status(400).json({ error: 'Missing required parameter: dataBase64' });
    }

    const match = /^data:([^;]+);base64,(.+)$/.exec(dataBase64);
    const contentType = reqContentType || (match ? match[1] : 'application/octet-stream');
    const rawBase64 = match ? match[2] : dataBase64;
    const buffer = Buffer.from(rawBase64, 'base64');

    if (buffer.length < 50) {
      return res.status(400).json({ error: 'Archivo vacío o inválido' });
    }

    const safeFolder = String(folder)
      .split('/')
      .map((seg) => seg.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60))
      .filter(Boolean)
      .join('/') || 'uploads';

    const cleanName = String(fileName)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 100);

    const hasExt = /\.[a-zA-Z0-9]{2,5}$/.test(cleanName);
    const inferredExt = contentType.includes('png')
      ? '.png'
      : contentType.includes('webp')
      ? '.webp'
      : contentType.includes('gif')
      ? '.gif'
      : contentType.includes('pdf')
      ? '.pdf'
      : contentType.includes('mp4')
      ? '.mp4'
      : contentType.includes('webm')
      ? '.webm'
      : '.jpg';

    const finalName = hasExt ? cleanName : `${cleanName}${inferredExt}`;
    const key = `${safeFolder}/${Date.now()}_${finalName}`;

    const result = await uploadBufferToB2(buffer, key, contentType);
    res.json({ success: true, url: result.url, path: result.path, size: result.size });
  } catch (error: any) {
    console.error('Error uploading file to B2:', error);
    res.status(500).json({ error: error.message || 'Error al subir archivo a Backblaze B2' });
  }
});

// Foto de evidencia al recibir mercadería manualmente en tienda -> B2
app.post('/api/b2/upload-receipt-photo', async (req, res) => {
  try {
    const { imageBase64, receiptNumber, productId } = req.body || {};
    if (!imageBase64 || !receiptNumber) {
      return res.status(400).json({ error: 'Missing required parameters: imageBase64, receiptNumber' });
    }
    const match = /^data:(image\/[a-zA-Z+]+);base64,(.+)$/.exec(imageBase64);
    const contentType = match ? match[1] : 'image/jpeg';
    const buffer = Buffer.from(match ? match[2] : imageBase64, 'base64');
    if (buffer.length < 100) return res.status(400).json({ error: 'Imagen inválida' });
    const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
    const safe = (s: string) => String(s).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60);
    const key = `recepciones/${safe(receiptNumber)}/${safe(productId || 'item')}-${Date.now()}.${ext}`;
    const result = await uploadBufferToB2(buffer, key, contentType);
    res.json({ success: true, url: result.url, path: result.path });
  } catch (error: any) {
    console.error('Error uploading receipt photo:', error);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint para subir imagen desde URL a B2
app.post('/api/b2/upload-from-url', async (req, res) => {
  try {
    const { url, brand, name } = req.body;

    if (!url || !brand || !name) {
      return res.status(400).json({ error: 'Missing required parameters: url, brand, name' });
    }

    // Usar la función existente de b2Service que ya fue importada vía './services/b2Service'
    // Necesito asegurarme que uploadImageToB2 esté importada. 
    // Mirando arriba, solo getImageFromB2 está importada. Debo actualizar los imports.
    // Como no puedo cambiar los imports en este bloque, usaré un truco:
    // Voy a importar dinámicamente o asumir que el siguiente paso arreglará los imports.
    // Mejor, actualizaré los imports PRIMERO en otro replace_file_content, o lo haré todo en uno si el usuario me deja.
    // Pero replace_file_content es para un bloque contiguo.
    // Actualizaré este endpoint asumiendo que tengo la función, y luego actualizaré los imports.
    // Espera, TS se quejará si no importo.
    // Mejor update imports + endpoint en un solo bloque si están cerca?
    // Imports están en línea 4. Endpoint nuevo irá en línea 41. Están lejos.
    // Usar multi_replace_file_content.

    const uploadResult = await uploadImageToB2(url, brand, name);
    res.json({ success: true, url: uploadResult.url });
  } catch (error: any) {
    console.error('Error uploading image:', error);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint para obtener productos de Shopify
app.post('/api/shopify/import', async (req, res) => {
  try {
    const { collection = 'all', uploadImages = false } = req.body;

    console.log(`Iniciando importación de productos desde Shopify...`);
    console.log(`Colección: ${collection}, Subir imágenes: ${uploadImages}`);

    const perfumes = await getProductsFromCollection(collection, uploadImages);

    res.json({
      success: true,
      count: perfumes.length,
      perfumes: perfumes,
    });
  } catch (error: any) {
    console.error('Error en importación:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error al importar productos',
    });
  }
});

// Endpoint para obtener estadísticas
app.get('/api/shopify/stats', async (req, res) => {
  try {
    const stats = await getProductStats();
    res.json(stats);
  } catch (error: any) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error al obtener estadísticas',
    });
  }
});


// Endpoint para el contador de visitas
app.get('/api/visits', (req, res) => {
  res.json({ count: getVisits() });
});

app.post('/api/visits', (req, res) => {
  // Obtener IP real considerando proxies (Railway, Nginx, etc)
  const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
  // En caso de múltiples IPs en x-forwarded-for, tomar la primera
  const cleanIp = ip.split(',')[0].trim();

  const count = recordVisit(cleanIp);
  res.json({ count });
});

// Endpoint para enviar notificaciones push
app.post('/api/notifications/send', async (req, res) => {
  try {
    const { tokens, title, body, data } = req.body;

    if (!tokens || !title || !body) {
      return res.status(400).json({ error: 'Missing required parameters: tokens, title, body' });
    }

    const result = await notificationService.sendPushNotification(tokens, title, body, data);
    res.json(result);
  } catch (error: any) {
    console.error('Error in /api/notifications/send:', error);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint para buscar imágenes y detalles de producto en la web
app.get('/api/search-product-images', async (req, res) => {
  try {
    const q = (req.query.q as string) || '';
    const barcode = (req.query.barcode as string) || '';

    const results: Array<{ url: string; title: string; source: string; thumb?: string }> = [];
    let productInfo: any = null;

    const https = require('https');
    const fetchHelper = (url: string, headers: any = {}) => {
      return new Promise<string>((resolve) => {
        https.get(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            ...headers
          }
        }, (resp: any) => {
          let data = '';
          resp.on('data', (chunk: any) => data += chunk);
          resp.on('end', () => resolve(data));
        }).on('error', () => resolve(''));
      });
    };

    // 1. Si hay código de barras, consultar UPCitemdb
    if (barcode) {
      try {
        const upcData = await fetchHelper(`https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(barcode)}`);
        if (upcData) {
          const parsed = JSON.parse(upcData);
          if (parsed.items && parsed.items.length > 0) {
            const item = parsed.items[0];
            productInfo = {
              name: item.title,
              brand: item.brand,
              category: item.category,
              description: item.description
            };
            if (Array.isArray(item.images)) {
              item.images.forEach((imgUrl: string) => {
                if (imgUrl && !results.some(r => r.url === imgUrl)) {
                  results.push({
                    url: imgUrl,
                    title: item.title || 'Foto de producto',
                    source: 'UPC Database',
                    thumb: imgUrl
                  });
                }
              });
            }
          }
        }
      } catch (err) {
        console.warn('Error fetching UPCitemdb in backend:', err);
      }
    }

    // 2. Buscar en Bing Images (por nombre, por título del UPC, o por el código de barras como último recurso)
    const searchTerm = q || productInfo?.name || barcode;
    if (searchTerm) {
      const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"');
      const terms = [searchTerm];
      // Si el nombre es corto/ambiguo, ampliar con la marca del UPC
      if (q && productInfo?.brand && !q.toLowerCase().includes(String(productInfo.brand).toLowerCase())) {
        terms.unshift(`${productInfo.brand} ${q}`);
      }
      for (const term of terms) {
        if (results.length >= 18) break;
        try {
          const bingHtml = await fetchHelper(`https://www.bing.com/images/search?q=${encodeURIComponent(term + ' product')}&form=HDRSC2&first=1&qft=+filterui:photo-photo`);
          if (!bingHtml) continue;
          const regex = /murl&quot;:&quot;(https?:\/\/.+?)&quot;(?:(?:(?!murl).)*?turl&quot;:&quot;(https?:\/\/.+?)&quot;)?/g;
          let match;
          let count = 0;
          while ((match = regex.exec(bingHtml)) !== null && count < 15) {
            const imgUrl = decode(match[1]);
            const thumb = match[2] ? decode(match[2]) : imgUrl;
            if (imgUrl && imgUrl.length < 500 && !results.some(r => r.url === imgUrl)) {
              results.push({
                url: imgUrl,
                title: term,
                source: 'Búsqueda Web',
                thumb
              });
              count++;
            }
          }
        } catch (err) {
          console.warn('Error fetching Bing images in backend:', err);
        }
      }
    }

    res.json({
      success: true,
      images: results,
      productInfo
    });
  } catch (error: any) {
    console.error('Error in /api/search-product-images:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Servir la aplicación web PWA de Asesores de Perfumes (/catalogoasesor)
const path = require('path');
const catalogoPath = path.join(__dirname, '../catalogo-asesor/out');

// Servir assets de _next tanto en raíz como con prefijo
app.use('/_next', express.static(path.join(catalogoPath, '_next')));
app.use('/catalogoasesor/_next', express.static(path.join(catalogoPath, '_next')));

// Servir estáticos con soporte de Service Worker y WebManifest
app.use('/catalogoasesor', express.static(catalogoPath, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.webmanifest') || filePath.endsWith('manifest.json')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    }
    if (filePath.endsWith('sw.js')) {
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

// Accesos directos a PWA manifest, service worker e iconos
app.get('/catalogoasesor/manifest.json', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.sendFile(path.join(catalogoPath, 'manifest.json'));
});
app.get('/catalogoasesor/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(catalogoPath, 'sw.js'));
});
app.get('/manifest.json', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.sendFile(path.join(catalogoPath, 'manifest.json'));
});
app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(catalogoPath, 'sw.js'));
});

// Rutas de la PWA de Asesores
app.get('/catalogoasesor', (req, res) => {
  res.sendFile(path.join(catalogoPath, 'index.html'));
});
app.get('/catalogoasesor/*', (req, res) => {
  res.sendFile(path.join(catalogoPath, 'index.html'));
});

// ---------------------------------------------------------------------------
// Servir la aplicación web PWA de Punto de Venta (/puntodeventa)
// ---------------------------------------------------------------------------
const posPath = path.join(__dirname, '../puntodeventa/out');

app.use('/puntodeventa/_next', express.static(path.join(posPath, '_next')));
app.use('/_next', express.static(path.join(posPath, '_next')));

app.use('/puntodeventa', express.static(posPath, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.webmanifest') || filePath.endsWith('manifest.json')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    }
    if (filePath.endsWith('sw.js')) {
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

app.get('/puntodeventa/manifest.json', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.sendFile(path.join(posPath, 'manifest.json'));
});
app.get('/puntodeventa/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(posPath, 'sw.js'));
});
app.get('/puntodeventa/logo_falconi.png', (req, res) => {
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(posPath, 'logo_falconi.png'));
});
app.get('/logo_falconi.png', (req, res) => {
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(posPath, 'logo_falconi.png'));
});

app.get('/puntodeventa', (req, res) => {
  res.sendFile(path.join(posPath, 'index.html'));
});
app.get('/puntodeventa/*', (req, res) => {
  res.sendFile(path.join(posPath, 'index.html'));
});

// Alias amigables
app.get('/pos', (req, res) => res.redirect('/puntodeventa'));
app.get('/punto-de-venta', (req, res) => res.redirect('/puntodeventa'));

// Servir archivos estáticos de React (build)
const fs = require('fs');
const buildPath = path.join(__dirname, '../build');

if (fs.existsSync(buildPath)) {
  // Servir estáticos de React (/static/js, /static/css, logos, favicon, etc.)
  app.use(express.static(buildPath));

  // SPA fallback para rutas web (dashboard, inventario, etc.) preservando APIs y subapps
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path.startsWith('/puntodeventa') ||
      req.path.startsWith('/catalogoasesor') ||
      req.path === '/health'
    ) {
      return next();
    }
    res.sendFile(path.join(buildPath, 'index.html'));
  });
} else {
  // Fallback si no existe la carpeta build
  app.get('/', (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html lang="es">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Falcon Express / Envíos Server</title>
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0b1120; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box;">
          <div style="background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 32px; max-width: 480px; width: 100%; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5);">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
              <div style="width: 12px; height: 12px; border-radius: 50%; background: #22c55e;"></div>
              <h2 style="margin: 0; font-size: 20px; color: #38bdf8;">Servidor Envíos Activo</h2>
            </div>
            <p style="color: #94a3b8; font-size: 14px; margin: 0 0 24px 0; line-height: 1.5;">El servidor backend está operativo en los puertos configurados.</p>
            <div style="display: flex; flex-direction: column; gap: 10px;">
              <a href="/puntodeventa" style="display: block; padding: 12px 16px; background: #0284c7; color: white; border-radius: 10px; text-decoration: none; font-weight: 600; text-align: center;">📱 Punto de Venta (POS)</a>
              <a href="/catalogoasesor" style="display: block; padding: 12px 16px; background: #334155; color: #f8fafc; border-radius: 10px; text-decoration: none; font-weight: 600; text-align: center;">🧴 Catálogo Asesores</a>
              <a href="/health" style="display: block; padding: 10px 16px; color: #94a3b8; text-decoration: none; font-size: 13px; text-align: center;">🩺 Health Check</a>
            </div>
          </div>
        </body>
      </html>
    `);
  });
}

const mainServer = app.listen(PORT, () => {
  console.log(`🚀 Servidor principal corriendo en puerto ${PORT}`);
  console.log(`📸 Proxy de imágenes: http://localhost:${PORT}/api/b2/image`);
  console.log(`🛍️  Importación: http://localhost:${PORT}/api/shopify/import`);
  console.log(`📱 Punto de Venta: http://localhost:${PORT}/puntodeventa`);
  console.log(`🧴 Catálogo Asesores: http://localhost:${PORT}/catalogoasesor`);
  if (process.env.NODE_ENV === 'production') {
    console.log(`🌐 Frontend React servido desde /build`);
  }
});

// En desarrollo local, mantener backend únicamente en PORT (5000) para no competir con el dev server de React en 3000
if (false && !process.env.RAILWAY_ENVIRONMENT && PORT !== 3000) {
  try {
    const secondaryPort = 3000;
    const secondaryServer = app.listen(secondaryPort, () => {
      console.log(`🌐 Servidor secundario también activo en puerto ${secondaryPort} (http://localhost:${secondaryPort}/puntodeventa)`);
    });
    secondaryServer.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`ℹ️ Puerto ${secondaryPort} en uso por frontend React o dev server, backend activo en puerto ${PORT}`);
      } else {
        console.warn(`Aviso puerto ${secondaryPort}:`, err.message);
      }
    });
  } catch (err) {
    // ignorar error en puerto secundario
  }
}

// Manejadores globales para evitar caídas imprevistas del proceso
process.on('uncaughtException', (err) => {
  console.error('❌ Excepción no capturada en el servidor:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Promesa rechazada no manejada:', reason);
});





