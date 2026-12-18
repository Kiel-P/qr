const RADIO_STATIONS = [
    {
        id: 'genfm',
        name: 'Gen FM Jakarta',
        subtitle: '98.7 FM • Hits & Pop • HLS',
        type: 'hls',
        url: 'http://103.246.184.62:1935/noice_genfm/genfm/playlist.m3u8'
    },
    {
        id: 'iswara',
        name: 'iSwara Jakarta',
        subtitle: '101.4 FM • Lagu Indonesia',
        type: 'audio',
        url: 'https://stream.radiojar.com/4ywdgup3bnzuv'
    },
    {
        id: 'trirama',
        name: 'Radio Trirama Lampung',
        subtitle: '93.1 FM • Lampung',
        type: 'audio',
        url: 'http://i.klikhost.net:8706/;'
    },
    {
        id: 'gensby',
        name: 'Gen FM Surabaya',
        subtitle: '103.1 FM • Hits & Pop • HLS',
        type: 'hls',
        url: 'http://103.246.184.62:1935/noice_genfmsby/gensbyic.stream/playlist.m3u8'
    }
];

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Range'
};

function getStation(id) {
    if (!id) return RADIO_STATIONS[0];
    const key = String(id).trim().toLowerCase();
    return RADIO_STATIONS.find((s) => s.id.toLowerCase() === key) || null;
}

function rewritePlaylist(text, baseUrl, stationId) {
    const stParam = encodeURIComponent(stationId);
    return text.split(/\r?\n/).map((rawLine) => {
        const line = rawLine.trim();
        if (!line) return rawLine;

        const toProxy = (uri) => {
            const abs = new URL(uri, baseUrl).href;
            if (/\.m3u8(\?|$)/i.test(abs)) {
                return `/api/radio/hls.m3u8?station=${stParam}&src=${encodeURIComponent(abs)}`;
            }
            return `/api/radio/seg?src=${encodeURIComponent(abs)}`;
        };

        if (line.startsWith('#')) {
            return rawLine.replace(/URI="([^"]+)"/gi, (m, uri) => {
                try { return `URI="${toProxy(uri)}"`; } catch { return m; }
            });
        }
        try { return toProxy(line); } catch { return rawLine; }
    }).join('\n');
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        if (url.pathname.startsWith('/api/radio/')) {
            if (request.method === 'OPTIONS') {
                return new Response(null, { status: 204, headers: CORS_HEADERS });
            }

            const route = url.pathname.slice('/api/radio/'.length);

            // 1. Daftar Stasiun
            if (route === 'stations') {
                return new Response(JSON.stringify({
                    success: true,
                    stations: RADIO_STATIONS.map(({ id, name, subtitle, type }) => ({
                        id, name, subtitle, type
                    }))
                }), {
                    headers: {
                        'Content-Type': 'application/json; charset=utf-8',
                        'Cache-Control': 'no-store',
                        ...CORS_HEADERS
                    }
                });
            }

            // 2. Proxy Playlist HLS (.m3u8)
            if (route === 'hls.m3u8') {
                const station = getStation(url.searchParams.get('station'));
                if (!station || station.type !== 'hls') {
                    return new Response('Stasiun HLS tidak ditemukan', { status: 404, headers: CORS_HEADERS });
                }

                const srcParam = url.searchParams.get('src');
                const targetUrl = srcParam ? srcParam : station.url;

                try {
                    const upstream = await fetch(targetUrl, {
                        headers: { 'User-Agent': 'Mozilla/5.0' }
                    });
                    if (!upstream.ok) {
                        return new Response(`Playlist HTTP ${upstream.status}`, { status: 502, headers: CORS_HEADERS });
                    }
                    const body = await upstream.text();
                    const rewritten = rewritePlaylist(body, upstream.url || targetUrl, station.id);
                    return new Response(rewritten, {
                        headers: {
                            'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8',
                            'Cache-Control': 'no-store',
                            ...CORS_HEADERS
                        }
                    });
                } catch (err) {
                    return new Response(`Gagal ambil playlist: ${err.message}`, { status: 502, headers: CORS_HEADERS });
                }
            }

            // 3. Proxy Segmen Audio HLS (.aac / .ts)
            if (route === 'seg') {
                const srcParam = url.searchParams.get('src');
                if (!srcParam) {
                    return new Response('Parameter src kosong', { status: 400, headers: CORS_HEADERS });
                }

                try {
                    const upstream = await fetch(srcParam, {
                        headers: { 'User-Agent': 'Mozilla/5.0' }
                    });
                    if (!upstream.ok) {
                        return new Response(`Segmen HTTP ${upstream.status}`, { status: 502, headers: CORS_HEADERS });
                    }
                    return new Response(upstream.body, {
                        headers: {
                            'Content-Type': upstream.headers.get('content-type') || 'audio/aac',
                            'Cache-Control': 'no-store',
                            ...CORS_HEADERS
                        }
                    });
                } catch (err) {
                    return new Response(`Gagal ambil segmen: ${err.message}`, { status: 502, headers: CORS_HEADERS });
                }
            }

            // 4. Proxy Live Audio Langsung (MP3 / AAC / Radiojar)
            if (route === 'stream') {
                const station = getStation(url.searchParams.get('station'));
                if (!station || station.type !== 'audio') {
                    return new Response('Stasiun audio tidak ditemukan', { status: 404, headers: CORS_HEADERS });
                }

                try {
                    const upstream = await fetch(station.url, {
                        headers: { 'User-Agent': 'Mozilla/5.0', 'Icy-MetaData': '0' }
                    });
                    if (!upstream.ok) {
                        return new Response(`Stream HTTP ${upstream.status}`, { status: 502, headers: CORS_HEADERS });
                    }
                    return new Response(upstream.body, {
                        headers: {
                            'Content-Type': upstream.headers.get('content-type') || 'audio/mpeg',
                            'Cache-Control': 'no-store',
                            ...CORS_HEADERS
                        }
                    });
                } catch (err) {
                    return new Response(`Gagal konek stream: ${err.message}`, { status: 502, headers: CORS_HEADERS });
                }
            }

            return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
        }

        // Selain /api/radio/*, sajikan file statis (index.html, style.css, script.js, qrkk.png)
        return env.ASSETS.fetch(request);
    }
};
