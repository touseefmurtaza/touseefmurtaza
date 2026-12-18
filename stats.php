<?php
/**
 * touseefmurtaza.com analytics dashboard (private). Password hash lives in ~/tm-analytics/config.php:
 *   <?php return ['password_hash' => '$2y$...'];
 */
declare(strict_types=1);

const A_HOME = __DIR__ . '/../../../tm-analytics';
const TZ = 'Asia/Karachi';
date_default_timezone_set(TZ);

header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');

session_name('tm_stats');
session_set_cookie_params(['lifetime' => 0, 'path' => '/stats.php', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
session_start();

$cfg = is_file(A_HOME . '/config.php') ? (require A_HOME . '/config.php') : [];
$hash = is_array($cfg) ? (string)($cfg['password_hash'] ?? '') : '';
$h = static fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');

/* ---------- Auth ---------- */
if (isset($_GET['logout'])) { $_SESSION = []; session_destroy(); header('Location: /stats.php'); exit; }

if (empty($_SESSION['ok'])) {
    $error = '';
    if ($hash === '') {
        $error = 'Dashboard password is not set up yet.';
    } elseif (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        $lockFile = A_HOME . '/login-' . substr(hash('sha256', ($_SERVER['HTTP_X_REAL_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '') . date('YmdH')), 0, 16);
        $fails = (int)@file_get_contents($lockFile);
        if ($fails >= 10) {
            $error = 'Too many attempts. Try again in an hour.';
        } elseif (hash_equals($_SESSION['csrf'] ?? '', (string)($_POST['csrf'] ?? '')) && password_verify((string)($_POST['password'] ?? ''), $hash)) {
            session_regenerate_id(true);
            $_SESSION['ok'] = true;
            @unlink($lockFile);
            header('Location: /stats.php'); exit;
        } else {
            @file_put_contents($lockFile, (string)($fails + 1));
            usleep(800000);
            $error = 'Wrong password.';
        }
    }
    $_SESSION['csrf'] = bin2hex(random_bytes(16));
    ?><!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Analytics sign in | Touseef Murtaza</title>
    <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
    <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap">
    <script>(function(){var t='light';try{var s=localStorage.getItem('theme');if(s==='light'||s==='dark')t=s;else if(matchMedia('(prefers-color-scheme: dark)').matches)t='dark'}catch(e){}document.documentElement.setAttribute('data-theme',t)})();</script>
    <link rel="stylesheet" href="/css/styles.css?v=stats1">
    <style>.form-row input[type="password"]{width:100%;min-height:46px;padding:.6875rem .875rem;background:var(--bg);border:1px solid var(--border-strong);border-radius:var(--r-md);font-size:1rem}.form-row input[type="password"]:focus{border-color:var(--accent);box-shadow:var(--ring)}</style></head>
    <body><main style="min-height:100vh;display:grid;place-items:center;padding:24px"><form method="post" class="contact-form" style="width:min(380px,100%)">
      <a class="brand" href="/"><span class="brand-mark" aria-hidden="true">TM</span><span class="brand-name">Touseef Murtaza</span></a>
      <div><h1 style="font-size:1.5rem;font-weight:700;letter-spacing:-.02em">Analytics</h1><p style="margin-top:.25rem;color:var(--text-muted);font-size:.9375rem">Private dashboard. Enter the password to continue.</p></div>
      <div class="form-row"><label for="pw">Password</label><input id="pw" type="password" name="password" autocomplete="current-password" required autofocus></div>
      <input type="hidden" name="csrf" value="<?= $h($_SESSION['csrf']) ?>">
      <?php if ($error): ?><p class="form-failure" role="alert"><?= $h($error) ?></p><?php endif; ?>
      <button class="btn btn-primary btn-lg form-submit" type="submit">Sign in</button>
    </form></main></body></html><?php
    exit;
}

/* ---------- Data ---------- */
$ranges = ['today' => ['Today', 0], '7d' => ['7 days', 6], '30d' => ['30 days', 29], '90d' => ['90 days', 89]];
$r = $_GET['r'] ?? '7d';
if (!isset($ranges[$r])) $r = '7d';
[$rangeLabel, $back] = $ranges[$r];
$to   = date('Y-m-d');
$from = date('Y-m-d', strtotime("-$back days"));
$prevTo   = date('Y-m-d', strtotime("$from -1 day"));
$prevFrom = date('Y-m-d', strtotime("$prevTo -$back days"));

$db = null;
if (is_file(A_HOME . '/data.sqlite')) {
    $db = new PDO('sqlite:' . A_HOME . '/data.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $db->exec('PRAGMA busy_timeout=3000');
    if (random_int(1, 50) === 1) $db->prepare('DELETE FROM events WHERE day < ?')->execute([date('Y-m-d', strtotime('-400 days'))]);
}
$q = static function (string $sql, array $args = []) use ($db): array {
    if (!$db) return [];
    $st = $db->prepare($sql); $st->execute($args); return $st->fetchAll(PDO::FETCH_ASSOC);
};

$totals = static function (string $a, string $b) use ($q): array {
    $row = $q("SELECT
        (SELECT COUNT(*) FROM (SELECT DISTINCT day, visitor FROM events WHERE day BETWEEN :a AND :b AND type='pageview')) AS visitors,
        SUM(type='pageview') AS views, SUM(type='book_open') AS book, SUM(type='book_scheduled') AS booked,
        SUM(type='chat_message' AND label='first') AS chats, SUM(type='contact_submit') AS forms
        FROM events WHERE day BETWEEN :a AND :b", [':a' => $a, ':b' => $b])[0] ?? [];
    return array_map('intval', $row + ['visitors' => 0, 'views' => 0, 'book' => 0, 'booked' => 0, 'chats' => 0, 'forms' => 0]);
};
$cur = $totals($from, $to);
$prev = $totals($prevFrom, $prevTo);

// Series: per day (or per hour for "today")
$series = [];
if ($r === 'today') {
    for ($i = 0; $i < 24; $i++) $series[sprintf('%02d', $i)] = ['v' => 0, 'p' => 0];
    foreach ($q("SELECT strftime('%H', ts, 'unixepoch', '+5 hours') AS k, COUNT(DISTINCT visitor) AS v, COUNT(*) AS p FROM events WHERE day = ? AND type='pageview' GROUP BY k", [$to]) as $row) $series[$row['k']] = ['v' => (int)$row['v'], 'p' => (int)$row['p']];
} else {
    for ($t = strtotime($from); $t <= strtotime($to); $t += 86400) $series[date('Y-m-d', $t)] = ['v' => 0, 'p' => 0];
    foreach ($q("SELECT day AS k, COUNT(DISTINCT visitor) AS v, COUNT(*) AS p FROM events WHERE day BETWEEN ? AND ? AND type='pageview' GROUP BY day", [$from, $to]) as $row) $series[$row['k']] = ['v' => (int)$row['v'], 'p' => (int)$row['p']];
}

$top = static fn(string $col, string $where = "type='pageview'", int $limit = 10) => $q(
    "SELECT $col AS k, COUNT(DISTINCT day || visitor) AS n FROM events WHERE day BETWEEN ? AND ? AND $where AND $col IS NOT NULL AND $col <> '' GROUP BY k ORDER BY n DESC LIMIT $limit", [$from, $to]);

$sources   = $top('source', "type='pageview' AND landing=1");
$landings  = $top('path', "type='pageview' AND landing=1");
$pages     = $q("SELECT path AS k, COUNT(*) AS n FROM events WHERE day BETWEEN ? AND ? AND type='pageview' GROUP BY path ORDER BY n DESC LIMIT 10", [$from, $to]);
$countries = $top('country');
$devices   = $top('device');
$browsers  = $top('browser');
$oses      = $top('os');
$campaigns = $q("SELECT utm_source || CASE WHEN utm_campaign <> '' THEN ' · ' || utm_campaign ELSE '' END AS k, COUNT(DISTINCT day || visitor) AS n FROM events WHERE day BETWEEN ? AND ? AND landing=1 AND utm_source <> '' GROUP BY k ORDER BY n DESC LIMIT 10", [$from, $to]);
$referrers = $top('referrer', "type='pageview' AND landing=1");
$outbound  = $q("SELECT label AS k, COUNT(*) AS n FROM events WHERE day BETWEEN ? AND ? AND type='outbound' GROUP BY label ORDER BY n DESC LIMIT 10", [$from, $to]);

// Recent visits: latest landing per visitor-day, with pages viewed and actions taken that day.
$recent = $q("SELECT e.ts, e.day, e.visitor, e.path, e.source, e.referrer, e.country, e.device, e.browser, e.os, e.utm_campaign,
    (SELECT COUNT(*) FROM events x WHERE x.day=e.day AND x.visitor=e.visitor AND x.type='pageview') AS views,
    (SELECT GROUP_CONCAT(DISTINCT x.type) FROM events x WHERE x.day=e.day AND x.visitor=e.visitor AND x.type IN ('book_open','book_scheduled','chat_message','contact_submit')) AS actions
    FROM events e WHERE e.type='pageview' AND e.landing=1 AND e.day BETWEEN ? AND ? ORDER BY e.ts DESC LIMIT 40", [$from, $to]);

/* ---------- Helpers ---------- */
$countryName = static function (string $cc): string {
    if ($cc === '') return 'Unknown';
    if (class_exists('Locale')) { $n = \Locale::getDisplayRegion('-' . $cc, 'en'); if ($n && $n !== $cc) return $n; }
    return $cc;
};
$flag = static fn(string $cc) => strlen($cc) === 2 ? mb_chr(0x1F1E6 + ord($cc[0]) - 65) . mb_chr(0x1F1E6 + ord($cc[1]) - 65) : '🌐';
$delta = static function (int $now, int $before): string {
    if ($before === 0) return $now > 0 ? '<span class="d up">new</span>' : '<span class="d">–</span>';
    $p = (int)round(($now - $before) / $before * 100);
    return '<span class="d ' . ($p >= 0 ? 'up' : 'down') . '">' . ($p >= 0 ? '+' : '') . $p . '%</span>';
};
$actionLabels = ['book_open' => 'Opened booking', 'book_scheduled' => 'Booked a call', 'chat_message' => 'Chatted', 'contact_submit' => 'Sent form'];
$ago = static function (int $ts): string {
    $s = time() - $ts;
    if ($s < 60) return 'just now';
    if ($s < 3600) return intdiv($s, 60) . ' min ago';
    if ($s < 86400) return intdiv($s, 3600) . ' h ago';
    return date('M j, H:i', $ts);
};

$list = static function (string $title, array $rows, string $note = '', ?callable $fmt = null) use ($h): string {
    $max = max(array_map(static fn($r) => (int)$r['n'], $rows) ?: [1]);
    $out = '<section class="panel"><div class="panel-h"><h2>' . $h($title) . '</h2>' . ($note ? '<span>' . $h($note) . '</span>' : '') . '</div>';
    if (!$rows) return $out . '<p class="empty">No data yet for this period.</p></section>';
    $out .= '<ol class="rank">';
    foreach ($rows as $row) {
        $w = max(2, (int)round((int)$row['n'] / $max * 100));
        $label = $fmt ? $fmt($row['k']) : $h($row['k']);
        $out .= '<li><span class="bar" style="width:' . $w . '%"></span><span class="k">' . $label . '</span><span class="n">' . number_format((int)$row['n']) . '</span></li>';
    }
    return $out . '</ol></section>';
};

$sourceIcon = static function (string $s) use ($h): string {
    $dot = ['Direct' => '#94a3b8', 'Google' => '#4285f4', 'LinkedIn' => '#0a66c2', 'X (Twitter)' => '#64748b', 'ChatGPT' => '#10a37f', 'Claude' => '#d97757', 'Perplexity' => '#20808d', 'Upwork' => '#14a800', 'Bing' => '#008373', 'Facebook' => '#1877f2', 'Reddit' => '#ff4500', 'GitHub' => '#6e7681'][$s] ?? '#a78bfa';
    return '<i class="sd" style="background:' . $dot . '"></i>' . $h($s);
};

$chartMax = max(1, ...array_map(static fn($p) => $p['v'], array_values($series)));
$nice = static function (int $m): int { $s = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000]; foreach ($s as $x) if ($m <= $x * 4) return $x; return (int)ceil($m / 4); };
$step = $nice($chartMax);
$yMax = $step * (int)max(1, ceil($chartMax / $step));
?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Analytics | Touseef Murtaza</title>
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/css/styles.css?v=stats1">
<script>(function(){var t='light';try{var s=localStorage.getItem('theme');if(s==='light'||s==='dark')t=s;else if(matchMedia('(prefers-color-scheme: dark)').matches)t='dark'}catch(e){}document.documentElement.setAttribute('data-theme',t)})();</script>
<style>
  :root, [data-theme="light"] { --bar: #4f46e5; }
  [data-theme="dark"] { --bar: #818cf8; }
  body { background: var(--surface-alt); }
  .wrap { max-width: 1200px; margin: 0 auto; padding: 20px 16px 64px; }
  @media (min-width: 768px) { .wrap { padding: 28px 32px 80px; } }
  .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; }
  .top h1 { font-size: 22px; display: flex; align-items: center; gap: 10px; }
  .top h1 .brand-mark { width: 30px; height: 30px; }
  .tabs { display: inline-flex; padding: 3px; border: 1px solid var(--border); border-radius: 11px; background: var(--surface); }
  .tabs a { padding: 7px 13px; border-radius: 8px; font-size: 14px; color: var(--text-muted); font-weight: 500; white-space: nowrap; text-align: center; }
  @media (max-width: 600px) { .right { width: 100%; } .tabs { flex: 1; } .tabs a { flex: 1; padding: 7px 4px; } }
  .feed .sd { margin-right: 6px; }
  .tabs a[aria-current] { background: var(--text); color: var(--bg); }
  .right { display: flex; align-items: center; gap: 10px; }
  .right a.out { font-size: 14px; color: var(--text-faint); }
  .kpis { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-top: 22px; }
  @media (min-width: 720px) { .kpis { grid-template-columns: repeat(3, 1fr); } }
  @media (min-width: 1100px) { .kpis { grid-template-columns: repeat(6, 1fr); } }
  .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px 18px; }
  .kpi dt { font-size: 13px; color: var(--text-faint); }
  .kpi dd { margin: 6px 0 0; display: flex; align-items: baseline; gap: 8px; }
  .kpi b { font-size: 28px; letter-spacing: -0.03em; font-weight: 650; }
  .d { font-size: 12.5px; font-weight: 600; color: var(--text-faint); }
  .d.up { color: var(--success); } .d.down { color: var(--danger); }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 18px 18px 14px; min-width: 0; }
  .panel-h { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 12px; }
  .panel-h h2 { font-size: 15px; letter-spacing: -0.01em; }
  .panel-h span { font-size: 12.5px; color: var(--text-faint); }
  .chart-panel { margin-top: 14px; }
  .chart { position: relative; height: 240px; display: grid; grid-template-columns: 34px 1fr; }
  .yax { position: relative; font-family: var(--font-mono); font-size: 11px; color: var(--text-faint); }
  .yax span { position: absolute; right: 8px; transform: translateY(50%); }
  .plot { position: relative; border-left: 1px solid var(--border); }
  .grid-l { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--border); }
  .bars { position: absolute; inset: 0; display: flex; align-items: flex-end; gap: 2px; padding: 0 2px; }
  .bars button { flex: 1; height: 100%; display: flex; align-items: flex-end; border: 0; padding: 0; background: transparent; cursor: default; position: relative; min-width: 0; }
  .bars button i { display: block; width: 100%; max-width: 38px; margin: 0 auto; background: var(--bar); border-radius: 4px 4px 0 0; min-height: 0; }
  .bars button:hover i, .bars button:focus-visible i { filter: brightness(1.12); }
  .bars button:hover::after, .bars button:focus-visible::after { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--text) 5%, transparent); border-radius: 4px; }
  .xax { display: flex; justify-content: space-between; margin: 6px 0 0 36px; font-family: var(--font-mono); font-size: 11px; color: var(--text-faint); }
  .tip { position: absolute; z-index: 5; pointer-events: none; background: var(--text); color: var(--bg); padding: 8px 10px; border-radius: 8px; font-size: 12.5px; line-height: 1.45; white-space: nowrap; transform: translate(-50%, calc(-100% - 10px)); opacity: 0; transition: opacity .12s; }
  .tip b { font-weight: 650; }
  .grid2 { display: grid; gap: 14px; margin-top: 14px; }
  @media (min-width: 860px) { .grid2 { grid-template-columns: 1fr 1fr; } }
  @media (min-width: 1100px) { .grid3 { grid-template-columns: 1fr 1fr 1fr; } }
  .rank { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; }
  .rank li { position: relative; display: flex; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 7px; font-size: 14px; overflow: hidden; }
  .rank .bar { position: absolute; left: 0; top: 0; bottom: 0; background: color-mix(in srgb, var(--bar) 13%, transparent); border-radius: 7px; }
  .rank .k { position: relative; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: flex; align-items: center; gap: 8px; }
  .rank .n { position: relative; font-family: var(--font-mono); font-size: 13px; color: var(--text-muted); }
  .sd { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }
  .empty { color: var(--text-faint); font-size: 14px; padding: 10px 2px; }
  .feed { width: 100%; border-collapse: collapse; font-size: 14px; }
  .feed th { text-align: left; font-size: 12px; font-weight: 600; color: var(--text-faint); padding: 8px 10px; border-bottom: 1px solid var(--border); white-space: nowrap; }
  .feed td { padding: 10px; border-bottom: 1px solid var(--border); vertical-align: top; }
  .feed tr:last-child td { border-bottom: 0; }
  .feed .muted { color: var(--text-faint); font-size: 13px; }
  .feed .act { display: inline-block; margin: 2px 4px 0 0; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 550; background: var(--accent-soft); color: var(--accent-text); }
  .feed .act.hot { background: color-mix(in srgb, var(--success) 16%, transparent); color: var(--success); }
  .scroll { overflow-x: auto; }
  .hint { margin-top: 22px; font-size: 13px; color: var(--text-faint); }
  .hint code { font-family: var(--font-mono); font-size: 12.5px; background: var(--surface); border: 1px solid var(--border); padding: 1px 6px; border-radius: 5px; }
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <h1><span class="brand-mark" aria-hidden="true">TM</span>Analytics</h1>
    <div class="right">
      <nav class="tabs" aria-label="Date range">
        <?php foreach ($ranges as $key => [$label]): ?><a href="?r=<?= $key ?>"<?= $key === $r ? ' aria-current="page"' : '' ?>><?= $h($label) ?></a><?php endforeach; ?>
      </nav>
      <button id="theme-toggle" class="icon-btn" type="button" aria-label="Toggle theme"><svg class="icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
      <a class="out" href="?logout=1">Sign out</a>
    </div>
  </header>

  <dl class="kpis">
    <div class="kpi"><dt>Visitors</dt><dd><b><?= number_format($cur['visitors']) ?></b><?= $delta($cur['visitors'], $prev['visitors']) ?></dd></div>
    <div class="kpi"><dt>Page views</dt><dd><b><?= number_format($cur['views']) ?></b><?= $delta($cur['views'], $prev['views']) ?></dd></div>
    <div class="kpi"><dt>Pages per visitor</dt><dd><b><?= $cur['visitors'] ? number_format($cur['views'] / $cur['visitors'], 1) : '0' ?></b></dd></div>
    <div class="kpi"><dt>Booking window opened</dt><dd><b><?= number_format($cur['book']) ?></b><?= $cur['booked'] ? '<span class="d up">' . $cur['booked'] . ' booked</span>' : $delta($cur['book'], $prev['book']) ?></dd></div>
    <div class="kpi"><dt>Chats started</dt><dd><b><?= number_format($cur['chats']) ?></b><?= $delta($cur['chats'], $prev['chats']) ?></dd></div>
    <div class="kpi"><dt>Contact forms sent</dt><dd><b><?= number_format($cur['forms']) ?></b><?= $delta($cur['forms'], $prev['forms']) ?></dd></div>
  </dl>

  <section class="panel chart-panel">
    <div class="panel-h"><h2>Visitors <?= $r === 'today' ? 'by hour today' : 'per day' ?></h2><span>Change vs previous <?= $h(strtolower($rangeLabel)) ?> · times in Lahore (PKT)</span></div>
    <div class="chart">
      <div class="yax" aria-hidden="true"><?php for ($v = 0; $v <= $yMax; $v += $step): ?><span style="bottom:<?= $v / $yMax * 100 ?>%"><?= $v ?></span><?php endfor; ?></div>
      <div class="plot">
        <?php for ($v = $step; $v <= $yMax; $v += $step): ?><div class="grid-l" style="bottom:<?= $v / $yMax * 100 ?>%"></div><?php endfor; ?>
        <div class="bars" role="list" aria-label="Visitors per <?= $r === 'today' ? 'hour' : 'day' ?>">
          <?php foreach ($series as $k => $p):
            $lbl = $r === 'today' ? $k . ':00' : date('D, M j', strtotime($k)); ?>
            <button type="button" role="listitem" data-l="<?= $h($lbl) ?>" data-v="<?= $p['v'] ?>" data-p="<?= $p['p'] ?>" aria-label="<?= $h($lbl) ?>: <?= $p['v'] ?> visitors, <?= $p['p'] ?> page views"><i style="height:<?= $p['v'] ? max(1.5, $p['v'] / $yMax * 100) : 0 ?>%"></i></button>
          <?php endforeach; ?>
        </div>
        <div class="tip" id="tip" role="status"></div>
      </div>
    </div>
    <?php $keys = array_keys($series); $fmtX = fn($k) => $r === 'today' ? $k . ':00' : date('M j', strtotime($k)); ?>
    <div class="xax" aria-hidden="true"><span><?= $h($fmtX($keys[0])) ?></span><span><?= $h($fmtX($keys[intdiv(count($keys), 2)])) ?></span><span><?= $h($fmtX(end($keys))) ?></span></div>
  </section>

  <div class="grid2">
    <?= $list('Where visitors come from', $sources, 'visitors', $sourceIcon) ?>
    <?= $list('Countries', $countries, 'visitors', fn($cc) => $flag($cc) . ' ' . $h($countryName($cc))) ?>
    <?= $list('Landing pages', $landings, 'first page seen') ?>
    <?= $list('Most viewed pages', $pages, 'page views') ?>
  </div>

  <section class="panel" style="margin-top:14px">
    <div class="panel-h"><h2>Latest visitors</h2><span>First page of each visit · newest first</span></div>
    <?php if (!$recent): ?><p class="empty">No visits recorded in this period yet.</p><?php else: ?>
    <div class="scroll"><table class="feed">
      <thead><tr><th>When</th><th>From</th><th>Came via</th><th>Landed on</th><th>Device</th><th>Activity</th></tr></thead>
      <tbody>
      <?php foreach ($recent as $v):
        $acts = array_filter(explode(',', (string)$v['actions'])); ?>
        <tr>
          <td class="muted" style="white-space:nowrap"><?= $h($ago((int)$v['ts'])) ?></td>
          <td style="white-space:nowrap"><?= $flag((string)$v['country']) ?> <?= $h($countryName((string)$v['country'])) ?></td>
          <td><?= $sourceIcon((string)$v['source']) ?><?php if ($v['referrer'] && $v['referrer'] !== strtolower((string)$v['source'])): ?><div class="muted"><?= $h($v['referrer']) ?></div><?php endif; ?><?php if ($v['utm_campaign']): ?><div class="muted">campaign: <?= $h($v['utm_campaign']) ?></div><?php endif; ?></td>
          <td><?= $h($v['path']) ?><div class="muted"><?= (int)$v['views'] ?> page<?= (int)$v['views'] === 1 ? '' : 's' ?> viewed</div></td>
          <td class="muted" style="white-space:nowrap"><?= $h($v['device']) ?> · <?= $h($v['browser']) ?><br><?= $h($v['os']) ?></td>
          <td><?php if (!$acts): ?><span class="muted">Browsed</span><?php endif; foreach ($acts as $a): ?><span class="act<?= in_array($a, ['book_scheduled', 'contact_submit'], true) ? ' hot' : '' ?>"><?= $h($actionLabels[$a] ?? $a) ?></span><?php endforeach; ?></td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table></div>
    <?php endif; ?>
  </section>

  <div class="grid2 grid3">
    <?= $list('Devices', $devices, 'visitors') ?>
    <?= $list('Browsers', $browsers, 'visitors') ?>
    <?= $list('Operating systems', $oses, 'visitors') ?>
  </div>
  <div class="grid2 grid3">
    <?= $list('Referring sites', $referrers, 'exact domain') ?>
    <?= $list('Campaigns (UTM)', $campaigns, 'visitors') ?>
    <?= $list('Outbound clicks', $outbound, 'clicks') ?>
  </div>

  <p class="hint">Tip: tag links you share so they show up as campaigns, e.g. <code>https://touseefmurtaza.com/?utm_source=linkedin&amp;utm_campaign=launch-post</code>. Visit any page once with <code>?tm_ignore=1</code> to stop counting your own visits on that browser. No cookies are used; visitors are counted once per day and IP addresses are never stored.</p>
</div>
<script>
(function () {
  var tip = document.getElementById("tip"), plot = tip && tip.parentElement;
  document.querySelectorAll(".bars button").forEach(function (b) {
    function show() {
      var r = b.getBoundingClientRect(), pr = plot.getBoundingClientRect(), bar = b.querySelector("i").getBoundingClientRect();
      tip.innerHTML = "<b>" + b.dataset.l + "</b><br>" + b.dataset.v + " visitor" + (b.dataset.v === "1" ? "" : "s") + " · " + b.dataset.p + " page view" + (b.dataset.p === "1" ? "" : "s");
      var x = r.left - pr.left + r.width / 2, half = tip.offsetWidth / 2;
      tip.style.left = Math.min(Math.max(x, half), pr.width - half) + "px";
      tip.style.top = Math.min(bar.top, r.bottom - 4) - pr.top + "px";
      tip.style.opacity = 1;
    }
    function hide() { tip.style.opacity = 0; }
    b.addEventListener("mouseenter", show); b.addEventListener("focus", show);
    b.addEventListener("mouseleave", hide); b.addEventListener("blur", hide);
  });
  var t = document.getElementById("theme-toggle");
  t && t.addEventListener("click", function () {
    var root = document.documentElement, cur = root.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    var next = cur === "dark" ? "light" : "dark"; root.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (_) {}
  });
})();
</script>
</body>
</html>
