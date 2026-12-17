<?php
/**
 * Copy this file to api/config.php and fill in real values.
 * api/config.php is gitignored so secrets stay out of source control.
 */
return [
    'resend_api_key' => 're_xxxxxxxxxxxxxxxxxxxx',
    'to_email'       => 'you@example.com',
    'from_email'     => 'Your Name <onboarding@resend.dev>',

    // Chat assistant (api/chat.php). Leave empty to keep the assistant hidden.
    'anthropic_api_key' => '',
    // Optional overrides (defaults shown):
    // 'chat_allowed_hosts'      => ['touseefmurtaza.com', 'www.touseefmurtaza.com'],
    // 'chat_limit_per_ip_10min' => 15,
    // 'chat_limit_per_ip_day'   => 60,
    // 'chat_limit_site_day'     => 400,   // caps daily spend
    // 'chat_data_dir'           => null,  // rate-limit storage; default is outside the web root
];
