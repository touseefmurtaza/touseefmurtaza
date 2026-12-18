<?php
/**
 * touseefmurtaza.com first-party, cookieless analytics: event intake.
 * The browser beacon (js/tm.js) POSTs one small JSON event per page view or action.
 *
 * Privacy: no cookies, no IP addresses stored. A visitor is a hash of (daily-rotating salt + IP +
 * user agent), so the same person can be counted once per day but cannot be followed across days.
 * Country comes from a local DB-IP Lite lookup at intake time; only the 2-letter code is kept.
 *
 * Data lives outside public_html in ~/tm-analytics/ (SQLite + GeoIP database). Dashboard: /stats.php
 */
declare(strict_types=1);

const A_HOME = __DIR__ . '/../../../tm-analytics';    // ~/tm-analytics
date_default_timezone_set('Asia/Karachi');            // day boundaries match the dashboard

header('Cache-Control: no-store');
http_response_code(204); // always answer "no content" quickly; never leak errors to the page

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') exit;
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !preg_match('#^https://(www\.)?touseefmurtaza\.com$#', $origin)) exit;

$ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|uptime|curl|wget|python|java\/|go-http|axios|node-fetch|phantom|selenium|playwright|puppeteer|facebookexternalhit|embedly|whatsapp|telegram|discord|skype/i', $ua)) exit;

$in = json_decode((string)file_get_contents('php://input', false, null, 0, 4096), true);
if (!is_array($in)) exit;

$clean = static function ($v, int $max): string {
    $v = trim(preg_replace('/[\x00-\x1F\x7F]/u', '', (string)$v) ?? '');
    return mb_substr($v, 0, $max);
};

$type = $clean($in['e'] ?? 'pageview', 32);
$allowedEvents = ['pageview', 'book_open', 'book_scheduled', 'chat_open', 'chat_message', 'contact_submit', 'outbound'];
if (!in_array($type, $allowedEvents, true)) exit;

$path = $clean($in['p'] ?? '/', 200);
if ($path === '' || $path[0] !== '/') exit;
$path = preg_replace('/[?#].*$/', '', $path) ?: '/';
$path = preg_replace('#/index\.html$#', '/', $path);

$landing  = !empty($in['l']) ? 1 : 0;
$refHost  = '';
if (!empty($in['r'])) {
    $h = parse_url($clean($in['r'], 500), PHP_URL_HOST);
    if (is_string($h)) $refHost = strtolower(preg_replace('/^www\./', '', $h));
    if (preg_match('/(^|\.)touseefmurtaza\.com$/', $refHost)) $refHost = '';
}
$utmSource   = strtolower($clean($in['us'] ?? '', 60));
$utmMedium   = strtolower($clean($in['um'] ?? '', 60));
$utmCampaign = $clean($in['uc'] ?? '', 80);
$label       = $clean($in['x'] ?? '', 120); // e.g. outbound link host

/* ---------- Source classification (only meaningful on landing hits) ---------- */
function classify(string $utm, string $host): string
{
    $map = [
        'Google' => '/(^|\.)google\.|googleusercontent/', 'Bing' => '/(^|\.)bing\.com$/', 'DuckDuckGo' => '/duckduckgo\.com$/',
        'Yahoo' => '/yahoo\./', 'LinkedIn' => '/(^|\.)linkedin\.com$|^lnkd\.in$/', 'X (Twitter)' => '/^(t\.co|x\.com|twitter\.com)$/',
        'Facebook' => '/facebook\.com$|^fb\.me$|^l\.facebook\.com$/', 'Instagram' => '/instagram\.com$/', 'Reddit' => '/reddit\.com$/',
        'YouTube' => '/youtube\.com$|^youtu\.be$/', 'GitHub' => '/github\.com$/', 'Hacker News' => '/news\.ycombinator\.com$/',
        'ChatGPT' => '/chatgpt\.com$|openai\.com$/', 'Perplexity' => '/perplexity\.ai$/', 'Claude' => '/claude\.ai$/', 'Gemini' => '/gemini\.google\.com$/',
        'Upwork' => '/upwork\.com$/', 'Clutch' => '/clutch\.co$/', 'Product Hunt' => '/producthunt\.com$/', 'Calendly' => '/calendly\.com$/',
    ];
    if ($utm !== '') {
        foreach ($map as $name => $re) if (stripos($name, $utm) === 0 || preg_match($re, $utm)) return $name;
        return ucfirst($utm);
    }
    if ($host === '') return 'Direct';
    if (str_starts_with($host, 'gemini.google.')) return 'Gemini';
    foreach ($map as $name => $re) if (preg_match($re, $host)) return $name;
    return $host;
}
$source = $landing ? classify($utmSource, $refHost) : '';

/* ---------- Device / browser / OS from the user agent ---------- */
$device = preg_match('/iPad|Tablet|Nexus (7|9|10)|SM-T|Kindle|Silk/i', $ua) ? 'Tablet'
        : (preg_match('/Mobi|iPhone|Android.*Mobile|Windows Phone/i', $ua) ? 'Mobile' : 'Desktop');
$browser = match (true) {
    (bool)preg_match('/Edg\//', $ua) => 'Edge',
    (bool)preg_match('/OPR\/|Opera/', $ua) => 'Opera',
    (bool)preg_match('/SamsungBrowser/', $ua) => 'Samsung Internet',
    (bool)preg_match('/Firefox|FxiOS/', $ua) => 'Firefox',
    (bool)preg_match('/Chrome|CriOS/', $ua) => 'Chrome',
    (bool)preg_match('/Safari/', $ua) => 'Safari',
    default => 'Other',
};
$os = match (true) {
    (bool)preg_match('/iPhone|iPad|iPod/', $ua) => 'iOS',
    (bool)preg_match('/Android/', $ua) => 'Android',
    (bool)preg_match('/Windows/', $ua) => 'Windows',
    (bool)preg_match('/Mac OS X|Macintosh/', $ua) => 'macOS',
    (bool)preg_match('/CrOS/', $ua) => 'ChromeOS',
    (bool)preg_match('/Linux/', $ua) => 'Linux',
    default => 'Other',
};

/* ---------- Visitor hash with a salt that rotates daily ---------- */
$ip = (string)($_SERVER['HTTP_X_REAL_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '');
if (!is_dir(A_HOME)) exit;
$day = date('Y-m-d');
$saltFile = A_HOME . '/salt-' . $day;
if (!is_file($saltFile)) {
    @file_put_contents($saltFile, bin2hex(random_bytes(16)), LOCK_EX);
    foreach (glob(A_HOME . '/salt-*') ?: [] as $old) if ($old !== $saltFile) @unlink($old); // yesterday's salt is destroyed
}
$salt = (string)@file_get_contents($saltFile);
$visitor = substr(hash('sha256', $salt . '|' . $ip . '|' . $ua), 0, 20);

/* ---------- Country (local lookup, IP discarded afterwards) ---------- */
$country = '';
if ($ip !== '' && is_file(A_HOME . '/country.mmdb') && is_file(A_HOME . '/vendor/autoload.php')) {
    try {
        require A_HOME . '/vendor/autoload.php';
        $reader = new \MaxMind\Db\Reader(A_HOME . '/country.mmdb');
        $rec = $reader->get($ip);
        $country = strtoupper((string)($rec['country']['iso_code'] ?? ''));
        $reader->close();
    } catch (\Throwable $e) { /* unknown country is fine */ }
}
unset($ip);

/* ---------- Store ---------- */
try {
    $db = new PDO('sqlite:' . A_HOME . '/data.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $db->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;');
    $db->exec('CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, day TEXT NOT NULL, visitor TEXT NOT NULL, type TEXT NOT NULL,
        path TEXT, landing INTEGER DEFAULT 0, source TEXT, referrer TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
        country TEXT, device TEXT, browser TEXT, os TEXT, label TEXT)');
    $db->exec('CREATE INDEX IF NOT EXISTS ev_day ON events(day, type)');

    // Simple flood guard: max 300 events per visitor per day.
    $n = $db->prepare('SELECT COUNT(*) FROM events WHERE day = ? AND visitor = ?');
    $n->execute([$day, $visitor]);
    if ((int)$n->fetchColumn() >= 300) exit;

    $st = $db->prepare('INSERT INTO events (ts, day, visitor, type, path, landing, source, referrer, utm_source, utm_medium, utm_campaign, country, device, browser, os, label)
                        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    $st->execute([time(), $day, $visitor, $type, $path, $landing, $source, $refHost, $utmSource, $utmMedium, $utmCampaign, $country, $device, $browser, $os, $label]);
} catch (\Throwable $e) {
    error_log('ev.php: ' . $e->getMessage());
}
