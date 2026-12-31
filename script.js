// 微信网页分享配置
function initWeChatShare() {
    // 分享标题
    const shareTitle = 'taboo 在线音乐 - 声音没有边界';
    // 分享描述
    const shareDesc = '欢迎来到 taboo 在线音乐！在这里，声音没有边界，聆听无需许可。';
    // 分享缩略图URL
    const shareImgUrl = '123.jpg';
    // 分享链接（当前页面）
    const shareLink = window.location.href;
    
    // 初始化微信配置（需要先引入微信JS-SDK）
    wx.ready(function() {
        // 分享给朋友
        wx.updateAppMessageShareData({
            title: shareTitle,
            desc: shareDesc,
            link: shareLink,
            imgUrl: shareImgUrl,
            success: function() {
                console.log('分享给朋友配置成功');
            }
        });
        
        // 分享到朋友圈
        wx.updateTimelineShareData({
            title: shareTitle,
            link: shareLink,
            imgUrl: shareImgUrl,
            success: function() {
                console.log('分享到朋友圈配置成功');
            }
        });
        
        // 分享到QQ
        wx.updateQQAppMessageShareData({
            title: shareTitle,
            desc: shareDesc,
            link: shareLink,
            imgUrl: shareImgUrl,
            success: function() {
                console.log('分享到QQ配置成功');
            }
        });
    });
}

// 自动设置Open Graph Meta标签（用于分享时显示缩略图）
function setWeChatMetaTags() {
    // 创建或更新meta标签
    const metaTags = [
        { property: 'og:title', content: 'taboo 在线音乐 - 声音没有边界' },
        { property: 'og:description', content: '欢迎来到 taboo 在线音乐！在这里，声音没有边界，聆听无需许可。' },
        { property: 'og:image', content: '123.jpg' },
        { property: 'og:url', content: window.location.href },
        { property: 'og:type', content: 'website' },
        { property: 'twitter:card', content: 'summary_large_image' },
        { property: 'twitter:image', content: '123.jpg' }
    ];
    
    metaTags.forEach(tag => {
        let meta = document.querySelector(`meta[property="${tag.property}"]`);
        if (!meta) {
            meta = document.createElement('meta');
            meta.setAttribute('property', tag.property);
            document.head.appendChild(meta);
        }
        meta.setAttribute('content', tag.content);
    });
}

// 初始化回车键功能
function initEnterKeyEvents() {
    // 邀请码输入框回车事件
    const inviteCodeInput = document.getElementById('inviteCodeInput');
    if (inviteCodeInput) {
        inviteCodeInput.addEventListener('keydown', function(event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                document.getElementById('inviteBtn').click();
            }
        });
    }
    
    // 搜索框回车事件
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('keydown', function(event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                document.getElementById('searchBtn').click();
            }
        });
    }
}

/* ==================== 邀请码验证功能 ==================== */
function initInviteCode() {
    const inviteBtn = document.getElementById('inviteBtn');
    const inviteCodeInput = document.getElementById('inviteCodeInput');
    
    // 邀请码按钮点击事件
    if (inviteBtn) {
        inviteBtn.addEventListener('click', verifyInviteCode);
    }
    
    function verifyInviteCode() {
        const code = inviteCodeInput.value.trim();
        // 邀请码列表：想加就往后写，格式 'xxx', 注意英文区分大小写
        const validInviteCodes = [
            '926',
            '427',
            '888',
            '666',
            '520',
            '1314',
            'wenye',
            'taboo'
        ];
        
        if (validInviteCodes.includes(code)) {
            // 验证成功
            localStorage.setItem(STORAGE_KEY, 'true');
            document.getElementById('inviteOverlay').style.display = 'none';
            document.getElementById('mainContainer').style.display = 'block';
            document.getElementById('playerPanel').style.display = 'block';
            
            // 重新触发页面初始化
            initMusicApp();
        } else {
            alert('邀请码错误，请重新输入！');
            inviteCodeInput.value = '';
            inviteCodeInput.focus();
        }
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    // 设置meta标签
    setWeChatMetaTags();
    
    // 初始化回车键功能
    initEnterKeyEvents();
    
    // 初始化邀请码功能
    initInviteCode();
    
    // 如果已经通过验证，直接显示主界面
    if (localStorage.getItem(STORAGE_KEY) === 'true') {
        document.getElementById('inviteOverlay').style.display = 'none';
        document.getElementById('mainContainer').style.display = 'block';
        document.getElementById('playerPanel').style.display = 'block';
        
        // 初始化音乐应用
        initMusicApp();
    }
    
    // 如果有微信JS-SDK，则初始化分享
    if (typeof wx !== 'undefined') {
        initWeChatShare();
    }
});

// 如果需要手动触发分享配置（例如在特定事件后）
function refreshWeChatShare(songTitle, songArtist) {
    const shareTitle = `${songTitle} - ${songArtist}`;
    const shareDesc = '我正在 taboo 在线音乐收听这首歌，快来一起听吧！';
    const shareImgUrl = '123.jpg';
    const shareLink = window.location.href;
    
    if (typeof wx !== 'undefined') {
        wx.ready(function() {
            wx.updateAppMessageShareData({
                title: shareTitle,
                desc: shareDesc,
                link: shareLink,
                imgUrl: shareImgUrl
            });
            
            wx.updateTimelineShareData({
                title: shareTitle,
                link: shareLink,
                imgUrl: shareImgUrl
            });
        });
    }
}

/* ==================== 时间格式化函数 ==================== */
function formatTime(seconds) {
    if (!isFinite(seconds) || seconds <= 0) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/* ==================== 配置与状态 ==================== */
const STORAGE_KEY = 'music_hall_access_granted', FAV_KEY = 'taboo_fav_songs', PLAY_MODE_KEY = 'taboo_play_mode';
const audio = document.getElementById('audioPlayer'), MAX_RETRIES = 2, PAGE_SIZE = 30;
let lyrics = [], favorites = JSON.parse(localStorage.getItem(FAV_KEY)) || [], currentSong = null, retryCount = 0;
let currentPlaylist = [], currentIndex = -1, currentPlayMode = localStorage.getItem(PLAY_MODE_KEY) || 'single';
let lrcShift = 0;   // 歌词时间轴微调（秒）：正数=高亮提前，负数=高亮延后
const LRC_SHIFT_PREFIX = 'taboo_lrc_shift_';

let pagination = {
    search:   { currentPage: 1, totalPages: 1, totalSongs: 0, allSongs: [], hasMore: false, loading: false, loader: null },
    favorite: { currentPage: 1, totalPages: 1, totalSongs: 0, allSongs: [], hasMore: false, loading: false, loader: null },
    daily:    { currentPage: 1, totalPages: 1, totalSongs: 0, allSongs: [], hasMore: false, loading: false, loader: null }
};

const hotKeywords = ['热门歌曲', '流行音乐', '排行榜', '摇滚', '轻音乐'];

/* ==================== 核心逻辑 ==================== */
/* 音源网关：source.php —— 闻野音乐（MusicFree 插件）酷我通道取流，网易云补歌词 */
const API_BASE = 'source.php';
const AUDIO_LEVEL = 'exhigh'; // 音质：standard(128k) / exhigh(320k)
const SEARCH_CHUNK = 100;     // 每次向后端多取 100 首，翻到底自动续取（不设总量上限）

/* ---------- 酷我签名直链：放在浏览器端签 ----------
 * 服务器在美国，酷我对境外 IP 只回一个几十 KB 的 aac 占位文件（或者直接 407），
 * 但酷我接口允许跨域（Access-Control-Allow-Origin: *），
 * 所以让浏览器（国内网络）自己去签名，拿到的才是真正的 320k 全曲直链。 */
const KW_SIGN_API = 'https://nmobi.kuwo.cn/mobi.s';
const KW_SIGN_SOURCE = 'kwplayercar_ar_6.0.0.9_B_jiakong_vh.apk';
const KW_SIGN_USER = '7e09dbb97053f47e';
const KW_SIGN_TIMEOUT = 6000;

function kwBrOf(level) {
    const lv = String(level || '').toLowerCase();
    return (lv === 'standard' || lv === 'low' || lv === '128k') ? '128kmp3' : '320kmp3';
}

async function signKuwoUrl(rid, level) {
    if (!rid) return '';
    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, KW_SIGN_TIMEOUT) : null;
    try {
        const qs = new URLSearchParams({
            f: 'web',
            type: 'convert_url_with_sign',
            br: kwBrOf(level),
            rid: String(rid),
            source: KW_SIGN_SOURCE,
            user: KW_SIGN_USER
        });
        const res = await fetch(KW_SIGN_API + '?' + qs.toString(), ctrl ? { signal: ctrl.signal } : undefined);
        const text = (await res.text()).trim();
        if (/^https?:\/\//i.test(text)) return text;
        const d = JSON.parse(text);
        const data = (d && d.data) || {};
        let u = (typeof data.url === 'string') ? data.url : '';
        if (!/^https?:\/\//i.test(u)) return '';
        const br = parseInt(data.bitrate, 10) || 0;
        // 占位文件是 .aac 且 bitrate 为 1，必须判掉；只认 128k 以上的 mp3
        if (!/\.mp3(\?|$)/i.test(u) || br < 128) return '';
        if (u.indexOf('http://') === 0 && location.protocol === 'https:') u = 'https://' + u.slice(7);
        return u;
    } catch (e) {
        return '';
    } finally {
        if (timer) clearTimeout(timer);
    }
}
window.signKuwoUrl = signKuwoUrl;

/* ---------- 酷我歌词：同样放到浏览器端取 ----------
 * 服务器在境外时，酷我歌词接口对部分歌直接返回 {"data":null,"msg":"音乐查询失败"}，
 * 就会掉到网易云按歌名匹配，结果拿到的是别人翻唱版（时长不一样）的歌词。
 * 这个接口同样允许跨域，浏览器（国内网络）直接取就是原版 LRC。 */
const KW_LRC_API = 'https://m.kuwo.cn/newh5/singles/songinfoandlrc';
const KW_LRC_TIMEOUT = 6000;

async function fetchKuwoLyric(rid) {
    if (!rid) return '';
    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, KW_LRC_TIMEOUT) : null;
    try {
        const res = await fetch(KW_LRC_API + '?musicId=' + encodeURIComponent(rid) + '&httpsStatus=1',
                                ctrl ? { signal: ctrl.signal } : undefined);
        const text = (await res.text()).trim();
        const start = text.indexOf('{');
        if (start < 0) return '';
        const d = JSON.parse(text.slice(start));
        const list = (d && d.data && d.data.lrclist) || [];
        if (!list.length) return '';
        const out = [];
        for (let i = 0; i < list.length; i++) {
            const row = list[i] || {};
            const t = parseFloat(row.time) || 0;
            let s = String(row.lineLyric == null ? '' : row.lineLyric).replace(/\s+/g, ' ').trim();
            if (!s) continue;
            const mm = Math.floor(t / 60);
            const ss = t - mm * 60;
            out.push('[' + String(mm).padStart(2, '0') + ':' + (ss < 10 ? '0' : '') + ss.toFixed(2) + ']' + s);
        }
        return out.length > 3 ? out.join('\n') : '';
    } catch (e) {
        return '';
    } finally {
        if (timer) clearTimeout(timer);
    }
}
window.fetchKuwoLyric = fetchKuwoLyric;

const MusicAPI = {
    // 分片搜索：offset 为已加载数量，后端按酷我分页（20/页）抓取
    async searchChunk(keywords, offset = 0, limit = SEARCH_CHUNK) {
        const url = `${API_BASE}?action=search&keywords=${encodeURIComponent(keywords)}&offset=${offset}&limit=${limit}`;
        const d = await fetch(url).then(r => r.json());
        if (!d || !d.success || !Array.isArray(d.songs)) throw new Error((d && d.message) || '搜索失败');
        return { songs: d.songs, total: d.total || d.songs.length, hasMore: !!d.hasMore };
    },
    async search(keywords, limit = SEARCH_CHUNK) {
        const r = await this.searchChunk(keywords, 0, limit);
        return r.songs;
    },
    async getSong(song, level = AUDIO_LEVEL) {
        const id = (song && typeof song === 'object') ? song.id : song;
        const source = (song && song.source) ? song.source : '';
        const name = (song && song.name) || '';
        const artist = (song && Array.isArray(song.artist)) ? song.artist.join(' ') : ((song && song.artist) || '');

        // 酷我曲目：先由浏览器自己去签名，直接拿 320k 全曲（服务器在美国签不出全曲）
        if ((source === 'kw' || source === 'kuwo') && /^\d+$/.test(String(id || ''))) {
            const direct = await signKuwoUrl(id, level);
            if (direct) {
                return { success: true, id: String(id), url: direct, level: kwBrOf(level), source: 'kuwo', notice: '' };
            }
        }

        // 服务器兜底：酷我签名 + 网易云同名版本
        let url = `${API_BASE}?action=song&id=${encodeURIComponent(id)}&level=${level}${source ? '&source=' + encodeURIComponent(source) : ''}`;
        if (name) url += `&name=${encodeURIComponent(name)}&artist=${encodeURIComponent(artist)}`;
        const dur = (song && song.duration) ? parseInt(song.duration) || 0 : 0;
        if (dur) url += `&duration=${dur}`;
        const d = await fetch(url).then(r => r.json());
        if (!d || !d.success || !d.url) throw new Error((d && d.message) || '音源未返回播放地址');
        return d;
    },
    async getLyric(song) {
        try {
            const id = (song && typeof song === 'object') ? song.id : '';
            const name = (song && song.name) || '';
            const artist = (song && Array.isArray(song.artist)) ? song.artist.join(' ') : ((song && song.artist) || '');
            const source = (song && song.source) || '';
            const dur = (song && song.duration) ? parseInt(song.duration) || 0 : 0;

            // 酷我曲目：浏览器直接取原版歌词，避免服务器被拦后匹配到别人翻唱版的歌词
            if ((source === 'kw' || source === 'kuwo') && /^\d+$/.test(String(id || ''))) {
                const local = await fetchKuwoLyric(id);
                if (local) return local;
            }

            let url = `${API_BASE}?action=lyric&id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}&artist=${encodeURIComponent(artist)}${source ? '&source=' + encodeURIComponent(source) : ''}`;
            if (dur) url += `&duration=${dur}`;
            const d = await fetch(url).then(r => r.json());
            return (d && d.success && d.lyric) ? d.lyric : '';
        } catch (e) { return ''; }
    }
};

function initColumns() {
    const configs = [
        { id: 'search', title: '搜索结果', icon: 'fa-search' },
        { id: 'favorite', title: '我的喜欢', icon: 'fa-heart' },
        { id: 'daily', title: '每日推荐', icon: 'fa-fire' }
    ];
    const container = document.getElementById('listColumnsContainer');
    if(!container) return; 
    container.innerHTML = configs.map(c => `
        <div class="column">
            <h3><i class="fas ${c.icon}"></i> ${c.title} <span id="${c.id}Count" class="badge">0</span></h3>
            <div class="song-list" id="${c.id}List"></div>
            <div class="pagination-container" id="${c.id}Pagination" style="display: none;">
                <button class="pagination-btn" onclick="changePage('${c.id}', -1)" id="${c.id}PrevBtn"><i class="fas fa-chevron-left"></i> 上一页</button>
                <span class="pagination-info" id="${c.id}PageInfo">第 1 页</span>
                <button class="pagination-btn" onclick="changePage('${c.id}', 1)" id="${c.id}NextBtn">下一页 <i class="fas fa-chevron-right"></i></button>
            </div>
        </div>`).join('');
}

function renderList(targetId, songs, countId, listType, isFull = true) {
    const p = pagination[listType];
    if (isFull) { p.allSongs = songs; p.totalSongs = songs.length; p.totalPages = Math.ceil(songs.length/PAGE_SIZE); p.currentPage = 1; }
    const listEl = document.getElementById(targetId);
    if(!listEl) return;
    
    document.getElementById(countId).innerText = p.totalSongs;
    const start = (p.currentPage - 1) * PAGE_SIZE;
    const pageSongs = p.allSongs.slice(start, start + PAGE_SIZE);

    listEl.innerHTML = pageSongs.map((s, i) => `
        <div class="song-item">
            <div class="song-info" onclick='playFromList(${JSON.stringify(s).replace(/'/g, "&apos;")}, "${listType}", ${i})'>
                <div class="song-item-title">${s.name}</div>
                <div class="song-item-artist">${s.artist.join('/')}</div>
            </div>
            <i class="fas fa-heart fav-btn ${favorites.some(f=>f.id===s.id)?'active':''}" onclick='toggleFav(${JSON.stringify(s).replace(/'/g, "&apos;")}, this)'></i>
        </div>`).join('');
    
    const pg = document.getElementById(`${listType}Pagination`);
    if(pg) {
        pg.style.display = p.allSongs.length > PAGE_SIZE ? 'flex' : 'none';
        const loadedPages = Math.max(1, Math.ceil(p.allSongs.length / PAGE_SIZE));
        const nextBtn = document.getElementById(`${listType}NextBtn`);
        if (nextBtn) nextBtn.disabled = (p.currentPage >= loadedPages && !p.hasMore);
        const info = document.getElementById(`${listType}PageInfo`);
        if (info) info.textContent = `第 ${p.currentPage} 页 · 共 ${p.totalSongs} 首`;
    }
}

async function changePage(type, dir) {
    const p = pagination[type];
    const target = p.currentPage + dir;
    if (target < 1) return;

    const loadedPages = Math.max(1, Math.ceil(p.allSongs.length / PAGE_SIZE));
    if (target > loadedPages) {
        // 已加载的都看完了：向后端续取一段（云搜索不设总量上限）
        if (dir < 0 || !p.loader || !p.hasMore || p.loading) return;
        p.loading = true;
        const info = document.getElementById(`${type}PageInfo`);
        if (info) info.textContent = '正在加载更多…';
        try {
            const more = await p.loader(p.allSongs.length);
            if (more && more.songs && more.songs.length) {
                p.allSongs = p.allSongs.concat(more.songs);
                if (more.total) p.totalSongs = more.total;
                p.hasMore = !!more.hasMore && p.allSongs.length < p.totalSongs;
            } else {
                p.hasMore = false;
            }
        } catch (e) {
            console.error('加载更多失败:', e);
            p.hasMore = false;
        } finally {
            p.loading = false;
        }
        if (target > Math.ceil(p.allSongs.length / PAGE_SIZE)) {
            renderList(`${type}List`, [], `${type}Count`, type, false);
            return;
        }
    }

    p.currentPage = target;
    renderList(`${type}List`, [], `${type}Count`, type, false);
}

function showToast(msg, ms = 3200) {
    if (!msg) return;
    let el = document.getElementById('srcToast');
    if (!el) {
        el = document.createElement('div');
        el.id = 'srcToast';
        el.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);max-width:80%;padding:10px 16px;border-radius:10px;background:rgba(0,0,0,.78);color:#fff;font-size:13px;line-height:1.5;z-index:99999;text-align:center;pointer-events:none;opacity:0;transition:opacity .25s';
        document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => { el.style.opacity = '0'; }, ms);
}

async function playSong(song) {
    currentSong = song;
    document.getElementById('playLoadingOverlay').style.display = 'flex';
    document.getElementById('playerPanel').style.display = 'block';
    document.getElementById('currentTitle').innerText = song.name;
    document.getElementById('currentArtist').innerText = song.artist.join('/');
    document.getElementById('albumArt').style.backgroundImage = `url(${song.pic})`;
    
    // 重置时间显示
    // 重置进度条与时间：从 0 开始，总时长先用搜索给的时长占位
    const progReset = document.getElementById('progressBar');
    if (progReset) { progReset.max = 100; progReset.value = 0; }
    document.getElementById('curTime').textContent = '00:00';
    let preDur = (song.duration ? Number(song.duration) : 0);
    if (preDur > 3600) preDur = preDur / 1000;
    document.getElementById('durTime').textContent = preDur > 0 ? formatTime(preDur) : '00:00';
    
    lrcShift = parseFloat(localStorage.getItem(lrcShiftKeyOf(song)) || '0') || 0;
    applyLrcShiftUI();

    try {
        parseLrc("[00:00.00]歌词加载中…");

        // 向音源取流（酷我官方签名直链，320k；版权受限时自动切同名可播版本）
        const data = await MusicAPI.getSong(song);
        audio.src = data.url;

        // 播放音频
        await audio.play();
        document.getElementById('playLoadingOverlay').style.display = 'none';
        if (data.notice) showToast(data.notice);

        // 歌词异步补齐，不阻塞播放
        const playing = song;
        MusicAPI.getLyric(song).then(text => {
            if (currentSong !== playing) return;   // 已切歌，丢弃旧歌词
            parseLrc(text && text.length > 20 ? text : "[00:00.00]暂无歌词");
            paintLyricHighlight();
        });

    } catch(e) { 
        document.getElementById('playLoadingOverlay').style.display = 'none'; 
        showToast(e.message || '播放失败，换一首试试');
    }
}

function playFromList(song, type, i) {
    const lists = { search: pagination.search.allSongs, favorite: favorites, daily: pagination.daily.allSongs };
    currentPlaylist = lists[type];
    currentIndex = (pagination[type].currentPage - 1) * PAGE_SIZE + i;
    playSong(song);
}

function playNext() {
    if (!currentPlaylist.length) return;
    if (currentPlayMode === 'single') return playSong(currentSong);
    currentIndex = currentPlayMode === 'random' ? Math.floor(Math.random()*currentPlaylist.length) : (currentIndex + 1) % currentPlaylist.length;
    playSong(currentPlaylist[currentIndex]);
}

function parseLrc(t) {
    lyrics = t.split('\n').map(l => {
        const m = l.match(/\[(\d+):(\d+\.\d+)\](.*)/);
        return m ? { time: parseInt(m[1])*60 + parseFloat(m[2]), text: m[3].trim() } : null;
    }).filter(l => l?.text);
    document.getElementById('lyricsContent').innerHTML = lyrics.map((l, i) => `<p class="lyric-line" id="lrc-${i}">${l.text}</p>`).join('');
}

/* ==================== 歌词时间轴微调 ==================== */
// 有些曲子（尤其同名不同版本借来的歌词）时间轴会差一两秒，给 ±0.5s 微调，按歌曲记住
function lrcShiftKeyOf(song) {
    if (!song) return LRC_SHIFT_PREFIX + 'unknown';
    return LRC_SHIFT_PREFIX + (song.source || 'wy') + '_' + (song.id || song.name || 'x');
}

function applyLrcShiftUI() {
    const v = document.getElementById('lrcShiftVal');
    if (!v) return;
    v.textContent = (lrcShift > 0 ? '+' : '') + lrcShift.toFixed(1) + 's';
    v.classList.toggle('shifted', Math.abs(lrcShift) > 0.001);
}

function paintLyricHighlight() {
    if (!lyrics || !lyrics.length) return;
    const t = audio.currentTime + lrcShift;
    let idx = -1;
    for (let i = 0; i < lyrics.length; i++) {
        if (t >= lyrics[i].time) { idx = i; } else { break; }
    }
    if (idx === -1) return;
    document.querySelectorAll('.lyric-line').forEach(l => l.classList.remove('active'));
    const a = document.getElementById('lrc-' + idx);
    if (a) {
        a.classList.add('active');
        if (typeof a.scrollIntoView === 'function') a.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function setLrcShift(val, song) {
    lrcShift = Math.max(-10, Math.min(10, Math.round((parseFloat(val) || 0) * 10) / 10));
    try { localStorage.setItem(lrcShiftKeyOf(song || currentSong), String(lrcShift)); } catch (e) {}
    applyLrcShiftUI();
    paintLyricHighlight();
}

function bumpLrcShift(delta) {
    setLrcShift(lrcShift + delta, currentSong);
    showToast('歌词时间轴 ' + (lrcShift > 0 ? '+' : '') + lrcShift.toFixed(1) + 's');
}

function resetLrcShift() {
    setLrcShift(0, currentSong);
    showToast('歌词时间轴已归零');
}
window.bumpLrcShift = bumpLrcShift;
window.resetLrcShift = resetLrcShift;

function setPlayMode(m) {
    currentPlayMode = m; 
    localStorage.setItem(PLAY_MODE_KEY, m);
    document.querySelectorAll('.mode-option').forEach(o => o.classList.toggle('active', o.dataset.mode === m));
    const icons = { single: 'fa-redo', list: 'fa-list-ol', random: 'fa-random' };
    const btn = document.getElementById('playModeBtn');
    if(btn) btn.innerHTML = `<i class="fas ${icons[m]}"></i>`;
    const menu = document.getElementById('playModeMenu');
    if(menu) menu.style.display = 'none';
}

function toggleLyrics() {
    const c = document.getElementById('lyricsCard');
    if (!c) return;
    const willOpen = (c.style.display === 'flex') ? false : true;
    c.style.display = willOpen ? 'flex' : 'none';
    const btn = document.getElementById('lyricsBtn');
    if (btn) btn.classList.toggle('active', willOpen);
    // 触屏设备首次打开提示一下：歌词框可以拖
    if (willOpen && (('ontouchstart' in window) || navigator.maxTouchPoints > 0)) {
        try {
            if (!localStorage.getItem('taboo_lrc_tip_shown')) {
                showToast('按住顶栏的 ⠿ 小图标拖动歌词框，右上角可最大化');
                localStorage.setItem('taboo_lrc_tip_shown', '1');
            }
        } catch (e) {}
    }
}

/* ==================== 歌词框最大化 ==================== */
function applyLrcMaxState(on, silent) {
    const card = document.getElementById('lyricsCard');
    if (!card) return;
    card.classList.toggle('maximized', !!on);
    const icon = document.getElementById('lrcMaxIcon');
    if (icon) icon.className = on ? 'fas fa-compress' : 'fas fa-expand';
    const btn = document.getElementById('lrcMaxBtn');
    if (btn) btn.title = on ? '还原成小窗' : '歌词最大化';
    try { localStorage.setItem('taboo_lrc_max', on ? '1' : '0'); } catch (e) {}
    if (!silent) showToast(on ? '歌词已最大化' : '歌词已还原');
}

function toggleLrcMax() {
    const card = document.getElementById('lyricsCard');
    if (!card) return;
    applyLrcMaxState(!card.classList.contains('maximized'));
}
window.toggleLrcMax = toggleLrcMax;
window.applyLrcMaxState = applyLrcMaxState;

/* ==================== 事件绑定 ==================== */
const safeBind = (id, event, fn) => {
    const el = document.getElementById(id);
    if (el) el[event] = fn;
};

// 音乐应用初始化函数
function initMusicApp() {
    initColumns();
    renderList('favoriteList', favorites, 'favoriteCount', 'favorite');
    setPlayMode(currentPlayMode);
    
    // 加载推荐
    const kw = hotKeywords[Math.floor(Math.random() * hotKeywords.length)];
    MusicAPI.search(kw, 100)
        .then(songs => renderList('dailyList', songs, 'dailyCount', 'daily'))
        .catch(err => console.error('推荐加载失败:', err));
}

// 按钮绑定
safeBind('searchBtn', 'onclick', async () => {
    const kw = document.getElementById('searchInput').value.trim();
    if(!kw) return;

    const overlay = document.getElementById('playLoadingOverlay');
    const loadingText = document.getElementById('loadingText');
    if (loadingText) loadingText.textContent = '正在搜索…';
    if (overlay) overlay.style.display = 'flex';

    const p = pagination.search;
    try {
        p.loader = (offset) => MusicAPI.searchChunk(kw, offset, SEARCH_CHUNK);
        p.currentPage = 1; p.allSongs = []; p.totalSongs = 0; p.hasMore = true;
        const first = await MusicAPI.searchChunk(kw, 0, SEARCH_CHUNK);
        p.allSongs = first.songs;
        p.totalSongs = first.total || first.songs.length;
        p.hasMore = !!first.hasMore && p.allSongs.length < p.totalSongs;
        renderList('searchList', [], 'searchCount', 'search', false);
        if (!p.allSongs.length) alert('没有搜到相关歌曲，换个关键词试试');
    } catch (e) {
        alert('搜索失败: ' + e.message);
    } finally {
        if (loadingText) loadingText.textContent = '正在调配音源...';
        if (overlay) overlay.style.display = 'none';
    }
});

safeBind('playBtn', 'onclick', () => audio.paused ? audio.play() : audio.pause());
safeBind('nextBtn', 'onclick', playNext);
safeBind('prevBtn', 'onclick', () => { currentIndex = (currentIndex - 1 + currentPlaylist.length) % currentPlaylist.length; playSong(currentPlaylist[currentIndex]); });
safeBind('lyricsBtn', 'onclick', toggleLyrics);
safeBind('playModeBtn', 'onclick', () => {
    const m = document.getElementById('playModeMenu');
    if(m) m.style.display = m.style.display === 'flex' ? 'none' : 'flex';
});

document.querySelectorAll('.mode-option').forEach(o => o.onclick = () => setPlayMode(o.dataset.mode));

audio.onplay = () => { const i = document.getElementById('playIcon'); if(i) i.className = 'fas fa-pause'; };
audio.onpause = () => { const i = document.getElementById('playIcon'); if(i) i.className = 'fas fa-play'; };
audio.onended = () => setTimeout(playNext, 500);
// ---- 进度条：max 恒为 100，value 一律按百分比写；时长以音频真实 duration 为准 ----
function audioDuration() {
    if (audio && isFinite(audio.duration) && audio.duration > 0) return audio.duration;
    let d = (currentSong && currentSong.duration) ? Number(currentSong.duration) : 0;
    if (d > 3600) d = d / 1000;              // 老收藏里存的是毫秒，换算成秒
    return (isFinite(d) && d > 0) ? d : 0;
}

function paintProgress() {
    const prog = document.getElementById('progressBar');
    const d = audioDuration();
    const cur = (audio && isFinite(audio.currentTime)) ? audio.currentTime : 0;
    if (prog) {
        prog.max = 100;
        prog.value = d ? Math.min(100, (cur / d) * 100) : 0;
    }
    const curEl = document.getElementById('curTime');
    if (curEl) curEl.textContent = formatTime(cur);
    const durEl = document.getElementById('durTime');
    if (durEl && d) durEl.textContent = formatTime(d);
}

// 进度条拖动：0-100 的百分比换算成真实秒数再跳
const progressBar = document.getElementById('progressBar');
if (progressBar) {
    progressBar.max = 100;
    const doSeek = function () {
        const d = audioDuration();
        if (!d) return;
        const target = Math.max(0, Math.min(d - 0.2, (parseFloat(this.value) || 0) / 100 * d));
        try { audio.currentTime = target; } catch (e) {}
        const curEl = document.getElementById('curTime');
        if (curEl) curEl.textContent = formatTime(target);
    };
    progressBar.addEventListener('input', doSeek);
    progressBar.addEventListener('change', doSeek);
}

// 元数据到齐就刷新总时长，但绝不再改 max
audio.addEventListener('loadedmetadata', paintProgress);
audio.addEventListener('durationchange', paintProgress);
audio.addEventListener('loadeddata', paintProgress);
audio.addEventListener('canplay', paintProgress);

// 音频播放时间更新
audio.ontimeupdate = function() {
    paintProgress();

    // 歌词高亮统一走 paintLyricHighlight（已支持时间轴微调）
    paintLyricHighlight();
};
function toggleFav(s, el) {
    const idx = favorites.findIndex(f => f.id === s.id);
    idx > -1 ? favorites.splice(idx, 1) : favorites.push(s);
    el.classList.toggle('active');
    localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
    renderList('favoriteList', favorites, 'favoriteCount', 'favorite');
}

/* ==================== 支持开发者逻辑 ==================== */
function toggleQRCard() {
    const card = document.querySelector('.support-qr-card');
    if (card) {
        // 切换 active 类名（配合 CSS 动画）
        card.classList.toggle('active');
        
        // 如果你的 CSS 还在用 display: none，可以加上下面这句兼容
        if (card.classList.contains('active')) {
            card.style.display = 'block';
        } else {
            card.style.display = 'none';
        }
    }
}

// 确保点击"支持开发者"小条时能打开
const supportChip = document.querySelector('.support-chip');
if (supportChip) {
    // 使用 touchstart 和 click 双重绑定，确保移动端秒响应
    ['click', 'touchstart'].forEach(evt => {
        supportChip.addEventListener(evt, function(e) {
            e.preventDefault(); // 防止触发两次
            e.stopPropagation(); // 防止冒泡
            toggleQRCard();
        }, { passive: false });
    });
}

/* ==================== 歌单导入导出功能 ==================== */

// 导出歌单为TXT文件
function exportPlaylist() {
    if (favorites.length === 0) {
        alert('我的喜欢列表为空，无法导出');
        return;
    }
    
    // 构建TXT内容
    const content = favorites.map(song => {
        const songName = song.name || '未知歌曲';
        const artistName = song.artist ? song.artist.join('/') : '未知歌手';
        return `${songName}-${artistName}`;
    }).join('\n');
    
    // 创建下载链接
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `我的歌单_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    console.log('歌单导出成功');
}

// 导入歌单从TXT文件
function importPlaylist() {
    // 创建文件选择器
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.text';
    input.style.display = 'none';
    document.body.appendChild(input);
    
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) {
            document.body.removeChild(input);
            return;
        }
        
        try {
            const text = await file.text();
            const lines = text.split('\n').filter(line => line.trim() !== '');
            
            if (lines.length === 0) {
                alert('文件为空或格式不正确');
                document.body.removeChild(input);
                return;
            }
            
            // 显示导入进度
            showImportProgress(lines.length);
            
            // 批量搜索并添加歌曲
            let importedCount = 0;
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                const parts = line.split('-');
                
                if (parts.length >= 2) {
                    const songName = parts.slice(0, -1).join('-').trim();
                    const artistName = parts[parts.length - 1].trim();
                    
                    // 搜索歌曲
                    const result = await searchSongForImport(songName, artistName);
                    
                    if (result && result.id) {
                        // 检查是否已存在
                        if (!favorites.some(f => f.id === result.id)) {
                            favorites.push(result);
                            importedCount++;
                        }
                    }
                }
                
                // 更新进度
                updateImportProgress(i + 1, lines.length);
            }
            
            // 保存并更新UI
            localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
            renderList('favoriteList', favorites, 'favoriteCount', 'favorite');
            
            // 隐藏进度条
            hideImportProgress();
            
            alert(`导入完成！成功导入 ${importedCount} 首歌曲`);
        } catch (error) {
            console.error('导入失败:', error);
            alert('导入失败，请检查文件格式');
        }
        
        document.body.removeChild(input);
    };
    
    input.click();
}

// 搜索歌曲用于导入
async function searchSongForImport(songName, artistName) {
    try {
        const keyword = `${songName} ${artistName}`;
        const songs = await MusicAPI.search(keyword, 5);

        if (songs.length > 0) {
            // 优先匹配名称相似的
            const matchedSong = songs.find(s =>
                s.name.includes(songName) ||
                songName.includes(s.name) ||
                s.artist.some(a => a.includes(artistName))
            );

            return matchedSong || songs[0];
        }
    } catch (error) {
        console.error('搜索失败:', error);
    }
    
    return null;
}

// 显示导入进度条
function showImportProgress(total) {
    let progressContainer = document.getElementById('importProgressContainer');
    
    if (!progressContainer) {
        progressContainer = document.createElement('div');
        progressContainer.id = 'importProgressContainer';
        
        const progressText = document.createElement('div');
        progressText.id = 'importProgressText';
        progressText.textContent = `正在导入 0/${total}`;
        
        const progressBar = document.createElement('div');
        progressBar.id = 'importProgressFill';
        
        progressContainer.appendChild(progressText);
        progressContainer.appendChild(progressBar);
        document.body.appendChild(progressContainer);
    }
    
    progressContainer.style.display = 'block';
}

// 更新导入进度
function updateImportProgress(current, total) {
    const progressText = document.getElementById('importProgressText');
    const progressFill = document.getElementById('importProgressFill');
    
    if (progressText && progressFill) {
        const percentage = Math.round((current / total) * 100);
        progressText.textContent = `正在导入 ${current}/${total}`;
        // 使用伪元素的宽度来显示进度
        progressFill.style.setProperty('--progress-width', `${percentage}%`);
    }
}

// 隐藏导入进度条
function hideImportProgress() {
    const progressContainer = document.getElementById('importProgressContainer');
    if (progressContainer) {
        setTimeout(() => {
            if (progressContainer.parentNode) {
                progressContainer.parentNode.removeChild(progressContainer);
            }
        }, 500);
    }
}

// 修改initColumns函数，添加导入导出按钮
const originalInitColumns = initColumns;
initColumns = function() {
    originalInitColumns.call(this);
    
    // 在"我的喜欢"栏目添加按钮
    const favoriteColumn = document.querySelector('.column:nth-child(2) h3');
    if (favoriteColumn) {
        // 创建按钮容器
        const buttonContainer = document.createElement('div');
        buttonContainer.className = 'import-export-buttons';
        
        // 创建导入按钮
        const importButton = document.createElement('button');
        importButton.id = 'importPlaylistBtn';
        importButton.innerHTML = '<i class="fas fa-file-import"></i> 导入歌单';
        importButton.onclick = importPlaylist;
        
        // 创建导出按钮
        const exportButton = document.createElement('button');
        exportButton.id = 'exportPlaylistBtn';
        exportButton.innerHTML = '<i class="fas fa-file-export"></i> 导出歌单';
        exportButton.onclick = exportPlaylist;
        
        buttonContainer.appendChild(importButton);
        buttonContainer.appendChild(exportButton);
        
        // 将按钮插入到"我的喜欢"标题下方
        favoriteColumn.parentNode.insertBefore(buttonContainer, favoriteColumn.nextSibling);
    }
};

; (function() {
    /** 1. 升级进度条并注入音量条 **/
    function upgradeUI() {
        // 升级原有的进度条样式
        const progBar = document.getElementById('progressBar');
        if (progBar && !progBar.classList.contains('taboo-neon-slider')) {
            progBar.classList.add('taboo-neon-slider');
        }

        // 注入音量条（如果还没注入的话）
        if (!document.getElementById('tabooVolBox')) {
            const playerContent = document.querySelector('.player-content');
            if (playerContent) {
                const volBox = document.createElement('div');
                volBox.id = 'tabooVolBox';
                volBox.className = 'vol-container';
                volBox.innerHTML = `
                    <i class="fas fa-volume-up" style="color:var(--primary)"></i>
                    <input type="range" id="tabooVolInp" class="taboo-neon-slider" style="width:120px" min="0" max="100" value="80">
                    <span id="volumeVal">80</span>
                `;
                playerContent.appendChild(volBox);

                const vInp = document.getElementById('tabooVolInp');
                const vTxt = document.getElementById('volumeVal');
                const audio = document.getElementById('audioPlayer');

                if(audio) audio.volume = 0.8; // 默认 80%

                vInp.oninput = function() {
                    const val = this.value;
                    if(audio) audio.volume = val / 100;
                    vTxt.innerText = val;
                };
            }
        }
    }

    /** 2. 强力拖拽逻辑 **/
    function bindDrag() {
        const card = document.getElementById('lyricsCard');
        const header = card ? card.querySelector('.lyrics-header') : null;
        const grip = card ? card.querySelector('.lrc-grip') : null;

        if (!card || !header || card.dataset.dragReady === 'true') return;

        const POS_KEY = 'taboo_lrc_pos';
        const MAX_KEY = 'taboo_lrc_max';
        let dragId = null, startX = 0, startY = 0, baseLeft = 0, baseTop = 0, lastTouch = null;
        let lastUpTs = 0, lastUpX = 0, lastUpY = 0;

        const clampNum = (v, min, max) => Math.max(min, Math.min(max, v));
        const isMax = () => card.classList.contains('maximized');

        // 把卡片从“靠 CSS 定位”变成“left/top 像素定位”，移动端原本是左右拉伸，先固定成当前宽度
        function pinTo(left, top) {
            const r = card.getBoundingClientRect();
            const w = Math.min(r.width, window.innerWidth - 16);
            const h = r.height;
            const maxL = Math.max(8, window.innerWidth - w - 8);
            const maxT = Math.max(8, window.innerHeight - h - 8);
            const l = clampNum(left, 8, maxL);
            const t = clampNum(top, 8, maxT);
            card.style.width = w + 'px';
            card.style.left = l + 'px';
            card.style.top = t + 'px';
            card.style.right = 'auto';
            card.style.bottom = 'auto';
            card.style.transform = 'none';
        }

        function beginDrag(clientX, clientY) {
            const r = card.getBoundingClientRect();
            pinTo(r.left, r.top);
            const r2 = card.getBoundingClientRect();
            baseLeft = r2.left;
            baseTop = r2.top;
            startX = clientX;
            startY = clientY;
            card.classList.add('dragging');
        }

        function moveDrag(clientX, clientY) {
            pinTo(baseLeft + (clientX - startX), baseTop + (clientY - startY));
        }

        function resetLrcPos() {
            card.style.left = '';
            card.style.top = '';
            card.style.right = '';
            card.style.bottom = '';
            card.style.width = '';
            card.style.transform = '';
            try { localStorage.removeItem(POS_KEY); } catch (e) {}
            showToast('歌词框位置已复位');
        }

        function endDrag(e) {
            dragId = null;
            lastTouch = null;
            card.classList.remove('dragging');
            // 存 style 上的最终值，避免动画中途测量导致恢复位置偏移
            try {
                localStorage.setItem(POS_KEY, JSON.stringify({
                    left: parseFloat(card.style.left) || card.getBoundingClientRect().left,
                    top: parseFloat(card.style.top) || card.getBoundingClientRect().top,
                    width: Math.min(parseFloat(card.style.width) || card.getBoundingClientRect().width, window.innerWidth - 16),
                    vw: window.innerWidth
                }));
            } catch (err) {}
            // 握把/顶栏连点两下 = 复位到默认位置
            if (e && typeof e.clientX === 'number') {
                const now = Date.now();
                if (now - lastUpTs < 320 && Math.abs(e.clientX - lastUpX) < 12 && Math.abs(e.clientY - lastUpY) < 12) {
                    resetLrcPos();
                    lastUpTs = 0;
                    return;
                }
                lastUpTs = now; lastUpX = e.clientX; lastUpY = e.clientY;
            }
        }

        // 按钮/微调控件上按下不算拖动
        function isInteractive(target) {
            return !!(target && target.closest && target.closest('button, .lrc-shift, .lrc-shift-val'));
        }

        const handles = [grip, header].filter(Boolean);

        function onPointerDown(e) {
            if (isMax() || isInteractive(e.target)) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            dragId = e.pointerId;
            beginDrag(e.clientX, e.clientY);
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
            e.preventDefault();
        }
        function onPointerMove(e) {
            if (dragId === null || e.pointerId !== dragId) return;
            moveDrag(e.clientX, e.clientY);
            e.preventDefault();
        }
        function onPointerUp(e) {
            if (dragId === null || e.pointerId !== dragId) return;
            endDrag(e);
        }

        if (window.PointerEvent) {
            handles.forEach(function (el) {
                el.addEventListener('pointerdown', onPointerDown, { passive: false });
                el.addEventListener('pointermove', onPointerMove, { passive: false });
                el.addEventListener('pointerup', onPointerUp);
                el.addEventListener('pointercancel', function (e) { if (dragId !== null) endDrag(e); });
            });
        } else {
            handles.forEach(function (el) {
                el.addEventListener('touchstart', function (e) {
                    if (isMax() || isInteractive(e.target) || !e.touches.length) return;
                    lastTouch = e.touches[0];
                    beginDrag(lastTouch.clientX, lastTouch.clientY);
                    e.preventDefault();
                }, { passive: false });
                el.addEventListener('touchmove', function (e) {
                    if (!lastTouch || !e.touches.length) return;
                    moveDrag(e.touches[0].clientX, e.touches[0].clientY);
                    e.preventDefault();
                }, { passive: false });
                el.addEventListener('touchend', function () { if (lastTouch) endDrag(); });
                el.addEventListener('touchcancel', function () { if (lastTouch) endDrag(); });
                el.addEventListener('mousedown', function (e) {
                    if (isMax() || isInteractive(e.target) || e.button !== 0) return;
                    beginDrag(e.clientX, e.clientY);
                    e.preventDefault();
                });
            });
            document.addEventListener('mousemove', function (e) {
                if (!card.classList.contains('dragging')) return;
                moveDrag(e.clientX, e.clientY);
            });
            document.addEventListener('mouseup', function () {
                if (card.classList.contains('dragging')) endDrag();
            });
        }

        // 恢复上次拖到的位置（屏幕宽度变化超过 60px 就作废，避免换设备/旋转后飘到屏幕外）
        try {
            const pos = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
            if (pos && typeof pos.left === 'number' && typeof pos.top === 'number'
                && (!pos.vw || Math.abs(pos.vw - window.innerWidth) <= 60)) {
                pinTo(pos.left, pos.top);
            }
        } catch (e) {}

        // 恢复上一次的最大化状态
        try {
            if (localStorage.getItem(MAX_KEY) === '1' && typeof window.applyLrcMaxState === 'function') {
                window.applyLrcMaxState(true, true);
            }
        } catch (e) {}

        // 旋转屏幕/改窗口大小后重新夹回可视区（最大化状态下交给 CSS）
        function reclamp() {
            if (isMax() || !card.style.left) return;
            const r = card.getBoundingClientRect();
            pinTo(r.left, r.top);
        }
        window.addEventListener('resize', reclamp);
        window.addEventListener('orientationchange', function () { setTimeout(reclamp, 300); });

        card.dataset.dragReady = 'true';
    }
    // 每秒巡检一次，确保动态显示出的元素也能被捕获
    setInterval(() => {
        upgradeUI();
        const card = document.getElementById('lyricsCard');
        if (card && window.getComputedStyle(card).display !== 'none') {
            bindDrag();
        }
    }, 1000);
})();