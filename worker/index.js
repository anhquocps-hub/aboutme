// Worker chỉ chạy cho file .mp4 (xem run_worker_first trong wrangler.jsonc).
// Static assets của Cloudflare luôn trả cả file (200) cho yêu cầu Range,
// nhưng Safari chỉ phát video khi máy chủ trả từng đoạn (206 Partial Content).
export default {
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(new Request(request.url, { method: 'GET' }));
    const headers = new Headers(res.headers);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Cache-Control', 'public, max-age=86400');
    const range = request.headers.get('Range');
    if (res.status !== 200 || !range) {
      return new Response(request.method === 'HEAD' ? null : res.body, { status: res.status, headers });
    }

    const buf = await res.arrayBuffer();
    const size = buf.byteLength;
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    let start, end;
    if (m && m[1] === '' && m[2] !== '') { start = Math.max(0, size - Number(m[2])); end = size - 1; } // bytes=-500
    else if (m && m[1] !== '') { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
    if (start === undefined || start > end || start >= size) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    }

    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(request.method === 'HEAD' ? null : buf.slice(start, end + 1), { status: 206, headers });
  },
};
