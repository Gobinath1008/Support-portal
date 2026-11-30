import { list } from '@vercel/blob';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { blobs } = await list({ prefix: 'portal/' });
    const files = {};
    for (const blob of blobs) {
      files[blob.pathname] = {
        url: blob.url,
        uploadedAt: blob.uploadedAt,
        size: blob.size,
      };
    }

    res.setHeader('Cache-Control', 'no-store, max-age=0');
    return res.status(200).json({ ok: true, files });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error?.message || 'Failed to load portal data' });
  }
}
