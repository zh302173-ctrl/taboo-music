<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

$id = isset($_GET['id']) ? $_GET['id'] : '';

if (empty($id)) {
    die(json_encode(['success' => false, 'error' => 'No ID provided']));
}

// 构建目标URL
$url = "http://mc.alger.fun/music_proxy/music?id=$id&level=exhigh&device=mobile";

// 设置上下文选项，移除Referer
$options = [
    'http' => [
        'method' => 'GET',
        'header' => "User-Agent: Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0.3 Mobile/15E148 Safari/604.1\r\n" .
                   "Accept: application/json\r\n" .
                   "Accept-Language: zh-CN,zh;q=0.9,en;q=0.8\r\n"
    ],
    'ssl' => [
        'verify_peer' => false,
        'verify_peer_name' => false,
    ]
];

$context = stream_context_create($options);

try {
    // 获取内容
    $response = file_get_contents($url, false, $context);
    
    if ($response === FALSE) {
        throw new Exception('Failed to fetch content');
    }
    
    // 直接输出响应
    echo $response;
    
} catch (Exception $e) {
    // 返回错误信息
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage(),
        'message' => '无法获取音乐数据'
    ]);
}
?>