export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  const backendUrl = process.env.BACKEND_URL;
  if (!backendUrl) {
    return res.status(500).json({ message: 'BACKEND_URL environment variable is not configured' });
  }

  const incomingUrl = new URL(req.url, 'http://localhost');
  const originalPath = incomingUrl.searchParams.get('__path') || incomingUrl.pathname;
  incomingUrl.searchParams.delete('__path');

  const targetUrl = new URL(originalPath, backendUrl);
  targetUrl.search = incomingUrl.searchParams.toString();

  const headers = { ...req.headers };
  delete headers.host;

  let body;
  if (!['GET', 'HEAD'].includes(req.method)) {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks);
  }

  try {
    const upstream = await fetch(targetUrl.toString(), {
      method: req.method,
      headers,
      body,
    });

    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      if (!['content-encoding', 'transfer-encoding', 'connection'].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });

    const buffer = Buffer.from(await upstream.arrayBuffer());
    return res.send(buffer);
  } catch (err) {
    return res.status(502).json({ message: 'Bad Gateway: unable to reach backend', error: err.message });
  }
}
