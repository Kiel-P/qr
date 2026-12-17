// --- SCRIPT TOGGLE TEMA (DARK/LIGHT MODE) ---
const themeToggleBtn = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');

if (localStorage.getItem('theme') === 'dark') {
    document.body.classList.add('dark-mode');
    themeIcon.textContent = '☀️';
}

themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    
    if (document.body.classList.contains('dark-mode')) {
        themeIcon.textContent = '☀️';
        localStorage.setItem('theme', 'dark');
    } else {
        themeIcon.textContent = '🌙';
        localStorage.setItem('theme', 'light');
    }
});

// --- FUNGSI NOTIFIKASI TOAST KUSTOM ---
let toastTimer;

function showToast(message) {
    const toast = document.getElementById('toast-notification');
    const toastMsg = document.getElementById('toast-message');
    
    clearTimeout(toastTimer);
    toastMsg.innerHTML = message;
    toast.classList.add('toast-show');

    toastTimer = setTimeout(() => {
        toast.classList.remove('toast-show');
    }, 3500);
}

// --- SCRIPT TANGGAL & JAM REAL-TIME (WIB / UTC+7) ---
const HARI_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function padZero(num) {
    return num < 10 ? "0" + num : String(num);
}

function updateClock() {
    const now = new Date();
    // Konversi akurat ke WIB (UTC+7) di semua zona waktu & browser lama
    const wib = new Date(now.getTime() + (now.getTimezoneOffset() + 420) * 60000);

    const tanggalText = `${HARI_ID[wib.getDay()]}, ${padZero(wib.getDate())} ${BULAN_ID[wib.getMonth()]} ${wib.getFullYear()}`;
    const jamText = `${padZero(wib.getHours())}:${padZero(wib.getMinutes())}:${padZero(wib.getSeconds())} WIB`;

    const dateEl = document.getElementById('live-date');
    const timeEl = document.getElementById('live-time');

    if (dateEl) dateEl.textContent = tanggalText;
    if (timeEl) timeEl.textContent = jamText;
}

updateClock();
setInterval(updateClock, 1000);

// --- SCRIPT RADIO FM (SINKRON DENGAN PROXY bot.js) ---
// Biarkan kosong '' jika halaman ini satu server dengan bot.js.
// Jika halaman pembayaran beda domain dari bot.js, isi URL Tunnel bot.js,
// contoh: 'https://mail.kiheo.biz.id' (lalu tambahkan header CORS di bot.js).
const RADIO_API_BASE = '';
const normalizedApiBase = RADIO_API_BASE.trim().replace(/\/+$/, '');

// Daftar stasiun default (sama persis dengan RADIO_STATIONS di bot.js)
const DEFAULT_STATIONS = [
    {
        id: 'genfm',
        name: 'Gen FM 98.7',
        subtitle: 'Hits & Pop • HLS',
        type: 'hls',
        url: 'http://103.246.184.62:1935/noice_genfm/genfm/playlist.m3u8'
    },
    {
        id: 'iswara',
        name: 'iSwara Jakarta',
        subtitle: '101.4 FM • Lagu Indonesia',
        type: 'audio',
        url: 'https://stream.radiojar.com/4ywdgup3bnzuv'
    }
];

const radioBox = document.getElementById('radio-box');
const radioAudio = document.getElementById('radio-audio');
const radioStatusDot = document.getElementById('radio-status-dot');
const radioModeTag = document.getElementById('radio-mode-tag');
const radioStatusText = document.getElementById('radio-status-text');
const radioStationName = document.getElementById('radio-station-name');
const radioStationSubtitle = document.getElementById('radio-station-subtitle');
const radioSelect = document.getElementById('radio-select');
const radioPrevBtn = document.getElementById('radio-prev');
const radioToggleBtn = document.getElementById('radio-toggle');
const radioNextBtn = document.getElementById('radio-next');
const radioVolumeSlider = document.getElementById('radio-volume');
const radioVolumeLabel = document.getElementById('radio-volume-label');

let stations = DEFAULT_STATIONS.slice();
let currentStationIndex = 0;
let isUserPlaying = false;
let radioApiAvailable = false;
let hlsInstance = null;
let playSessionId = 0;

function renderStationOptions() {
    if (!radioSelect) return;
    radioSelect.innerHTML = '';
    stations.forEach((station, idx) => {
        const option = document.createElement('option');
        option.value = idx;
        option.textContent = station.name;
        radioSelect.appendChild(option);
    });
    if (currentStationIndex >= stations.length) {
        currentStationIndex = 0;
    }
    radioSelect.value = currentStationIndex;
}

function updateStationDisplay() {
    const station = stations[currentStationIndex];
    if (!station) return;
    radioStationName.textContent = station.name;
    radioStationSubtitle.textContent = station.subtitle || (station.type === 'hls' ? 'Live • HLS' : 'Live • Audio');
    radioSelect.value = currentStationIndex;
    radioModeTag.textContent = radioApiAvailable ? 'PROXY' : 'DIRECT';
}

function updateRadioUI(state) {
    radioStatusDot.className = 'dot';
    radioBox.classList.remove('is-playing');
    radioToggleBtn.classList.remove('is-playing', 'is-loading');

    if (state === 'playing') {
        radioStatusDot.classList.add('dot-green');
        radioStatusText.textContent = 'LIVE';
        radioBox.classList.add('is-playing');
        radioToggleBtn.classList.add('is-playing');
        radioToggleBtn.innerHTML = '<span class="pause-bars" aria-hidden="true"><span></span><span></span></span> PAUSE';
    } else if (state === 'loading') {
        radioStatusDot.classList.add('dot-yellow');
        radioStatusText.textContent = 'MEMUAT';
        radioToggleBtn.classList.add('is-loading');
        radioToggleBtn.textContent = '⏳ MEMUAT...';
    } else if (state === 'error') {
        radioStatusDot.classList.add('dot-red');
        radioStatusText.textContent = 'ERROR';
        radioToggleBtn.textContent = '▶ COBA LAGI';
    } else {
        radioStatusDot.classList.add('dot-off');
        radioStatusText.textContent = 'OFFLINE';
        radioToggleBtn.textContent = '▶ PLAY';
    }
}

function destroyHls() {
    if (hlsInstance) {
        try {
            hlsInstance.destroy();
        } catch (err) {
            console.error('Gagal destroy HLS:', err);
        }
        hlsInstance = null;
    }
}

async function detectRadioProxy() {
    if (window.location.protocol === 'file:' && !normalizedApiBase) {
        radioApiAvailable = false;
        updateStationDisplay();
        return;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;

    try {
        const res = await fetch(`${normalizedApiBase}/api/radio/stations`, {
            cache: 'no-store',
            signal: controller ? controller.signal : undefined
        });
        if (!res.ok) return;

        const data = await res.json();
        if (data && data.success && Array.isArray(data.stations) && data.stations.length > 0) {
            radioApiAvailable = true;
            const currentId = stations[currentStationIndex] ? stations[currentStationIndex].id : '';
            stations = data.stations.map((st) => {
                const localMatch = DEFAULT_STATIONS.find(
                    (d) => d.id.toLowerCase() === String(st.id || '').toLowerCase()
                );
                return {
                    id: st.id,
                    name: st.name || (localMatch ? localMatch.name : st.id),
                    subtitle: st.subtitle || (localMatch ? localMatch.subtitle : ''),
                    type: st.type || (localMatch ? localMatch.type : 'audio'),
                    url: localMatch ? localMatch.url : ''
                };
            });
            const foundIdx = stations.findIndex((s) => s.id === currentId);
            currentStationIndex = foundIdx >= 0 ? foundIdx : 0;
            renderStationOptions();
            updateStationDisplay();
        }
    } catch (err) {
        radioApiAvailable = false;
        updateStationDisplay();
    } finally {
        if (timer) clearTimeout(timer);
    }
}

function getStreamSource(station) {
    if (radioApiAvailable) {
        const encodedId = encodeURIComponent(station.id);
        if (station.type === 'hls') {
            return { url: `${normalizedApiBase}/api/radio/hls.m3u8?station=${encodedId}`, viaProxy: true };
        }
        return { url: `${normalizedApiBase}/api/radio/stream?station=${encodedId}`, viaProxy: true };
    }
    return { url: station.url || '', viaProxy: false };
}

function resetMediaElement() {
    destroyHls();
    radioAudio.pause();
    radioAudio.removeAttribute('src');
    radioAudio.load();
}

function failPlayback(sessionId, message) {
    if (sessionId !== playSessionId) return;
    isUserPlaying = false;
    resetMediaElement();
    updateRadioUI('error');
    if (message) showToast(message);
}

function playRadio() {
    const station = stations[currentStationIndex];
    if (!station) return;

    const mySession = ++playSessionId;
    resetMediaElement();
    isUserPlaying = true;
    updateRadioUI('loading');

    const source = getStreamSource(station);
    if (!source.url) {
        failPlayback(mySession, `URL stream untuk <b>${station.name}</b> belum tersedia.`);
        return;
    }

    // Jika halaman HTTPS mencoba memutar Gen FM HTTP langsung tanpa proxy bot.js
    if (!source.viaProxy && window.location.protocol === 'https:' && /^http:\/\//i.test(source.url)) {
        failPlayback(
            mySession,
            `<b>${station.name}</b> memakai HTTP & HLS sehingga butuh proxy <b>bot.js</b>.<br><br>Isi <b>RADIO_API_BASE</b> di <b>script.js</b> atau pilih <b>iSwara Jakarta</b>.`
        );
        return;
    }

    radioAudio.volume = parseInt(radioVolumeSlider.value, 10) / 100;

    if (station.type === 'hls') {
        if (typeof Hls !== 'undefined' && Hls.isSupported()) {
            let networkRetried = false;
            let mediaRetried = false;

            hlsInstance = new Hls({
                enableWorker: true,
                lowLatencyMode: true
            });

            hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
                if (mySession !== playSessionId || !isUserPlaying) return;
                const p = radioAudio.play();
                if (p !== undefined) {
                    p.catch((err) => {
                        console.error('Gagal play HLS:', err);
                        failPlayback(mySession, `Gagal memutar <b>${station.name}</b>.<br>Ketuk tombol Play kembali.`);
                    });
                }
            });

            hlsInstance.on(Hls.Events.ERROR, (_event, data) => {
                if (mySession !== playSessionId || !isUserPlaying || !data || !data.fatal) return;

                if (data.type === Hls.ErrorTypes.NETWORK_ERROR && !networkRetried) {
                    networkRetried = true;
                    hlsInstance.startLoad();
                    return;
                }
                if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !mediaRetried) {
                    mediaRetried = true;
                    hlsInstance.recoverMediaError();
                    return;
                }
                failPlayback(mySession, `Stream <b>${station.name}</b> tidak dapat dimuat.<br>Pastikan proxy <b>bot.js</b> aktif atau coba <b>iSwara Jakarta</b>.`);
            });

            hlsInstance.loadSource(source.url);
            hlsInstance.attachMedia(radioAudio);
            return;
        }

        if (radioAudio.canPlayType('application/vnd.apple.mpegurl')) {
            radioAudio.src = source.url;
            radioAudio.load();
            const p = radioAudio.play();
            if (p !== undefined) {
                p.catch((err) => {
                    console.error('Gagal play native HLS:', err);
                    failPlayback(mySession, `Gagal memutar <b>${station.name}</b> di browser ini.`);
                });
            }
            return;
        }

        failPlayback(mySession, `Browser ini tidak mendukung HLS (.m3u8).<br>Silakan pindah ke <b>iSwara Jakarta</b>.`);
        return;
    }

    // Mode audio stream langsung (AAC / MP3 / Radiojar)
    radioAudio.src = source.url;
    radioAudio.load();
    const playPromise = radioAudio.play();
    if (playPromise !== undefined) {
        playPromise.catch((err) => {
            console.error('Gagal memutar radio audio:', err);
            failPlayback(mySession, `Gagal memutar <b>${station.name}</b>.<br>Pastikan koneksi internet aktif.`);
        });
    }
}

function stopRadio() {
    playSessionId++;
    isUserPlaying = false;
    resetMediaElement();
    updateRadioUI('idle');
}

function switchStation(index) {
    currentStationIndex = (index + stations.length) % stations.length;
    updateStationDisplay();
    if (isUserPlaying) {
        playRadio();
    }
}

function initRadio() {
    if (!radioSelect || !radioAudio) return;

    renderStationOptions();

    const savedVolume = localStorage.getItem('radioVolume');
    const parsedVol = parseInt(savedVolume, 10);
    const initialVol = (!isNaN(parsedVol) && parsedVol >= 0 && parsedVol <= 100) ? parsedVol : 80;
    radioVolumeSlider.value = initialVol;
    radioVolumeLabel.textContent = `${initialVol}%`;
    radioAudio.volume = initialVol / 100;

    updateStationDisplay();
    updateRadioUI('idle');
    detectRadioProxy();
}

radioToggleBtn.addEventListener('click', () => {
    if (isUserPlaying) {
        stopRadio();
    } else {
        playRadio();
    }
});

radioPrevBtn.addEventListener('click', () => switchStation(currentStationIndex - 1));
radioNextBtn.addEventListener('click', () => switchStation(currentStationIndex + 1));
radioSelect.addEventListener('change', (e) => switchStation(parseInt(e.target.value, 10)));

radioVolumeSlider.addEventListener('input', (e) => {
    const vol = parseInt(e.target.value, 10);
    radioAudio.volume = vol / 100;
    radioVolumeLabel.textContent = `${vol}%`;
    localStorage.setItem('radioVolume', vol);
});

radioAudio.addEventListener('playing', () => {
    if (isUserPlaying) updateRadioUI('playing');
});

radioAudio.addEventListener('waiting', () => {
    if (isUserPlaying) updateRadioUI('loading');
});

radioAudio.addEventListener('error', () => {
    if (isUserPlaying && radioAudio.getAttribute('src')) {
        const station = stations[currentStationIndex];
        failPlayback(playSessionId, `Koneksi stream <b>${station ? station.name : 'radio'}</b> terputus.`);
    }
});

initRadio();

// --- FUNGSI COPY CADANGAN UNTUK BROWSER LAMA (Soul Browser, dll) ---
function fallbackCopyTextToClipboard(text) {
    var textArea = document.createElement("textarea");
    textArea.value = text;
    
    // Mencegah scroll layar ke bawah saat elemen dibuat
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    textArea.style.opacity = "0"; 

    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
        var successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        return successful;
    } catch (err) {
        document.body.removeChild(textArea);
        return false;
    }
}

// --- FUNGSI COPY UTAMA ---
function bukaDanSalin(event) {
    event.preventDefault(); 
    const noDana = "083170500002";
    const successMsg = `Nomor DANA <b>${noDana}</b> berhasil disalin!<br><br>Silakan buka dan Tempel di Aplikasi DANA.`;
    const failMsg = `Sistem gagal menyalin nomor.<br>Silakan salin manual.`;
    
    // Coba gunakan API Clipboard modern (Chrome, Safari, Firefox baru)
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(noDana).then(() => {
            showToast(successMsg);
        }).catch(err => {
            console.error('Gagal menyalin dengan Clipboard API: ', err);
            if (fallbackCopyTextToClipboard(noDana)) {
                showToast(successMsg);
            } else {
                showToast(failMsg);
            }
        });
    } else {
        // Langsung gunakan fallback untuk browser lama atau koneksi non-HTTPS
        if (fallbackCopyTextToClipboard(noDana)) {
            showToast(successMsg);
        } else {
            showToast(failMsg);
        }
    }
}

// --- SCRIPT ANIMASI MENGETIK TERMINAL ---
const lines = [
    "✓ 1. Buka M-Banking/E-Wallet",
    "✓ 2. Scan QR Code di atas",
    "✓ 3. Masukkan Nominal",
    "✓ Menunggu pembayaran..."
];

const terminalBody = document.getElementById("terminal-body");

async function typeWriterLoop() {
    while (true) {
        terminalBody.innerHTML = ""; 
        
        for (let i = 0; i < lines.length; i++) {
            const lineDiv = document.createElement("div");
            lineDiv.className = "terminal-line";
            
            if (lines[i].startsWith("✓")) {
                lineDiv.innerHTML = '<span class="text-green">✓</span> ';
            }
            
            terminalBody.appendChild(lineDiv);
            
            const textToType = lines[i].replace("✓ ", "");
            
            for (let char of textToType) {
                lineDiv.innerHTML += char;
                await new Promise(r => setTimeout(r, 50)); 
            }

            if (i === lines.length - 1) {
                lineDiv.innerHTML += ' <span class="cursor-block">_</span>';
            }
            
            await new Promise(r => setTimeout(r, 300)); 
        }

        await new Promise(r => setTimeout(r, 3000)); 
    }
}

window.addEventListener('load', typeWriterLoop);
