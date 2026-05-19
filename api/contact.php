<?php
declare(strict_types=1);

/**
 * Contact form endpoint — relays the contact form via Resend.
 * The Resend API key is loaded from api/config.php (gitignored) so it never ships to the browser.
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
    exit;
}

$configPath = __DIR__ . '/config.php';
if (!is_file($configPath)) {
    http_response_code(500);
    error_log('contact.php: api/config.php is missing');
    echo json_encode(['ok' => false, 'error' => 'Server not configured']);
    exit;
}
$config = require $configPath;
$apiKey    = (string)($config['resend_api_key'] ?? '');
$toEmail   = (string)($config['to_email']        ?? '');
$fromEmail = (string)($config['from_email']      ?? '');

if ($apiKey === '' || $toEmail === '' || $fromEmail === '') {
    http_response_code(500);
    error_log('contact.php: config keys missing');
    echo json_encode(['ok' => false, 'error' => 'Server not configured']);
    exit;
}

$raw = file_get_contents('php://input');
$data = is_string($raw) ? json_decode($raw, true) : null;
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Invalid request']);
    exit;
}

// Honeypot: if a bot fills the hidden "company" field, pretend success and drop.
if (trim((string)($data['company'] ?? '')) !== '') {
    echo json_encode(['ok' => true]);
    exit;
}

$name    = trim((string)($data['name']    ?? ''));
$email   = trim((string)($data['email']   ?? ''));
$message = trim((string)($data['message'] ?? ''));

$errors = [];
$nameLen = function_exists('mb_strlen') ? mb_strlen($name) : strlen($name);
$msgLen  = function_exists('mb_strlen') ? mb_strlen($message) : strlen($message);

if ($nameLen < 2 || $nameLen > 80) {
    $errors['name'] = 'Name must be between 2 and 80 characters.';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) {
    $errors['email'] = 'Please share a valid email.';
}
if ($msgLen < 10 || $msgLen > 2000) {
    $errors['message'] = 'Message must be between 10 and 2000 characters.';
}
if ($errors) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'errors' => $errors]);
    exit;
}

$safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
$safeEmail = htmlspecialchars($email, ENT_QUOTES, 'UTF-8');
$safeMessage = nl2br(htmlspecialchars($message, ENT_QUOTES, 'UTF-8'));

$payload = [
    'from'     => $fromEmail,
    'to'       => [$toEmail],
    'reply_to' => $email,
    'subject'  => 'New inquiry — ' . $name,
    'text'     => "Name: {$name}\nEmail: {$email}\n\n{$message}",
    'html'     => "<p><strong>Name:</strong> {$safeName}</p>"
                . "<p><strong>Email:</strong> <a href=\"mailto:{$safeEmail}\">{$safeEmail}</a></p>"
                . "<p style=\"white-space:pre-line\">{$safeMessage}</p>",
];

$ch = curl_init('https://api.resend.com/emails');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_HTTPHEADER     => [
        'Authorization: Bearer ' . $apiKey,
        'Content-Type: application/json',
    ],
    CURLOPT_POSTFIELDS     => json_encode($payload),
    CURLOPT_TIMEOUT        => 15,
    CURLOPT_CONNECTTIMEOUT => 10,
]);
$response = curl_exec($ch);
$httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlErr  = curl_error($ch);
// curl_close() is a no-op since PHP 8.0 and emits a deprecation notice on
// PHP 8.5+; leaving the handle to be auto-released when $ch goes out of scope.

if ($curlErr !== '' || $httpCode < 200 || $httpCode >= 300) {
    http_response_code(502);
    error_log('contact.php: Resend error http=' . $httpCode . ' curl=' . $curlErr . ' body=' . (string)$response);
    echo json_encode(['ok' => false, 'error' => 'Could not send message. Please email directly.']);
    exit;
}

echo json_encode(['ok' => true]);
