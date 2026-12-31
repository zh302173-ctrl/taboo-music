<?php
/**
 * taboo 在线音乐 - 音源网关 v2
 * 音源：闻野音乐（MusicFree 插件 v1.0.0）
 *   搜索：https://search.kuwo.cn/r.s      （酷我，分页 rn=20）
 *   直链：https://nmobi.kuwo.cn/mobi.s    （convert_url_with_sign 官方签名，无需中转）
 *   歌词：网易云 api/search/get/web + api/song/lyric
 * 兜底：酷我取不到时回退旧音源 dm.jfjt.cc（网易云通道），保证老收藏仍可播
 *
 * 用法：
 *   source.php?action=search&keywords=周杰伦&offset=0&limit=100
 *   source.php?action=song&id=228908&level=exhigh
 *   source.php?action=lyric&name=晴天&artist=周杰伦
 */

error_reporting(0);
@ini_set('memory_limit', '192M');
@set_time_limit(40);          // 虚拟主机默认 30s 容易被 FastCGI 掐断，留一点余量
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

const SP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const KW_SEARCH = 'https://search.kuwo.cn/r.s';
const KW_MOBI   = 'https://nmobi.kuwo.cn/mobi.s';
const KW_SOURCE = 'kwplayercar_ar_6.0.0.9_B_jiakong_vh.apk';
const KW_USER   = '7e09dbb97053f47e';
const KW_PAGE   = 20;           // 酷我每页固定 20 条
const KW_MAX_PAGES = 5;         // 单次搜索最多抓 5 页（100 首），继续翻页时再往后推

const NA_SEARCH = 'https://music.163.com/api/search/get/web';
const NA_LYRIC  = 'https://music.163.com/api/song/lyric';

const JY_API = 'https://dm.jfjt.cc/Song_V1';   // 旧音源兜底

const SP_TTL_URL    = 300;      // 直链缓存 5 分钟
const SP_TTL_SEARCH = 1800;     // 搜索结果缓存 30 分钟
const SP_TTL_LYRIC  = 86400;    // 歌词缓存 1 天

define('SP_CACHE_DIR', __DIR__ . '/cache');

/* ==================== 基础工具 ==================== */

function sp_out($data, $code = 200)
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function sp_fail($msg, $code = 400, $extra = [])
{
    sp_out(array_merge(['success' => false, 'message' => $msg], $extra), $code);
}

/** 单条 http(s) 请求 */
function sp_http($url, $opts = [])
{
    $method  = isset($opts['method']) ? strtoupper($opts['method']) : 'GET';
    $headers = isset($opts['headers']) ? $opts['headers'] : [];
    $body    = isset($opts['body']) ? $opts['body'] : null;
    $timeout = isset($opts['timeout']) ? (int) $opts['timeout'] : 10;
    $range   = isset($opts['range']) ? $opts['range'] : null;

    $ch = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL            => $url,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS      => 5,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_SSL_VERIFYPEER => false,
        CURLOPT_SSL_VERIFYHOST => false,
        CURLOPT_ENCODING       => 'gzip, deflate',
        CURLOPT_USERAGENT      => SP_UA,
        CURLOPT_HTTPHEADER     => $headers,
    ]);
    if ($method === 'POST') {
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body === null ? '' : $body);
    }
    if ($range !== null) {
        curl_setopt($ch, CURLOPT_RANGE, $range);
    }

    $resp = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return [$code, $resp === false ? '' : (string) $resp];
}

/** 并发 http 请求（分批，避免把虚拟主机的 PHP 进程和上游一起压垮） */
function sp_http_multi(array $urls, array $headers, $timeout = 10, $batch = 3)
{
    $out = [];
    $chunks = array_chunk($urls, max(1, (int) $batch), true);
    foreach ($chunks as $chunk) {
        $mh = curl_multi_init();
        $handles = [];
        foreach ($chunk as $i => $url) {
            $ch = curl_init();
            curl_setopt_array($ch, [
                CURLOPT_URL            => $url,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_MAXREDIRS      => 3,
                CURLOPT_TIMEOUT        => $timeout,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_SSL_VERIFYPEER => false,
                CURLOPT_SSL_VERIFYHOST => false,
                CURLOPT_ENCODING       => 'gzip, deflate',
                CURLOPT_USERAGENT      => SP_UA,
                CURLOPT_HTTPHEADER     => $headers,
            ]);
            curl_multi_add_handle($mh, $ch);
            $handles[$i] = $ch;
        }

        $running = 0;
        do {
            curl_multi_exec($mh, $running);
            if ($running > 0) {
                curl_multi_select($mh, 1.0);
            }
        } while ($running > 0);

        foreach ($handles as $i => $ch) {
            $out[$i] = [(int) curl_getinfo($ch, CURLINFO_HTTP_CODE), (string) curl_multi_getcontent($ch)];
            curl_multi_remove_handle($mh, $ch);
            curl_close($ch);
        }
        curl_multi_close($mh);
    }
    ksort($out);
    return $out;
}

function sp_cache_get($key, $ttl)
{
    $file = SP_CACHE_DIR . '/' . md5($key) . '.json';
    if (!is_file($file) || (time() - filemtime($file)) > $ttl) {
        return null;
    }
    $data = json_decode((string) @file_get_contents($file), true);
    return is_array($data) ? $data : null;
}

function sp_cache_set($key, $data)
{
    if (!is_dir(SP_CACHE_DIR)) {
        @mkdir(SP_CACHE_DIR, 0755, true);
    }
    @file_put_contents(SP_CACHE_DIR . '/' . md5($key) . '.json', json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    // 虚拟主机空间只有 100MB，缓存不能无限长，偶尔清理一次最旧的
    if (mt_rand(1, 20) === 1) {
        sp_cache_gc();
    }
}

/** 缓存目录自我清理：超过 300 个文件或 8MB 就删掉最旧的一半 */
function sp_cache_gc($maxFiles = 300, $maxBytes = 8388608)
{
    $files = @glob(SP_CACHE_DIR . '/*.json');
    if (!$files || !is_array($files)) {
        return;
    }
    $total = 0;
    $stats = [];
    foreach ($files as $f) {
        $size = (int) @filesize($f);
        $total += $size;
        $stats[] = ['f' => $f, 't' => (int) @filemtime($f), 's' => $size];
    }
    if (count($files) <= $maxFiles && $total <= $maxBytes) {
        return;
    }
    usort($stats, function ($a, $b) { return $a['t'] - $b['t']; });   // 最旧的排前面
    $drop = (int) ceil(count($stats) / 2);
    for ($i = 0; $i < $drop; $i++) {
        @unlink($stats[$i]['f']);
    }
}

/** 去掉 BOM、单引号 JSON、HTML 实体，尽量解析出数组 */
function sp_json($text)
{
    $t = trim((string) $text);
    if ($t === '') {
        return null;
    }
    // 去掉开头的空白与 BOM（酷我部分接口会带）
    $t = preg_replace('/^[\s\x{FEFF}]+/u', '', $t);
    $json = json_decode($t, true);
    if (is_array($json)) {
        return $json;
    }
    $start = strpos($t, '{');
    $end   = strrpos($t, '}');
    if ($start !== false && $end !== false && $end > $start) {
        $t = substr($t, $start, $end - $start + 1);
    }
    $json = json_decode($t, true);
    if (!is_array($json)) {
        $json = json_decode(str_replace("'", '"', $t), true);
    }
    return is_array($json) ? $json : null;
}

function sp_clean($s)
{
    $s = (string) $s;
    $s = str_replace(['\\u0026', '&nbsp;'], ['&', ' '], $s);
    $s = html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    return trim(preg_replace('/[\x{00A0}\s]+/u', ' ', $s));
}

function sp_https($url)
{
    return preg_replace('#^http://#i', 'https://', (string) $url);
}

/* ==================== 搜索：酷我 ==================== */

function sp_kw_search_url($kw, $pn)
{
    return KW_SEARCH . '?' . http_build_query([
        'all'                => $kw,
        'ft'                 => 'music',
        'itemset'            => 'web_2013',
        'client'             => 'kt',
        'pn'                 => $pn,
        'rn'                 => KW_PAGE,
        'rformat'            => 'json',
        'encoding'           => 'utf8',
        'vipver'             => 1,
        'show_copyright_off' => 1,
        'pcmp4'              => 1,
        'isbang'             => 1,
        'mobi'               => 1,
    ]);
}

function sp_kw_headers()
{
    return [
        'Referer: https://www.kuwo.cn/',
        'Accept: */*',
    ];
}

function sp_kw_item($raw)
{
    if (!is_array($raw)) {
        return null;
    }
    $rid = (string) (isset($raw['MUSICRID']) ? $raw['MUSICRID'] : '');
    $rid = preg_replace('/^MUSIC_/', '', $rid);
    if ($rid === '' || $rid === '0') {
        $rid = (string) (isset($raw['DC_TARGETID']) ? $raw['DC_TARGETID'] : '');
    }
    $name = sp_clean(isset($raw['SONGNAME']) ? $raw['SONGNAME'] : (isset($raw['NAME']) ? $raw['NAME'] : ''));
    if ($rid === '' || $rid === '0' || $name === '') {
        return null;
    }

    $artistRaw = sp_clean(isset($raw['ARTIST']) ? $raw['ARTIST'] : '');
    $artistRaw = str_replace('&nbsp;', ' ', $artistRaw);
    $artists   = array_values(array_filter(array_map('trim', preg_split('/[&、]/u', $artistRaw))));

    $pic = '';
    if (!empty($raw['web_albumpic_short'])) {
        $pic = 'https://img4.kuwo.cn/star/albumcover/' . ltrim((string) $raw['web_albumpic_short'], '/');
    } elseif (!empty($raw['pic'])) {
        $pic = 'https://img4.kuwo.cn/star/albumcover/' . ltrim((string) $raw['pic'], '/');
    }

    $duration = isset($raw['DURATION']) ? (int) $raw['DURATION'] : 0;

    return [
        'id'       => $rid,
        'name'     => $name,
        'artist'   => $artists ? $artists : ['未知歌手'],
        'album'    => sp_clean(isset($raw['ALBUM']) ? $raw['ALBUM'] : ''),
        'pic'      => $pic,
        'duration' => $duration,
        'source'   => 'kw',
    ];
}

function sp_action_search()
{
    $kw = '';
    foreach (['keywords', 'kw', 'all', 's', 'keyword'] as $k) {
        if (!empty($_GET[$k])) {
            $kw = trim((string) $_GET[$k]);
            break;
        }
    }
    if ($kw === '') {
        sp_fail('缺少搜索关键词', 400);
    }

    // offset / limit 对齐到 20 的整数倍（酷我分页单位）
    $offset = isset($_GET['offset']) ? max(0, (int) $_GET['offset']) : 0;
    $limit  = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
    $limit  = max(KW_PAGE, min(KW_MAX_PAGES * KW_PAGE, $limit));   // 单次最多 100 首，总量不设上限（靠 offset 往后推）
    $offset = intdiv($offset, KW_PAGE) * KW_PAGE;
    $limit  = intdiv($limit + KW_PAGE - 1, KW_PAGE) * KW_PAGE;

    $firstPage = intdiv($offset, KW_PAGE);
    $pageCount = min(KW_MAX_PAGES, intdiv($limit, KW_PAGE));       // 每次请求各自独立，offset 可无限往后推
    if ($pageCount < 1) {
        sp_out(['success' => true, 'total' => 0, 'offset' => $offset, 'limit' => $limit, 'songs' => [], 'hasMore' => false, 'cached' => false]);
    }

    $cacheKey = 'kwsearch|' . $kw . '|' . $offset . '|' . $limit;
    $cached = sp_cache_get($cacheKey, SP_TTL_SEARCH);
    if ($cached !== null && !isset($_GET['dbg'])) {
        $cached['cached'] = true;
        sp_out($cached);
    }

    $urls = [];
    for ($i = 0; $i < $pageCount; $i++) {
        $urls[] = sp_kw_search_url($kw, $firstPage + $i);
    }
    $responses = sp_http_multi($urls, sp_kw_headers(), 12);

    $songs = [];
    $total = 0;
    $endHit = false;
    foreach ($responses as $idx => $pair) {
        if ($endHit) {
            break;
        }
        list($code, $body) = $pair;
        if ($code !== 200 || $body === '') {
            continue;
        }
        $json = sp_json($body);
        if ($json === null) {
            continue;
        }
        if ($idx === 0) {
            if (isset($json['TOTAL'])) {
                $total = (int) $json['TOTAL'];
            } elseif (isset($json['HIT'])) {
                $total = (int) $json['HIT'];
            }
        }
        $list = isset($json['abslist']) && is_array($json['abslist']) ? $json['abslist'] : [];
        $got = 0;
        foreach ($list as $raw) {
            $item = sp_kw_item($raw);
            if ($item) {
                $songs[] = $item;
                $got++;
            }
        }
        if ($got < KW_PAGE) {
            $endHit = true;  // 本页不满，说明已到最后一页
        }
    }

    if ($total < count($songs) + $offset) {
        $total = count($songs) + $offset;
    }

    $result = [
        'success' => true,
        'total'   => $total,
        'offset'  => $offset,
        'limit'   => $limit,
        'songs'   => $songs,
        'hasMore' => !$endHit && count($songs) > 0,
        'cached'  => false,
    ];
    sp_cache_set($cacheKey, $result);
    sp_out($result);
}

/* ==================== 取流：酷我官方签名 ==================== */

function sp_kw_br($level)
{
    $level = strtolower((string) $level);
    if ($level === 'low' || $level === 'standard' || $level === '128k') {
        return '128kmp3';
    }
    return '320kmp3';   // exhigh / high / super / lossless 统一走 320k
}

function sp_kw_url($rid, $br)
{
    $url = KW_MOBI . '?' . http_build_query([
        'f'      => 'web',
        'type'   => 'convert_url_with_sign',
        'br'     => $br,
        'rid'    => $rid,
        'source' => KW_SOURCE,
        'user'   => KW_USER,
    ]);

    list($code, $text) = sp_http($url, ['timeout' => 10, 'headers' => sp_kw_headers()]);
    if ($code !== 200 || trim($text) === '') {
        return '';
    }
    if (preg_match('#^https?://#i', trim($text))) {
        return sp_https(trim($text));
    }
    $json = sp_json($text);
    if ($json === null || empty($json['data']['url'])) {
        return '';
    }
    // 境外 IP（美国机房）会被酷我塞一个几十 KB 的 aac 占位文件：format=aac / bitrate=1，
    // 这种不是正片，判掉走同名兜底，免得前端播 3 秒就没声
    $kwFmt = isset($json['data']['format']) ? strtolower((string) $json['data']['format']) : '';
    $kwBr  = isset($json['data']['bitrate']) ? (int) $json['data']['bitrate'] : 0;
    if ($kwFmt === 'aac' || $kwBr < 128) {
        return '';
    }
    $signed = sp_https(str_replace('\\u0026', '&', (string) $json['data']['url']));
    // 酷我在无版权时会返回字符串 "None"，必须过滤
    if (!preg_match('#^https?://#i', $signed)) {
        return '';
    }
    return $signed;
}

/** 兜底：旧音源（网易云通道），让早期收藏的歌曲仍能播 */
function sp_jy_url($id, $level)
{
    $level = strtolower((string) $level);
    $allow = ['standard', 'exhigh', 'lossless', 'hires', 'sky', 'jyeffect', 'jymaster'];
    if (!in_array($level, $allow, true)) {
        $level = 'exhigh';
    }
    foreach (array_unique([$level, 'standard']) as $lv) {
        list($code, $resp) = sp_http(JY_API, [
            'method'  => 'POST',
            'body'    => http_build_query(['url' => $id, 'level' => $lv, 'type' => 'json']),
            'timeout' => 8,
            'headers' => ['Referer: https://dm.jfjt.cc/', 'Content-Type: application/x-www-form-urlencoded'],
        ]);
        if ($code !== 200 || $resp === '') {
            continue;
        }
        $json = sp_json($resp);
        if (!empty($json['data']['url'])) {
            return sp_https((string) $json['data']['url']);
        }
    }
    return '';
}

function sp_action_song()
{
    $id = isset($_GET['id']) ? trim((string) $_GET['id']) : '';
    if ($id === '' || !preg_match('/^\d+$/', $id)) {
        sp_fail('无效的歌曲 ID', 400);
    }
    $level  = isset($_GET['level']) ? (string) $_GET['level'] : 'exhigh';
    // source=kw 走酷我；缺省视为旧音源（网易云）的老收藏，避免同号串歌
    $source = isset($_GET['source']) ? strtolower(trim((string) $_GET['source'])) : 'wy';

    $name   = isset($_GET['name']) ? sp_clean($_GET['name']) : '';
    $artist = isset($_GET['artist']) ? sp_clean($_GET['artist']) : '';
    $firstArtist = ($artist !== '') ? trim(preg_split('/[&、,，\/]/u', $artist)[0]) : '';
    $duration = isset($_GET['duration']) ? (int) $_GET['duration'] : 0;
    $kwBr = sp_kw_br($level);

    $cacheKey = 'songurl3|' . $source . '|' . $id . '|' . $kwBr . '|' . md5($name . '|' . $firstArtist);
    $cached = sp_cache_get($cacheKey, SP_TTL_URL);
    if ($cached !== null && !empty($cached['url']) && preg_match('#^https?://#i', $cached['url'])) {
        $cached['cached'] = true;
        sp_out($cached);
    }

    $url = '';
    $notice = '';
    if ($source === 'kw' || $source === 'kuwo') {
        $sourceName = 'kuwo';
        $url = sp_kw_url($id, $kwBr);
    } else {
        $sourceName = 'fish_music';
        $url = sp_jy_url($id, $level);
    }

    // 原曲拿不到（VIP / 服务器所在地区被酷我 IP 封锁）→ 换成同名的可播版本
    if ($url === '' && $name !== '') {
        $cands = sp_na_match_ids($name, $firstArtist, 5, $duration);
        $tried = 0;
        foreach ($cands as $cand) {
            if ((string) $cand['id'] === (string) $id && $source !== 'kw' && $source !== 'kuwo') {
                continue;
            }
            if (++$tried > 4) {
                break;
            }
            $alt = sp_jy_url($cand['id'], $level);
            if ($alt !== '') {
                $url = $alt;
                $sourceName = 'netease';
                $notice = '原唱版权受限，已切换「' . $cand['name'] . ' - ' . $cand['artist'] . '」版本';
                break;
            }
        }
    }

    if ($url === '') {
        sp_fail('该曲版权受限，暂无可用播放地址', 502, ['id' => $id, 'source' => $sourceName]);
    }

    $result = [
        'success' => true,
        'id'      => $id,
        'url'     => $url,
        'level'   => $kwBr,
        'source'  => $sourceName,
        'notice'  => $notice,
        'cached'  => false,
    ];
    sp_cache_set($cacheKey, $result);
    sp_out($result);
}

/* ==================== 歌词：网易云 ==================== */

function sp_na_headers()
{
    return [
        'Referer: https://music.163.com/',
        'Cookie: appver=2.0.2',
    ];
}

/** 酷我歌词：按 rid 直接取，格式化成标准 LRC */
function sp_kw_lyric($rid)
{
    $url = 'https://m.kuwo.cn/newh5/singles/songinfoandlrc?musicId=' . $rid . '&httpsStatus=1';
    list($code, $body) = sp_http($url, ['timeout' => 10, 'headers' => ['Referer: https://www.kuwo.cn/', 'Accept: */*']]);
    if ($code !== 200 || $body === '') {
        return '';
    }
    $json = sp_json($body);
    if (empty($json['data']['lrclist']) || !is_array($json['data']['lrclist'])) {
        return '';
    }
    $lines = [];
    foreach ($json['data']['lrclist'] as $row) {
        $text = isset($row['lineLyric']) ? sp_clean($row['lineLyric']) : '';
        $sec  = isset($row['time']) ? (float) $row['time'] : 0;
        if ($text === '') {
            continue;
        }
        $lines[] = sprintf('[%02d:%05.2f]%s', (int) floor($sec / 60), $sec - floor($sec / 60) * 60, $text);
    }
    return count($lines) > 3 ? implode("\n", $lines) : '';
}

/** 歌名归一化：去掉尾部括号标注（(Live)、（节奏版）之类）和空白，用来跨平台比对同名版本 */
function sp_norm_name($name)
{
    $n = sp_clean($name);
    $n = preg_replace('/\s*[\(\（\[【].*?[\)\）\]】]\s*$/u', '', $n);
    $n = preg_replace('/\s+/u', '', $n);
    return trim((string) $n);
}

/** 酷我按歌名找同一首歌的其它版本取歌词（本曲 rid 没配词时用；优先同歌手、时长对齐） */
function sp_kw_lyric_by_name($name, $firstArtist, $duration = 0)
{
    $kwName = sp_norm_name($name);
    if ($kwName === '') {
        return '';
    }
    $keywords = [];
    if ($firstArtist !== '') {
        $keywords[] = $kwName . ' ' . $firstArtist;
    }
    $keywords[] = $kwName;

    $cands = [];
    foreach ($keywords as $kw) {
        list($code, $body) = sp_http(sp_kw_search_url($kw, 0), ['timeout' => 10, 'headers' => sp_kw_headers()]);
        if ($code !== 200 || $body === '') {
            continue;
        }
        $json = sp_json($body);
        if (empty($json['abslist']) || !is_array($json['abslist'])) {
            continue;
        }
        foreach ($json['abslist'] as $row) {
            $rid = str_replace('MUSIC_', '', (string) (isset($row['MUSICRID']) ? $row['MUSICRID'] : ''));
            if (!preg_match('/^\d+$/', $rid)) {
                continue;
            }
            if (sp_norm_name(isset($row['SONGNAME']) ? $row['SONGNAME'] : '') !== $kwName) {
                continue;
            }
            $art = sp_clean(isset($row['ARTIST']) ? $row['ARTIST'] : '');
            $dur = (int) (isset($row['DURATION']) ? $row['DURATION'] : 0);
            $artistHit = ($firstArtist !== '' && mb_strpos($art, $firstArtist) !== false);
            $diff = ($duration > 0 && $dur > 0) ? abs($dur - $duration) : 999;
            // 既不是同一歌手、时长也不接近，就别冒险拿别人的词
            if (!$artistHit && $diff > 10) {
                continue;
            }
            $cands[$rid] = ($artistHit ? 10 : 0) + ($diff <= 3 ? 6 : ($diff <= 10 ? 3 : 0));
        }
        if ($cands) {
            break;
        }
    }
    if (!$cands) {
        return '';
    }
    arsort($cands);
    $tried = 0;
    foreach ($cands as $rid => $score) {
        if (++$tried > 3) {
            break;
        }
        $lrc = sp_kw_lyric((string) $rid);
        if ($lrc !== '') {
            return $lrc;
        }
    }
    return '';
}
/** 网易云 cloudsearch 按歌名+歌手找候选 ID，按匹配度排序（原唱优先，翻唱/伴奏靠后） */
function sp_na_match_ids($name, $firstArtist, $limit = 6, $duration = 0)
{
    if ($name === '') {
        return [];
    }
    $normName = sp_norm_name($name);
    if ($normName === '') { return []; }
    $keyword = $firstArtist !== '' ? $normName . ' ' . $firstArtist : $normName;
    list($code, $body) = sp_http('https://music.163.com/api/cloudsearch/pc', [
        'method'  => 'POST',
        'body'    => http_build_query(['s' => $keyword, 'type' => 1, 'limit' => 20, 'offset' => 0, 'total' => 'true']),
        'timeout' => 10,
        'headers' => array_merge(sp_na_headers(), [
            'Content-Type: application/x-www-form-urlencoded',
            'Cookie: os=pc; appver=8.9.70; channel=netease;',
        ]),
    ]);
    if ($code !== 200 || $body === '') {
        return [];
    }
    $json = sp_json($body);
    $list = (!empty($json['result']['songs']) && is_array($json['result']['songs'])) ? $json['result']['songs'] : [];
    if (!$list) {
        return [];
    }
    $badWords = ['翻唱', '原唱', 'cover', 'Cover', 'COVER', '伴奏', '纯音乐', '钢琴', '吉他', '八音盒', '童声',
                 'DJ', 'dj', '女声', '男声', '抖音', '热搜', '片段', '试听', 'KTV', 'ktv', '串烧', '铃声', 'remix', 'Remix'];

    $scored = [];
    foreach ($list as $song) {
        $rawName = sp_clean(isset($song['name']) ? $song['name'] : '');
        $score = 0;
        $songName = sp_norm_name($rawName);  // 归一化：去尾部括号标注与空白
        if ($songName === $normName) {
            $score += 6;
        } elseif (mb_strlen($normName) >= 3 && mb_strlen($songName) >= 3 && mb_strpos($songName, $normName) !== false) {
            $score += 2;
        }
        foreach ($badWords as $w) {
            if (mb_strpos($rawName, $w) !== false) {
                $score -= 6;
                break;
            }
        }
        $singers = '';
        $ar = !empty($song['ar']) ? $song['ar'] : (!empty($song['artists']) ? $song['artists'] : []);
        foreach ($ar as $a) {
            $singers .= sp_clean(isset($a['name']) ? $a['name'] : '') . ' ';
        }
        if ($firstArtist !== '' && trim($singers) === $firstArtist) {
            $score += 10;
        } elseif ($firstArtist !== '' && mb_strpos($singers, $firstArtist) !== false) {
            $score += 5;
        }
        // 时长对齐（酷我给的秒数与网易云毫秒数比对），片段/剪辑版自然被压下去
        if ($duration > 0 && !empty($song['dt'])) {
            $diff = abs((int) $song['dt'] / 1000 - $duration);
            if ($diff <= 4) {
                $score += 4;
            } elseif ($diff >= 60) {
                $score -= 5;
            }
        }
        if (!empty($song['privilege']['fee']) && (int) $song['privilege']['fee'] === 1) {
            $score -= 2;   // VIP 曲优先级降低，让我们更容易拿到能播的版本
        }
        if (!empty($song['id'])) {
            $scored[] = [
                's'      => $score,
                'id'     => $song['id'],
                'name'   => $songName,
                'artist' => trim($singers),
                'dt'     => !empty($song['dt']) ? (int) $song['dt'] : 0,
            ];
        }
    }
    usort($scored, function ($a, $b) { return $b['s'] - $a['s']; });

    $out = [];
    foreach (array_slice($scored, 0, $limit) as $row) {
        $out[] = $row;
    }
    return $out;
}

/** 网易云歌词：cloudsearch 找同名同歌手，再取 lyric */
function sp_na_lyric_by_name($name, $firstArtist, $duration = 0)
{
    $qName = sp_norm_name($name);
    foreach (sp_na_match_ids($name, $firstArtist, 6, $duration) as $cand) {
        // 硬门槛：歌名归一化后必须一致（或互相包含），再叠加「歌手对得上 或 时长差 8 秒内」
        // 不满足就跳过，宁可显示“暂无歌词”，也绝不把别人的词塞进来
        $candName  = sp_norm_name(isset($cand['name']) ? $cand['name'] : '');
        $nameHit   = ($qName !== '' && $candName !== '' && ($candName === $qName
                      || (mb_strlen($qName) >= 3 && mb_strpos($candName, $qName) !== false)
                      || (mb_strlen($candName) >= 3 && mb_strpos($qName, $candName) !== false)));
        $artistHit = ($firstArtist !== '' && isset($cand['artist']) && mb_strpos((string) $cand['artist'], $firstArtist) !== false);
        $durHit    = ($duration > 0 && !empty($cand['dt']) && abs((int) $cand['dt'] / 1000 - $duration) <= 8);
        if (!$nameHit || (!$artistHit && !$durHit)) {
            continue;
        }
        list($lc, $lb) = sp_http('https://music.163.com/api/song/lyric?id=' . $cand['id'] . '&lv=1&tv=-1', [
            'timeout' => 8, 'headers' => sp_na_headers(),
        ]);
        if ($lc !== 200) {
            continue;
        }
        $lj = sp_json($lb);
        $text = (!empty($lj['lrc']['lyric'])) ? (string) $lj['lrc']['lyric'] : '';
        if (mb_strlen($text) > 50) {
            return $text;
        }
    }
    return '';
}

function sp_action_lyric()
{
    $id     = isset($_GET['id']) ? trim((string) $_GET['id']) : '';
    $name   = isset($_GET['name']) ? sp_clean($_GET['name']) : '';
    $artist = isset($_GET['artist']) ? sp_clean($_GET['artist']) : '';
    $source = isset($_GET['source']) ? strtolower(trim((string) $_GET['source'])) : 'wy';
    $duration = isset($_GET['duration']) ? (int) $_GET['duration'] : 0;

    if ($id === '' && $name === '') {
        sp_fail('缺少歌曲信息', 400);
    }
    $firstArtist = trim(preg_split('/[&、,，\/]/u', $artist)[0]);

    $keyBase = ($source === 'kw' || $source === 'kuwo') ? ('kw|' . $id) : ('wy|' . $id . '|' . $name . '|' . $firstArtist);
    $cacheKey = 'lyric2|' . $keyBase;
    $cached = sp_cache_get($cacheKey, SP_TTL_LYRIC);
    if ($cached !== null && !isset($_GET['dbg'])) {
        $cached['cached'] = true;
        sp_out($cached);
    }

    $lyric = '';
    $trace = [];
    if (($source === 'kw' || $source === 'kuwo') && $id !== '' && preg_match('/^\d+$/', $id)) {
        $lyric = sp_kw_lyric($id);
        // 这一版没配歌词（网络歌手/AI 曲很常见）→ 去酷我找同一首歌的其它版本拿词
        if ($lyric === '') {
            $lyric = sp_kw_lyric_by_name($name, $firstArtist, $duration);
        }
    }
    $trace['kw'] = mb_strlen($lyric);
    // 网易云曲目：有 id 就按 id 精确取，别再做名字模糊匹配
    if ($lyric === '' && $source !== 'kw' && $source !== 'kuwo' && $id !== '' && preg_match('/^\d+$/', $id)) {
        list($lc, $lb) = sp_http('https://music.163.com/api/song/lyric?id=' . $id . '&lv=1&tv=-1', [
            'timeout' => 8, 'headers' => sp_na_headers(),
        ]);
        if ($lc === 200) {
            $lj = sp_json($lb);
            $lyric = (!empty($lj['lrc']['lyric'])) ? (string) $lj['lrc']['lyric'] : '';
        }
    }
    $trace['wyid'] = mb_strlen($lyric);
    // 兜底：网易云按歌名+歌手匹配（也是早期网易云收藏的歌词来源）
    if ($lyric === '' && $name !== '') {
        $lyric = sp_na_lyric_by_name($name, $firstArtist, $duration);
    }

    $trace['name'] = mb_strlen($lyric);
    $result = ['success' => true, 'lyric' => $lyric, 'cached' => false];
    if (isset($_GET['dbg'])) { $result['trace'] = $trace; }
    if ($lyric !== '') {
        sp_cache_set($cacheKey, $result);   // 空歌词不缓存，避免一次抖动锁死
    }
    sp_out($result);
}

/* ==================== 路由 ==================== */

$action = isset($_GET['action']) ? strtolower(trim((string) $_GET['action'])) : '';

switch ($action) {
    case 'search':
    case 'cloudsearch':
        sp_action_search();
        break;

    case 'song':
    case 'url':
    case 'music':
        sp_action_song();
        break;

    case 'lyric':
    case 'lrc':
        sp_action_lyric();
        break;

    case 'ping':
        sp_out([
            'success' => true,
            'time'    => time(),
            'source'  => '闻野音乐 (MusicFree 插件 v1.0.0)',
            'search'  => 'kuwo',
            'url'     => 'kuwo-signed + fish_music 兜底',
            'lyric'   => 'netease',
        ]);
        break;

    default:
        sp_fail('未知的 action，请使用 search / song / lyric', 400);
}
