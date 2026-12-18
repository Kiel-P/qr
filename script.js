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

// --- FUNGSI NOTIFIKASI TOAST KUSTOM (Khusus Salin Nomor DANA) ---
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
// contoh: 'https://mail.kiheo.biz.id' (dengan header CORS di bot.js).
const RADIO_API_BASE = '';
const normalizedApiBase = RADIO_API_BASE.trim().replace(/\/+$/, '');

// Daftar stasiun default (sama persis dengan RADIO_STATIONS di bot.js)
const DEFAULT_STATIONS = [
    {
        id: 'genfm',
        name: 'Gen FM Jakarta',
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


const radioBox = document.getElementById('radio-box');
const radioAudio = document.getElementById('radio-audio');
const radioStatusDot = document.getElementById('radio-status-dot');
const radioModeTag = document.getElementById('radio-mode-tag');
const radioStatusText = document.getElementById('radio-status-text');
const radioStationName = document.getElementById('radio-station-name');
const radioStationSubtitle = document.getElementById('radio-station-subtitle');
const radioSelectBtn = document.getElementById('radio-select-btn');
const radioSelectLabel = document.getElementById('radio-select-label');
const radioModalOverlay = document.getElementById('radio-modal-overlay');
const radioModalClose = document.getElementById('radio-modal-close');
const radioStationList = document.getElementById('radio-station-list');
const radioPrevBtn = document.getElementById('radio-prev');
const radioToggleBtn = document.getElementById('radio-toggle');
const radioNextBtn = document.getElementById('radio-next');
const radioVolumeSlider = document.getElementById('radio-volume');
const radioVolumeLabel = document.getElementById('radio-volume-label');

let stations = DEFAULT_STATIONS.slice();
let currentStationIndex = 0;
let isUserPlaying = false;
let lastRadioState = 'idle';
let radioApiAvailable = false;
let hlsInstance = null;
let playSessionId = 0;

function getStationDefaultSubtitle(station) {
    if (!station) return '';
    return station.subtitle || (station.type === 'hls' ? 'Live • HLS' : 'Live • Audio');
}

function renderStationList() {
    if (!radioStationList) return;
    radioStationList.innerHTML = '';

    stations.forEach((station, idx) => {
        const itemBtn = document.createElement('button');
        itemBtn.type = 'button';
        itemBtn.className = 'radio-station-item';

        const isSelected = idx === currentStationIndex;
        if (isSelected) {
            itemBtn.classList.add('is-selected');
            if (lastRadioState === 'playing') {
                itemBtn.classList.add('is-live');
            }
        }

        const leftDiv = document.createElement('div');
        leftDiv.className = 'radio-item-left';

        const topDiv = document.createElement('div');
        topDiv.className = 'radio-item-top';

        const idxSpan = document.createElement('span');
        idxSpan.className = 'radio-item-index';
        idxSpan.textContent = `[${padZero(idx + 1)}]`;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'radio-item-name';
        nameSpan.textContent = station.name;

        const subDiv = document.createElement('div');
        subDiv.className = 'radio-item-sub';
        subDiv.textContent = getStationDefaultSubtitle(station);

        topDiv.appendChild(idxSpan);
        topDiv.appendChild(nameSpan);
        leftDiv.appendChild(topDiv);
        leftDiv.appendChild(subDiv);

        const badgeSpan = document.createElement('span');
        badgeSpan.className = 'radio-item-badge';
        if (isSelected && lastRadioState === 'playing') {
            badgeSpan.classList.add('is-live-badge');
            badgeSpan.textContent = '● LIVE';
        } else if (isSelected && lastRadioState === 'loading') {
            badgeSpan.classList.add('is-loading-badge');
            badgeSpan.textContent = 'LOAD';
        } else if (isSelected) {
            badgeSpan.classList.add('is-active-badge');
            badgeSpan.textContent = 'AKTIF';
        } else {
            badgeSpan.textContent = 'PILIH';
        }

        itemBtn.appendChild(leftDiv);
        itemBtn.appendChild(badgeSpan);

        itemBtn.addEventListener('click', () => {
            switchStation(idx);
        });

        radioStationList.appendChild(itemBtn);
    });
}

function openStationModal() {
    if (!radioModalOverlay) return;
    renderStationList();
    radioModalOverlay.classList.add('is-open');
    radioModalOverlay.setAttribute('aria-hidden', 'false');
    if (radioSelectBtn) radioSelectBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('modal-open');
}

function closeStationModal() {
    if (!radioModalOverlay) return;
    radioModalOverlay.classList.remove('is-open');
    radioModalOverlay.setAttribute('aria-hidden', 'true');
    if (radioSelectBtn) radioSelectBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('modal-open');
}

function updateStationDisplay() {
    const station = stations[currentStationIndex];
    if (!station) return;
    radioStationName.textContent = station.name;
    radioStationSubtitle.textContent = getStationDefaultSubtitle(station);
    if (radioSelectLabel) radioSelectLabel.textContent = station.name;
    radioModeTag.textContent = radioApiAvailable ? 'PROXY' : 'DIRECT';
    renderStationList();
}

function updateRadioUI(state) {
    lastRadioState = state;
    radioStatusDot.className = 'dot';
    radioStatusText.className = 'radio-status-badge';
    radioBox.classList.remove('is-playing', 'is-loading', 'is-error');
    radioToggleBtn.classList.remove('is-playing', 'is-loading');

    if (state === 'playing') {
        radioBox.setAttribute('data-state', 'playing');
        radioBox.classList.add('is-playing');
        radioStatusDot.classList.add('dot-green', 'live-pulse');
        radioStatusText.classList.add('badge-live');
        radioStatusText.textContent = 'LIVE';
        radioToggleBtn.classList.add('is-playing');
        radioToggleBtn.innerHTML = '<span class="pause-bars" aria-hidden="true"><span></span><span></span></span> PAUSE';
    } else if (state === 'loading') {
        radioBox.setAttribute('data-state', 'loading');
        radioBox.classList.add('is-loading');
        radioStatusDot.classList.add('dot-yellow');
        radioStatusText.classList.add('badge-loading');
        radioStatusText.textContent = 'MEMUAT';
        radioToggleBtn.classList.add('is-loading');
        radioToggleBtn.textContent = '⏳ MEMUAT...';
    } else if (state === 'error') {
        radioBox.setAttribute('data-state', 'error');
        radioBox.classList.add('is-error');
        radioStatusDot.classList.add('dot-red');
        radioStatusText.classList.add('badge-offline');
        radioStatusText.textContent = 'OFFLINE';
        radioToggleBtn.textContent = '▶ COBA LAGI';
    } else {
        radioBox.setAttribute('data-state', 'offline');
        radioStatusDot.classList.add('dot-red');
        radioStatusText.classList.add('badge-offline');
        radioStatusText.textContent = 'OFFLINE';
        radioToggleBtn.textContent = '▶ PLAY';
    }

    renderStationList();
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
        radioModeTag.textContent = 'DIRECT';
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
            radioModeTag.textContent = 'PROXY';
            if (lastRadioState !== 'error') {
                updateStationDisplay();
            } else {
                renderStationList();
            }
        }
    } catch (err) {
        radioApiAvailable = false;
        radioModeTag.textContent = 'DIRECT';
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
    if (radioAudio.hasAttribute('src')) {
        radioAudio.removeAttribute('src');
        radioAudio.load();
    }
}

function failPlayback(sessionId, shortNote) {
    if (sessionId !== playSessionId) return;
    isUserPlaying = false;
    resetMediaElement();
    updateRadioUI('error');
    if (shortNote && radioStationSubtitle) {
        radioStationSubtitle.textContent = shortNote;
    }
}

function playRadio() {
    const station = stations[currentStationIndex];
    if (!station) return;

    const mySession = ++playSessionId;
    resetMediaElement();
    isUserPlaying = true;
    radioStationSubtitle.textContent = getStationDefaultSubtitle(station);
    updateRadioUI('loading');

    const source = getStreamSource(station);
    if (!source.url) {
        failPlayback(mySession, 'URL stream belum tersedia');
        return;
    }

    // Jika halaman HTTPS mencoba memutar Gen FM HTTP langsung tanpa proxy bot.js
    if (!source.viaProxy && window.location.protocol === 'https:' && /^http:\/\//i.test(source.url)) {
        failPlayback(mySession, 'Butuh proxy bot.js (HTTP HLS)');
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
                        failPlayback(mySession, 'Gagal memutar • tekan Coba Lagi');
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
                failPlayback(mySession, 'Stream tidak dapat dimuat');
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
                    failPlayback(mySession, 'Gagal memutar HLS di browser ini');
                });
            }
            return;
        }

        failPlayback(mySession, 'Browser tidak mendukung HLS (.m3u8)');
        return;
    }

    // Mode audio stream langsung (AAC / MP3 / Radiojar)
    radioAudio.src = source.url;
    radioAudio.load();
    const playPromise = radioAudio.play();
    if (playPromise !== undefined) {
        playPromise.catch((err) => {
            console.error('Gagal memutar radio audio:', err);
            failPlayback(mySession, 'Gagal memutar stream audio');
        });
    }
}

function stopRadio() {
    playSessionId++;
    isUserPlaying = false;
    resetMediaElement();
    updateStationDisplay();
    updateRadioUI('idle');
}

function switchStation(index) {
    const targetIndex = (index + stations.length) % stations.length;
    closeStationModal();

    if (targetIndex === currentStationIndex && lastRadioState !== 'error') {
        return;
    }

    const shouldAutoPlay = isUserPlaying || lastRadioState === 'error';
    playSessionId++;
    currentStationIndex = targetIndex;
    updateStationDisplay();

    if (shouldAutoPlay) {
        playRadio();
    } else {
        resetMediaElement();
        updateRadioUI('idle');
    }
}

function initRadio() {
    if (!radioSelectBtn || !radioAudio) return;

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

radioSelectBtn.addEventListener('click', () => {
    if (radioModalOverlay && radioModalOverlay.classList.contains('is-open')) {
        closeStationModal();
    } else {
        openStationModal();
    }
});

if (radioModalClose) {
    radioModalClose.addEventListener('click', closeStationModal);
}

if (radioModalOverlay) {
    radioModalOverlay.addEventListener('click', (e) => {
        if (e.target === radioModalOverlay) {
            closeStationModal();
        }
    });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && radioModalOverlay && radioModalOverlay.classList.contains('is-open')) {
        closeStationModal();
    }
});

radioPrevBtn.addEventListener('click', () => switchStation(currentStationIndex - 1));
radioNextBtn.addEventListener('click', () => switchStation(currentStationIndex + 1));

radioVolumeSlider.addEventListener('input', (e) => {
    const vol = parseInt(e.target.value, 10);
    radioAudio.volume = vol / 100;
    radioVolumeLabel.textContent = `${vol}%`;
    localStorage.setItem('radioVolume', vol);
});

radioAudio.addEventListener('playing', () => {
    if (isUserPlaying) {
        radioStationSubtitle.textContent = getStationDefaultSubtitle(stations[currentStationIndex]);
        updateRadioUI('playing');
    }
});

radioAudio.addEventListener('waiting', () => {
    if (isUserPlaying) updateRadioUI('loading');
});

radioAudio.addEventListener('error', () => {
    const srcAttr = radioAudio.getAttribute('src');
    if (isUserPlaying && srcAttr && srcAttr.trim() !== '') {
        failPlayback(playSessionId, 'Koneksi stream terputus');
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
