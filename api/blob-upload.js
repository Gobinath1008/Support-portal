import { handleUpload } from '@vercel/blob/client';

const ALLOWED_PATHS = new Set([
  'portal/main-session.json',
  'portal/all-support.json',
  'portal/escalation-wednesday.json',
  'portal/escalation-friday.json',
  'portal/support-review.json',
  'portal/temp-sol-registry.json',
  'portal/reopen-status.json',
  'portal/temp-sol-analysis.json',
  'portal/target-dates.json',
  'portal/support-tat.json',
]);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!ALLOWED_PATHS.has(pathname)) {
          throw new Error(`Unsupported upload path: ${pathname}`);
        }
        return {
          allowedContentTypes: ['application/json'],
          addRandomSuffix: false,
          allowOverwrite: true,
          cacheControlMaxAge: 0,
        };
      },
      onUploadCompleted: async () => {
        // Blobs are stored at deterministic paths with overwrite enabled
      },
    });

    return res.status(200).json(jsonResponse);
  } catch (error) {
    return res.status(400).json({ error: error?.message || 'Blob upload failed' });
  }
}
