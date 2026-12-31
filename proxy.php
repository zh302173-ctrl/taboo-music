<?php
/**
 * 兼容旧前端（wx.js 微信后台播放）的取流代理
 * 与 source.php 同一音源：酷我官方签名直链，失败回退旧音源
 * 返回格式保持旧版： { success: true, data: { url: "..." } }
 */
error_reporting(0);
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$id = isset($_GET['id']) ? trim((string) $_GET['id']) : '';
if ($id === '' || !preg_match('/^\d+$/', $id)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => '无效的音乐ID']);
    exit;
}
// source=kw 走酷我；缺省按旧音源（网易云）处理，避免同号串歌
$source = isset($_GET['source']) ? strtolower(trim((string) $_GET['source'])) : 'wy';
$isKw = ($source === 'kw' || $source === 'kuwo');
$name   = isset($_GET['name']) ? trim((string) $_GET['name']) : '';
$artist = isset($_GET['artist']) ? trim((string) $_GET['artist']) : '';
$firstArtist = ($artist !== '') ? trim(preg_split('/[&、,，\/]/u', $artist)[0]) : '';

$UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
$cacheDir = __DIR__ . '/cache';
$cacheFile = $cacheDir . '/px2_' . ($isKw ? 'kw' : 'wy') . '_' . $id . '_' . substr(md5($name . '|' . $firstArtist), 0, 8) . '.json';
$cacheTtl = 300;

if (is_file($cacheFile) && (time() - filemtime($cacheFile)) < $cacheTtl) {
    $json = json_decode((string) @file_get_contents($cacheFile), true);
    if (is_array($json) && !empty($json['data']['url'])) {
        $json['cached'] = true;
        echo json_encode($json, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

function px_get($url, $timeout = 10)
{
    global $UA;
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
        CURLOPT_USERAGENT      => $UA,
        CURLOPT_HTTPHEADER     => ['Referer: https://www.kuwo.cn/', 'Accept: */*'],
    ]);
    $resp = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return [$code, $resp === false ? '' : (string) $resp];
}

function px_json($text)
{
    $t = trim((string) $text);
    if ($t === '') return null;
    if (strncmp($t, "\xEF\xBB\xBF", 3) === 0) $t = substr($t, 3);
    $j = json_decode($t, true);
    if (is_array($j)) return $j;
    $s = strpos($t, '{'); $e = strrpos($t, '}');
    if ($s !== false && $e !== false && $e > $s) $t = substr($t, $s, $e - $s + 1);
    $j = json_decode($t, true);
    if (!is_array($j)) $j = json_decode(str_replace("'", '"', $t), true);
    return is_array($j) ? $j : null;
}

function px_https($url)
{
    return preg_replace('#^http://#i', 'https://', (string) $url);
}

/* 1. 酷我官方签名直链（source=kw） */
$url = '';
if ($isKw) {
    list($code, $text) = px_get('https://nmobi.kuwo.cn/mobi.s?' . http_build_query([
        'f'      => 'web',
        'type'   => 'convert_url_with_sign',
        'br'     => '320kmp3',
        'rid'    => $id,
        'source' => 'kwplayercar_ar_6.0.0.9_B_jiakong_vh.apk',
        'user'   => '7e09dbb97053f47e',
    ]));
    if ($code === 200 && trim($text) !== '') {
        if (preg_match('#^https?://#i', trim($text))) {
            $url = px_https(trim($text));
        } else {
            $j = px_json($text);
            $raw = !empty($j['data']['url']) ? str_replace('\\u0026', '&', (string) $j['data']['url']) : '';
            // 酷我无版权时返回字符串 "None"，必须过滤，不能当成功
            if (preg_match('#^https?://#i', $raw)) {
                $url = px_https($raw);
            }
        }
    }
}

/* 2. 旧音源（网易云通道），用于早期收藏 */
if ($url === '' && !$isKw) {
    foreach (['exhigh', 'standard'] as $lv) {
        $ch = curl_init();
        curl_setopt_array($ch, [
            CURLOPT_URL            => 'https://dm.jfjt.cc/Song_V1',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => http_build_query(['url' => $id, 'level' => $lv, 'type' => 'json']),
            CURLOPT_TIMEOUT        => 8,
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_SSL_VERIFYHOST => false,
            CURLOPT_USERAGENT      => $UA,
            CURLOPT_HTTPHEADER     => ['Referer: https://dm.jfjt.cc/', 'Content-Type: application/x-www-form-urlencoded'],
        ]);
        $resp = curl_exec($ch);
        $rc = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($rc === 200 && $resp) {
            $j = px_json($resp);
            $raw = !empty($j['data']['url']) ? (string) $j['data']['url'] : '';
            if (preg_match('#^https?://#i', $raw)) {
                $url = px_https($raw);
                break;
            }
        }
    }
}

/* 3. 原曲拿不到（VIP / 服务器所在地区被酷我 IP 拒绝）→ 换同名的可播版本 */
$notice = '';
$sourceOut = $isKw ? 'kuwo' : 'fish_music';
if ($url === '' && $name !== '') {
    $tried = 0;
    foreach (px_na_ids($name, $firstArtist) as $cid) {
        if (++$tried > 4) {
            break;
        }
        $alt = px_dm($cid, $UA);
        if ($alt !== '') {
            $url = $alt;
            $sourceOut = 'netease';
            $notice = '原唱版权受限，已切换同名版本播放';
            break;
        }
    }
}

if ($url === '') {
    http_response_code(502);
    echo json_encode(['success' => false, 'error' => '该曲版权受限，暂无可用播放地址', 'id' => $id]);
    exit;
}

$result = ['success' => true, 'data' => ['url' => $url, 'level' => '320kmp3', 'source' => $sourceOut, 'notice' => $notice]];

if (!is_dir($cacheDir)) {
    @mkdir($cacheDir, 0755, true);
}
@file_put_contents($cacheFile, json_encode($result, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

echo json_encode($result, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

/* ---------- 兜底用的小工具 ---------- */

/** 网易云 cloudsearch：按歌名+歌手取候选 ID（原唱优先） */
function px_na_ids($name, $firstArtist)
{
    global $UA;
    if ($name === '') {
        return [];
    }
    $keyword = $firstArtist !== '' ? $name . ' ' . $firstArtist : $name;
    $ch = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL            => 'https://music.163.com/api/cloudsearch/pc',
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query(['s' => $keyword, 'type' => 1, 'limit' => 15, 'offset' => 0, 'total' => 'true']),
        CURLOPT_TIMEOUT        => 8,
        CURLOPT_SSL_VERIFYPEER => false,
        CURLOPT_SSL_VERIFYHOST => false,
        CURLOPT_USERAGENT      => $UA,
        CURLOPT_HTTPHEADER     => ['Referer: https://music.163.com/', 'Content-Type: application/x-www-form-urlencoded', 'Cookie: os=pc; appver=8.9.70;'],
    ]);
    $body = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code !== 200 || !$body) {
        return [];
    }
    $json = px_json((string) $body);
    $list = (!empty($json['result']['songs']) && is_array($json['result']['songs'])) ? $json['result']['songs'] : [];
    $bad = ['翻唱', '原唱', 'cover', 'Cover', '伴奏', '纯音乐', '钢琴', '吉他', '八音盒', '童声', 'DJ', 'dj', '女声', '男声', '抖音', '片段', '试听', 'KTV', '串烧', '铃声'];
    $scored = [];
    foreach ($list as $song) {
        $rawName = isset($song['name']) ? (string) $song['name'] : '';
        $clean = preg_replace('/\s*[\(\（\[【].*?[\)\）\]】]\s*$/u', '', $rawName);
        $score = ($clean === $name) ? 6 : ((mb_strpos($clean, $name) !== false) ? 2 : 0);
        foreach ($bad as $w) {
            if (mb_strpos($rawName, $w) !== false) {
                $score -= 6;
                break;
            }
        }
        $singers = '';
        $ar = !empty($song['ar']) ? $song['ar'] : (!empty($song['artists']) ? $song['artists'] : []);
        foreach ($ar as $a) {
            $singers .= (isset($a['name']) ? $a['name'] : '') . ' ';
        }
        if ($firstArtist !== '' && trim($singers) === $firstArtist) {
            $score += 10;
        } elseif ($firstArtist !== '' && mb_strpos($singers, $firstArtist) !== false) {
            $score += 5;
        }
        if (!empty($song['id'])) {
            $scored[] = ['s' => $score, 'id' => $song['id']];
        }
    }
    usort($scored, function ($a, $b) { return $b['s'] - $a['s']; });
    $out = [];
    foreach (array_slice($scored, 0, 5) as $row) {
        $out[] = $row['id'];
    }
    return $out;
}

/** 旧音源（网易云通道）取流 */
function px_dm($id, $UA)
{
    foreach (['exhigh', 'standard'] as $lv) {
        $ch = curl_init();
        curl_setopt_array($ch, [
            CURLOPT_URL            => 'https://dm.jfjt.cc/Song_V1',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => http_build_query(['url' => $id, 'level' => $lv, 'type' => 'json']),
            CURLOPT_TIMEOUT        => 8,
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_SSL_VERIFYHOST => false,
            CURLOPT_USERAGENT      => $UA,
            CURLOPT_HTTPHEADER     => ['Referer: https://dm.jfjt.cc/', 'Content-Type: application/x-www-form-urlencoded'],
        ]);
        $resp = curl_exec($ch);
        $rc = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($rc !== 200 || !$resp) {
            continue;
        }
        $j = px_json((string) $resp);
        $raw = !empty($j['data']['url']) ? (string) $j['data']['url'] : '';
        if (preg_match('#^https?://#i', $raw)) {
            return str_replace('http://', 'https://', $raw);
        }
    }
    return '';
}
