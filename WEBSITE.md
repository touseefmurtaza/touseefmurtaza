# Touseef Murtaza — personal site

A static HTML/CSS/vanilla-JS marketing site. No build step, no bundler, no framework. Drops into any host as plain files; converts cleanly to WordPress.

```
/
├── index.html
├── css/styles.css
├── js/main.js
├── assets/
│   ├── favicon.png
│   ├── og-image.png
│   └── profile1.png
├── sitemap.xml
├── robots.txt
└── README.md
```

---

## 1. Hostinger deployment

Two ways to get the files onto your hosting plan.

### Option A — File Manager (easiest)

1. Log into [hPanel](https://hpanel.hostinger.com/).
2. Go to **Files → File Manager** for your domain.
3. Open `public_html/`. Delete the default `default.php` / `index.html` if present — but back them up first if you're unsure.
4. Upload the contents of this project (not the wrapping folder). Use the **Upload** button or drag-and-drop. ZIP the project locally, upload the zip, then **Extract** in File Manager — it's the fastest path on slow connections.
5. Verify the final tree at `public_html/` looks like this:
   ```
   public_html/
   ├── index.html
   ├── css/styles.css
   ├── js/main.js
   ├── assets/...
   ├── sitemap.xml
   └── robots.txt
   ```

### Option B — FTP / SFTP

1. From hPanel: **Files → FTP Accounts**. Create or copy credentials.
2. Connect with FileZilla / Cyberduck (host: your domain, user/pass from hPanel).
3. Upload all files into `public_html/`.

### Make `index.html` the default document

Hostinger serves `index.html` first by default, so usually nothing else is needed. If your domain falls back to a placeholder page, create a `.htaccess` in `public_html/` containing:

```apache
DirectoryIndex index.html
```

### Verify SSL is on

1. **Hosting → Manage → Security → SSL** in hPanel.
2. If a free Let's Encrypt cert is not already issued, click **Install** for your domain.
3. Tick **Force HTTPS** — this 301-redirects HTTP → HTTPS.
4. Visit `https://yourdomain.com` and check the padlock. Use [SSL Labs](https://www.ssllabs.com/ssltest/) for a deeper check.

### Verify deploy

- `https://yourdomain.com` → renders the site.
- `https://yourdomain.com/robots.txt` → returns the file.
- `https://yourdomain.com/sitemap.xml` → returns the file.
- View source: confirm canonical URL, OG tags, and JSON-LD schema all show your real domain.

---

## 2. WordPress conversion

Pick **one** of these. Path A is the fastest if you already have WordPress running. Path B is cleaner long-term.

### Path A — Custom HTML block on a single page

Best when WordPress is already set up and you don't want to manage themes.

1. **Upload the assets**:
   - In **WP Admin → Plugins → Add New**, install [WPCode](https://wordpress.org/plugins/insert-headers-and-footers/) (or "Insert Headers and Footers").
   - In **Tools → File Manager** (or FTP), upload `css/`, `js/`, and `assets/` to `wp-content/uploads/touseef-site/` so URLs become e.g. `/wp-content/uploads/touseef-site/css/styles.css`.

2. **Enqueue stylesheet + script**: in WPCode, add a **Header** snippet:

   ```html
   <link rel="stylesheet" href="/wp-content/uploads/touseef-site/css/styles.css">
   ```

   And a **Footer** snippet:

   ```html
   <script src="/wp-content/uploads/touseef-site/js/main.js" defer></script>
   ```

3. **Create the page**:
   - **Pages → Add New** → title it "Home".
   - Add a **Custom HTML** block.
   - Open `index.html` in your editor; copy everything **between `<body>` and `</body>`** (skip the `<head>` — WordPress provides one). Paste into the Custom HTML block.
   - Update asset paths: replace `assets/...` with `/wp-content/uploads/touseef-site/assets/...` and `js/main.js` with `/wp-content/uploads/touseef-site/js/main.js` (or just keep these in the WPCode snippets).

4. **Set as front page**:
   - **Settings → Reading → Your homepage displays → A static page → Homepage: "Home"**.

5. **SEO bits** WordPress doesn't auto-generate:
   - Install Yoast or Rank Math.
   - Paste the meta description, OG image URL, Twitter card text from `index.html` `<head>` into the plugin's UI for the Home page.

### Path B — Minimal one-page theme

For when you want WordPress to own the page properly. Creates a tiny theme that renders this site as the homepage.

1. **Create the theme directory** locally:

   ```
   touseef-site-theme/
   ├── style.css         (theme manifest + a thin reference to your real CSS)
   ├── index.php
   ├── functions.php
   └── assets/, css/, js/  (copy from this repo)
   ```

2. **`style.css`** — WordPress reads the header comment to register the theme. The actual visual CSS lives in `css/styles.css` and is enqueued from `functions.php`.

   ```css
   /*
   Theme Name: Touseef Murtaza
   Theme URI: https://touseefmurtaza.com/
   Author: Touseef Murtaza
   Description: One-page personal site.
   Version: 1.0.0
   License: GPL-2.0-or-later
   */
   ```

3. **`functions.php`** — enqueues the stylesheet + script:

   ```php
   <?php
   function touseef_enqueue_assets() {
       wp_enqueue_style(
           'touseef-styles',
           get_template_directory_uri() . '/css/styles.css',
           array(),
           '1.0.0'
       );
       wp_enqueue_style(
           'touseef-fonts',
           'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap',
           array(),
           null
       );
       wp_enqueue_script(
           'touseef-main',
           get_template_directory_uri() . '/js/main.js',
           array(),
           '1.0.0',
           true
       );
   }
   add_action('wp_enqueue_scripts', 'touseef_enqueue_assets');

   // Allow the inline theme-init <script> in the head (FOUC prevention)
   add_action('wp_head', function () {
       echo "<script>(function(){try{var s=localStorage.getItem('theme');var l=window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches;document.documentElement.setAttribute('data-theme',s||(l?'light':'dark'));}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();</script>";
   });
   ?>
   ```

4. **`index.php`** — mirror `index.html`. Replace asset paths with WordPress helpers and remove the duplicated `<head>` content (WordPress generates it via `wp_head()`).

   ```php
   <!DOCTYPE html>
   <html <?php language_attributes(); ?>>
   <head>
     <meta charset="<?php bloginfo('charset'); ?>">
     <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
     <title><?php wp_title('|', true, 'right'); bloginfo('name'); ?></title>
     <?php wp_head(); ?>
   </head>
   <body <?php body_class('id-top'); ?>>
     <!-- Paste the entire contents of <body>...</body> from index.html here. -->
     <!-- Update src/href paths:                                              -->
     <!--   assets/profile1.png  → <?php echo get_template_directory_uri(); ?>/assets/profile1.png -->
     <!--   assets/favicon.png  → <?php echo get_template_directory_uri(); ?>/assets/favicon.png -->
     <!-- (or leave assets/ paths and rely on enqueue + relative resolution.) -->
     <?php wp_footer(); ?>
   </body>
   </html>
   ```

5. **Package and install**:
   - ZIP the `touseef-site-theme/` directory.
   - **WP Admin → Appearance → Themes → Add New → Upload Theme** → select the ZIP → **Activate**.
   - **Settings → Reading → Your homepage displays → A static page** (create an empty Page first if needed).

---

## 3. Placeholders to swap before launch

Search the codebase for `TODO` to find every marker. The key ones:

| Where | What | File |
|---|---|---|
| **Profile photo** | `assets/profile1.png` is a generated placeholder. Replace with a real 600×600 (or larger square) headshot | `assets/profile1.png` |
| **OG image** | `assets/og-image.png` is a generated placeholder. Replace with a real 1200×630 PNG (Figma export, social-card generator, or a `magick` command on a custom design) | `assets/og-image.png` |
| **Canonical / OG URLs** | `https://touseefmurtaza.com/` → live domain | `index.html` (canonical link, og:url, JSON-LD url, image). Also `sitemap.xml` and `robots.txt` |
| **Testimonials** | Three placeholder quote cards | `index.html` (testimonials section) |
| **GitHub link** | `https://github.com/PLACEHOLDER` → real GitHub profile | `index.html` (footer social) |
| **Favicon ICO** | `<link rel="icon" type="image/x-icon" href="favicon.ico">` references an ICO file; either generate one (e.g. via [realfavicongenerator.net](https://realfavicongenerator.net/)) and place at the root, or remove the line | `index.html` `<head>` |

### Contact form (Resend)

The form posts JSON to `api/contact.php`, which calls the [Resend](https://resend.com/) HTTP API. The API key lives in `api/config.php`, which is **gitignored** — copy `api/config.example.php` and fill in real values on each environment.

```php
return [
    'resend_api_key' => 're_xxxxxxxxxxxxxxxxxxxx',
    'to_email'       => 'you@example.com',
    'from_email'     => 'Your Name <onboarding@resend.dev>',
];
```

- `onboarding@resend.dev` works without domain verification, but Resend will only deliver those messages to the verified email of the account owner — fine while testing. For production, verify your domain in the Resend dashboard and switch `from_email` to an address on that domain.
- Hostinger shared hosting runs PHP out of the box, so `api/contact.php` works as soon as the files are uploaded. `api/.htaccess` blocks direct HTTP access to the secrets file as defense-in-depth.
- The endpoint validates input server-side, includes a hidden honeypot field to drop bots, and returns `{ok: true}` on success or `{ok: false, error|errors}` on failure.

### Calendly popup

The "Book a call" CTAs use Calendly's popup widget (`assets.calendly.com/assets/external/widget.js`) so the booking flow opens in an overlay rather than a new tab — keeping visitors on the page. If the widget script fails to load, `js/main.js` falls back to opening the URL in a new tab so the CTA never silently breaks. Update the URL inside the `data-calendly="..."` attribute if your Calendly slug ever changes.

### Verifying after launch

- [Lighthouse](https://pagespeed.web.dev/) on mobile: target ≥ 95 for Performance, Accessibility, Best Practices, and 100 for SEO.
- [W3C HTML validator](https://validator.w3.org/) — paste the live URL, expect zero errors.
- Twitter / LinkedIn / Slack: paste the live URL into a draft message and confirm the OG card renders.
- Search Console: submit `https://yourdomain.com/sitemap.xml`.

---

## Local preview

Any static server works. The simplest:

```bash
# Python 3
python3 -m http.server 8080
# or Node
npx serve -p 8080 .
```

Then open `http://localhost:8080`.

Test breakpoints in DevTools at **360 / 768 / 1024 / 1440 px**, toggle theme via the header button, and verify the mobile menu opens, traps focus, and closes on Esc.

## Chat assistant (api/chat.php)

The "Chat with me" widget calls Claude Haiku 5.5 (`claude-haiku-5-5`, set in `api/chat.php`) through the official Anthropic PHP SDK.

- **What it knows:** `api/chat-knowledge.md`. Edit it and push; no code changes needed.
- **API key:** GitHub secret `ANTHROPIC_API_KEY`. The deploy writes it into `api/config.php`. Without it, the widget stays hidden.
- **Limits and spend cap:** optional keys in `api/config.php` (see `api/config.example.php`).
- **Dependencies:** `api/vendor` is *not* uploaded by the FTP deploy (Hostinger ends FTP sessions after 60 minutes, and the SDK is thousands of files). Install it on the server instead, whenever `composer.lock` changes. Hostinger SSH must be on:

  ```sh
  mkdir -p ~/chat-build && cd ~/chat-build
  curl -fsSLO https://raw.githubusercontent.com/touseefmurtaza/touseefmurtaza/master/composer.json
  curl -fsSLO https://raw.githubusercontent.com/touseefmurtaza/touseefmurtaza/master/composer.lock
  composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader
  rm -rf ~/domains/touseefmurtaza.com/public_html/api/vendor
  mv api/vendor ~/domains/touseefmurtaza.com/public_html/api/vendor
  ```
