import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Printer,
} from 'lucide-react';
import { downloadBlobFile, printHtmlDocument, sanitizeFileName } from '../../lib/printUtils';
import { todayIso } from '../../lib/mediaUtils';

interface SetupMigrationGuidePanelProps {
  schoolName: string;
  adminEmail: string;
  defaultOpen?: boolean;
  openTrigger?: number;
  onOpenUserManual?: () => void;
}

type GuideSectionId =
  | 'proforma'
  | 'github_cloud'
  | 'hostinger_zip'
  | 'domain_ssl'
  | 'firebase_console'
  | 'android_app'
  | 'checklist';

const GUIDE_TABS: Array<{ id: GuideSectionId; label: string }> = [
  { id: 'proforma', label: '1. प्रोजेक्ट बायोडाटा' },
  { id: 'github_cloud', label: '2. GitHub → Netlify / Vercel / Render' },
  { id: 'hostinger_zip', label: '3. ZIP → Hostinger (hPanel/cPanel)' },
  { id: 'domain_ssl', label: '4. नया डोमेन व SSL' },
  { id: 'firebase_console', label: '5. Firebase Console व Maps' },
  { id: 'android_app', label: '6. Android App व Play Store' },
  { id: 'checklist', label: '7. फाइनल चेकलिस्ट' },
];

const ASSETLINKS_JSON = `[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "in.mmpsnagora.www.twa",
      "sha256_cert_fingerprints": [
        "1C:59:D7:DD:4A:81:3C:2E:2D:FC:9E:EF:C4:C8:70:0D:F9:1F:72:FD:09:22:5D:EF:E7:57:98:00:C8:D0:C4:33",
        "PLAY_CONSOLE_APP_SIGNING_SHA256_यहाँ_जोड़ें"
      ]
    }
  }
]`;

const ENV_TEMPLATE = `VITE_GOOGLE_MAPS_API_KEY=आपकी_गूगल_मैप्स_की
APP_URL=https://आपका-नया-डोमेन.in`;

const BUILD_COMMANDS = `npm install
npm run build`;

const GIT_UPLOAD_COMMANDS = `git init
git add .
git commit -m "Initial School ERP Upload"
git branch -M main
git remote add origin https://github.com/आपका-यूज़रनेम/school-erp.git
git push -u origin main`;

const HTACCESS_CODE = `<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>

<FilesMatch "^(index\\.html|sw\\.js|manifest\\.webmanifest)$">
  Header set Cache-Control "no-cache, no-store, must-revalidate"
</FilesMatch>`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPrintableGuideHtml(schoolName: string, adminEmail: string): string {
  const safeSchool = escapeHtml(schoolName || 'Madani Memorial Public School');
  const safeEmail = escapeHtml(adminEmail || 'mmps55864@gmail.com');
  const dateStr = escapeHtml(todayIso());

  return `
    <div style="font-family:'Noto Sans Devanagari','Plus Jakarta Sans','DM Sans',sans-serif;color:#0f172a;line-height:1.6;font-size:12.5px;padding:6px 4px;">
      <div style="border-bottom:2px solid #0B1D51;padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
        <div>
          <div style="font-size:11px;font-weight:700;color:#D90429;letter-spacing:0.04em;">SUPER ADMIN PERMANENT HANDBOOK</div>
          <h1 style="margin:4px 0 2px;font-size:20px;font-weight:800;color:#0B1D51;">${safeSchool} — ERP Setup &amp; Migration Guide</h1>
          <div style="font-size:11.5px;color:#475569;">GitHub, ZIP Backup, Hostinger (hPanel/cPanel), Netlify/Vercel/Render, Domain DNS &amp; Firebase Console</div>
        </div>
        <div style="text-align:right;font-size:11px;color:#475569;font-family:'JetBrains Mono',monospace;">
          <div>Admin: ${safeEmail}</div>
          <div>Generated: ${dateStr}</div>
        </div>
      </div>

      <h2 style="font-size:15px;font-weight:800;color:#0B1D51;margin:16px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
        भाग 1: प्रोजेक्ट बायोडाटा (Technical Proforma &amp; Environment Keys)
      </h2>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;font-size:12px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;width:34%;">विवरण (Parameter)</th>
            <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">मान (Exact Value)</th>
          </tr>
        </thead>
        <tbody>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:600;">टेक्नोलॉजी स्टैक</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Express (server.ts)</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:600;">Node.js वर्ज़न</td><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">Node.js 22 LTS (न्यूनतम 20+)</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:600;">Install / Build Command</td><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">npm install  |  npm run build</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:600;">Output / Publish Folder</td><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">dist</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:600;">Server Start Command &amp; Port</td><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">npm start (NODE_ENV=production, PORT=3000)</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:600;">डेटाबेस व लॉगिन</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">Firebase Firestore &amp; Auth (firebase-applet-config.json पहले से कोड में जुड़ा है)</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:600;">रेडीमेड होस्टिंग फ़ाइलें</td><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">netlify.toml, vercel.json, render.yaml, Dockerfile</td></tr>
        </tbody>
      </table>

      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:12px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;width:34%;">Environment Variable</th>
            <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">उपयोग (Purpose)</th>
            <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;width:20%;">आवश्यकता</th>
          </tr>
        </thead>
        <tbody>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">VITE_GOOGLE_MAPS_API_KEY</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">स्कूल बस लाइव GPS ट्रैकिंग मैप दिखाने के लिए</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">बस मैप के लिए ज़रूरी</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">APP_URL</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">आपका लाइव डोमेन (उदा. https://mmpsnagora.in)</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">ज़रूरी</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">NODE_ENV / PORT</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">NODE_ENV=production और PORT=3000 (Render/VPS सर्वर हेतु)</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">केवल Node Server पर</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">VITE_SUPABASE_URL / ANON_KEY</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">वैकल्पिक Row-Level PostgreSQL बैकअप इंजन के लिए</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">वैकल्पिक</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">GEMINI_API_KEY</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">AI आधारित फीचर्स के लिए</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">वैकल्पिक</td></tr>
        </tbody>
      </table>

      <h2 style="font-size:15px;font-weight:800;color:#0B1D51;margin:16px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
        भाग 2: GitHub से नई होस्टिंग पर लाइव करना (Netlify / Vercel / Render)
      </h2>
      <p style="margin:0 0 8px;"><strong>ध्यान दें:</strong> GitHub के Free Plan में Private और Public Repositories लाइफटाइम ₹0 (मुफ़्त) हैं। अपनी स्कूल ERP Repository को हमेशा <strong>Private</strong> रखें।</p>
      <div style="margin-bottom:10px;">
        <strong>विकल्प A — Netlify (100% Free, Auto-Deploy):</strong>
        <ol style="margin:4px 0 0 18px;padding:0;">
          <li><strong>app.netlify.com</strong> खोलें → <strong>Sign in with GitHub</strong> करें।</li>
          <li><strong>Add new site → Import an existing project → Deploy with GitHub</strong> चुनें और अपनी ERP Repository सेलेक्ट करें।</li>
          <li><code>netlify.toml</code> से Build command = <code>npm run build</code> और Publish directory = <code>dist</code> अपने-आप भर जाएँगे।</li>
          <li><strong>Environment variables</strong> में <code>VITE_GOOGLE_MAPS_API_KEY</code> और <code>APP_URL</code> जोड़ें → <strong>Deploy site</strong> दबाएँ।</li>
        </ol>
      </div>
      <div style="margin-bottom:10px;">
        <strong>विकल्प B — Vercel (100% Free, Auto-Deploy):</strong>
        <ol style="margin:4px 0 0 18px;padding:0;">
          <li><strong>vercel.com</strong> खोलें → <strong>Continue with GitHub</strong> → <strong>Add New → Project</strong> → Repository के सामने <strong>Import</strong> दबाएँ।</li>
          <li>Framework अपने-आप <code>Vite</code> (<code>npm run build</code> / <code>dist</code>) डिटेक्ट हो जाएगा → Environment Variables जोड़कर <strong>Deploy</strong> दबाएँ।</li>
        </ol>
      </div>
      <div style="margin-bottom:12px;">
        <strong>विकल्प C — Render (Full Node.js Backend Server सहित):</strong>
        <ol style="margin:4px 0 0 18px;padding:0;">
          <li><strong>render.com</strong> → GitHub से लॉगिन → <strong>New + → Web Service</strong> → अपनी Repository जोड़ें।</li>
          <li>Runtime = <code>Node</code>, Build Command = <code>npm ci &amp;&amp; npm run build</code>, Start Command = <code>npm start</code>, Environment Variables में <code>NODE_ENV=production</code>, <code>PORT=3000</code>, <code>APP_URL</code> और <code>VITE_GOOGLE_MAPS_API_KEY</code> जोड़ें → <strong>Create Web Service</strong>।</li>
        </ol>
      </div>

      <h2 style="font-size:15px;font-weight:800;color:#0B1D51;margin:16px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;page-break-before:auto;">
        भाग 3: डाउनलोड की हुई ZIP फ़ाइल से Hostinger (hPanel / cPanel) पर सेटअप
      </h2>
      <ol style="margin:4px 0 10px 18px;padding:0;">
        <li><strong>कंप्यूटर पर Build बनाएँ:</strong> <code>nodejs.org</code> से Node.js LTS इंस्टॉल करें → ERP की ZIP फ़ाइल Extract करें → फोल्डर के अंदर <code>.env</code> फ़ाइल बनाकर उसमें <code>VITE_GOOGLE_MAPS_API_KEY</code> और <code>APP_URL</code> सेव करें।</li>
        <li>फोल्डर में CMD/Terminal खोलकर चलाएँ: <code>npm install</code> और फिर <code>npm run build</code>। इससे <strong><code>dist</code></strong> फोल्डर तैयार होगा।</li>
        <li><strong><code>dist</code></strong> फोल्डर के अंदर की सारी फ़ाइलें चुनकर एक ZIP फ़ाइल (<code>mmps-live.zip</code>) बना लें।</li>
        <li><strong>Hostinger में अपलोड करें:</strong> <strong>hpanel.hostinger.com</strong> → Websites → Manage → <strong>Files → File Manager</strong> (या cPanel → File Manager) → <strong><code>public_html</code></strong> खोलें (पुरानी <code>default.php</code> हटाएँ)।</li>
        <li><strong>Upload</strong> करके <code>mmps-live.zip</code> डालें → Right-Click → <strong>Extract</strong> (Folder path में सिर्फ <code>.</code> लिखें ताकि <code>index.html</code> सीधे <code>public_html/index.html</code> पर आए) → खाली ZIP डिलीट करें।</li>
        <li><strong><code>.htaccess</code> फ़ाइल बनाएँ (अनिवार्य):</strong> <code>public_html</code> में New File → नाम <code>.htaccess</code> → नीचे दिया कोड पेस्ट कर Save करें:</li>
      </ol>
      <pre style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px 10px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:10.5px;white-space:pre-wrap;margin:6px 0 12px;">${escapeHtml(HTACCESS_CODE)}</pre>

      <div style="margin-bottom:12px;">
        <strong>यदि ZIP को नए GitHub अकाउंट पर अपलोड करना हो (CMD कमांड्स):</strong>
        <pre style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px 10px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:10.5px;white-space:pre-wrap;margin:4px 0 0;">${escapeHtml(GIT_UPLOAD_COMMANDS)}</pre>
      </div>

      <h2 style="font-size:15px;font-weight:800;color:#0B1D51;margin:16px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
        भाग 4: नया डोमेन (DNS Settings) व Free SSL (HTTPS 🔒)
      </h2>
      <ol style="margin:4px 0 12px 18px;padding:0;">
        <li>अपनी होस्टिंग (Netlify / Vercel / Render) की <strong>Domains / Custom Domains</strong> सेटिंग में नया डोमेन जोड़ें।</li>
        <li>अपने डोमेन रजिस्ट्रार (Hostinger / GoDaddy / BigRock) के <strong>DNS Management / DNS Zone</strong> में होस्टिंग द्वारा दिया गया <strong>A Record</strong> और <strong>CNAME (www)</strong> सेव करें।</li>
        <li><strong>Hostinger hPanel</strong> में होस्टिंग होने पर <strong>Security → SSL</strong> में जाकर सुनिश्चित करें कि <strong>SSL Active</strong> और <strong>Force HTTPS = ON</strong> है। (Netlify/Vercel पर SSL अपने-आप 15 मिनट – 2 घंटे में चालू हो जाता है।)</li>
      </ol>

      <h2 style="font-size:15px;font-weight:800;color:#0B1D51;margin:16px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
        भाग 5: Firebase Console व Google Maps की अनिवार्य सेटिंग्स
      </h2>
      <ol style="margin:4px 0 12px 18px;padding:0;">
        <li><strong>नया डोमेन Authorize करना (वरना लॉगिन नहीं चलेगा):</strong> <strong>console.firebase.google.com</strong> पर <code>${safeEmail}</code> से लॉगिन करें → अपना प्रोजेक्ट चुनें → बाएँ मेनू में <strong>Build → Authentication → Settings → Authorized domains → Add domain</strong> में अपना नया डोमेन (<code>newdomain.in</code> और <code>www.newdomain.in</code>) जोड़ें।</li>
        <li><strong>Firestore Database:</strong> <strong>Build → Firestore Database</strong> में <em>Data</em> (डेटा हाथ से डिलीट न करें), <em>Rules</em> (सुरक्षा नियम) और <em>Usage</em> (फ्री कोटा: ~50,000 Reads, 20,000 Writes व 1 GB Storage रोज़ मुफ़्त) दिखते हैं।</li>
        <li><strong>नया Firebase प्रोजेक्ट बनाने पर:</strong> ⚙️ <strong>Project Settings → Your apps</strong> से नया <code>firebaseConfig</code> लेकर प्रोजेक्ट की <code>firebase-applet-config.json</code> में डालें, नया Build बनाएँ, और ERP के Backup सेक्शन में अपनी <code>.json</code> बैकअप फ़ाइल से <strong>Restore</strong> कर लें।</li>
        <li><strong>Google Maps Key:</strong> यदि बस मैप न दिखे तो <strong>console.cloud.google.com → APIs &amp; Services → Credentials</strong> में अपनी Maps Key के <em>HTTP referrers</em> में <code>https://newdomain.in/*</code> जोड़कर Save करें।</li>
        <li><strong>बिलिंग सुरक्षा:</strong> Google Cloud Billing में ₹100 या ₹500 का <strong>Budget Email Alert</strong> लगाकर रखें।</li>
      </ol>

      <h2 style="font-size:15px;font-weight:800;color:#0B1D51;margin:16px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
        भाग 6: Android मोबाइल ऐप (Chrome PWA व Google Play Store अपलोड गाइड)
      </h2>
      <div style="margin-bottom:8px;">
        <strong>A. बिना Play Store के मोबाइल में App की तरह उपयोग (Chrome / Safari PWA):</strong>
        <ul style="margin:4px 0 0 18px;padding:0;">
          <li><strong>Android (Google Chrome):</strong> अपना लाइव डोमेन (<code>https://www.mmpsnagora.in</code>) खोलें → ऊपर दाएँ <strong>⋮ (3 Dots) → Install app / Add to Home screen</strong> दबाएँ। स्कूल के लोगो वाला फुल-स्क्रीन ऐप होम स्क्रीन पर जुड़ जाएगा।</li>
          <li><strong>iPhone (Safari):</strong> लाइव डोमेन खोलें → नीचे <strong>Share (⬆️) → Add to Home Screen → Add</strong> दबाएँ।</li>
          <li><strong>बस ड्राइवर GPS शॉर्टकट:</strong> ड्राइवर के मोबाइल पर <code>https://www.mmpsnagora.in/?portal=bus_driver</code> खोलकर Home Screen पर Add कर दें।</li>
        </ul>
      </div>
      <div style="margin-bottom:8px;">
        <strong>B. PWABuilder से Android .APK और Play Store .AAB फ़ाइल बनाना:</strong>
        <ol style="margin:4px 0 0 18px;padding:0;">
          <li><strong>https://www.pwabuilder.com</strong> खोलें → अपना लाइव <code>https://</code> डोमेन डालें और <strong>Start</strong> दबाएँ।</li>
          <li>रिपोर्ट कार्ड में <strong>Package for Stores → Android (Google Play) → Generate Package</strong> पर क्लिक करें।</li>
          <li><strong>Package ID:</strong> <code>in.mmpsnagora.www.twa</code> (या नए डोमेन का रिवर्स नाम), <strong>App Name:</strong> <code>${safeSchool} ERP</code>, <strong>Host:</strong> आपका डोमेन, <strong>Start URL:</strong> <code>/</code>, <strong>Signing key:</strong> New चुनें → <strong>Download Package</strong> दबाएँ।</li>
          <li>डाउनलोड हुई ZIP में 4 ज़रूरी चीज़ें मिलेंगी: <code>.aab</code> (Play Store के लिए), <code>.apk</code> (सीधे फोन में टेस्ट करने हेतु), <code>assetlinks.json</code> (URL बार हटाने हेतु) और <code>signing.keystore</code> + पासवर्ड (इसे हमेशा सुरक्षित रखें!)।</li>
        </ol>
      </div>
      <div style="margin-bottom:8px;">
        <strong>C. URL पट्टी हटाने के लिए <code>public/.well-known/assetlinks.json</code> सेटअप:</strong>
        <pre style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px 10px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:10px;white-space:pre-wrap;margin:4px 0 0;">${escapeHtml(ASSETLINKS_JSON)}</pre>
      </div>
      <div style="margin-bottom:12px;">
        <strong>D. Google Play Console पर ऐप अपलोड व पब्लिश करने के 8 स्टेप्स:</strong>
        <ol style="margin:4px 0 0 18px;padding:0;">
          <li><strong>play.google.com/console</strong> पर Developer Account बनाएँ (एक बार $25 फीस + पहचान सत्यापन)।</li>
          <li><strong>Create app</strong> → App Name, Default Language, App/Free चुनें → Create।</li>
          <li><strong>Main Store Listing:</strong> Short/Full Description, <strong>512×512 PNG App Icon</strong> (<code>public/pwa-512x512.png</code>), <strong>1024×500 Feature Graphic</strong> और कम से कम 2–4 मोबाइल स्क्रीनशॉट्स अपलोड करें।</li>
          <li><strong>App Content:</strong> Privacy Policy URL, Content Rating (Everyone), Target Audience और Data Safety फॉर्म भरें।</li>
          <li><strong>Closed Testing (पर्सनल अकाउंट हेतु):</strong> कम से कम <strong>12 टेस्टर्स (Gmail ID)</strong> जोड़कर 14 दिन टेस्टिंग पूरी करें और <code>.aab</code> अपलोड करें।</li>
          <li><strong>Play App Signing SHA-256 जोड़ें:</strong> Play Console → <strong>Test and release → Setup → App signing</strong> से <strong>SHA-256 certificate fingerprint</strong> कॉपी करके अपने प्रोजेक्ट की <code>public/.well-known/assetlinks.json</code> फ़ाइल में जोड़कर वेबसाइट दोबारा Deploy करें (इससे Play Store ऐप बिना ब्राउज़र पट्टी के 100% नेटिव खुलेगा)।</li>
          <li><strong>Production Release:</strong> Production → Create new release → अपनी <code>.aab</code> फ़ाइल अपलोड कर <strong>Send for review</strong> दबाएँ।</li>
          <li><strong>ऑटो-अपडेट लाभ:</strong> एक बार Play Store पर लाइव होने के बाद, जब भी आप वेबसाइट/ERP में कोई नया फ़ीचर या बदलाव करेंगे, वह <strong>बिना दोबारा .aab अपलोड किए</strong> सभी छात्रों, स्टाफ व अभिभावकों के Android ऐप में अपने-आप अपडेट हो जाएगा!</li>
        </ol>
      </div>

      <h2 style="font-size:15px;font-weight:800;color:#0B1D51;margin:16px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">
        भाग 7: लाइव होने के बाद की जाँच सूची (Final Verification Checklist)
      </h2>
      <ul style="margin:4px 0 0 18px;padding:0;">
        <li>[ ] नए डोमेन पर <code>https://</code> (ताले का निशान 🔒) सही से दिख रहा है।</li>
        <li>[ ] लॉगिन स्क्रीन पर स्कूल का नाम व लोगो सही खुल रहा है।</li>
        <li>[ ] Super Admin लॉगिन के बाद Firebase का पूरा पुराना डेटा (छात्र, स्टाफ, फीस) अपने-आप लोड हो गया है।</li>
        <li>[ ] मोबाइल Chrome में <strong>Install App / Add to Home Screen</strong> व <code>/.well-known/assetlinks.json</code> सही काम कर रहे हैं।</li>
        <li>[ ] ड्राइवर बस ट्रैकिंग लिंक व लाइव मैप सही से खुल रहे हैं।</li>
      </ul>
    </div>
  `;
}

export const SetupMigrationGuidePanel: React.FC<SetupMigrationGuidePanelProps> = ({
  schoolName,
  adminEmail,
  defaultOpen = false,
  openTrigger = 0,
  onOpenUserManual,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultOpen);
  const [activeSection, setActiveSection] = useState<GuideSectionId>('proforma');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  React.useEffect(() => {
    if (openTrigger > 0) {
      setIsExpanded(true);
    }
  }, [openTrigger]);

  const handleCopyBlock = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      // Fallback ignored silently if clipboard blocked
    }
  };

  const handlePrintPdfGuide = () => {
    const html = buildPrintableGuideHtml(schoolName, adminEmail);
    printHtmlDocument(
      `${sanitizeFileName(schoolName || 'MMPS')}_Setup_Migration_Guide_${todayIso()}`,
      html,
      {
        orientation: 'PORTRAIT',
        perPage: 1,
        fontScale: 'NORMAL',
        marginPreset: 'STANDARD',
      }
    );
  };

  const handleDownloadOfflineHtml = () => {
    const bodyHtml = buildPrintableGuideHtml(schoolName, adminEmail);
    const fullDoc = `<!doctype html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(schoolName || 'MMPS')} — Setup &amp; Migration Guide</title>
  <style>
    body { max-width: 920px; margin: 24px auto; padding: 24px; background: #ffffff; color: #0f172a; }
    @media print { body { margin: 0; padding: 8mm; } }
  </style>
</head>
<body>${bodyHtml}</body>
</html>`;
    const blob = new Blob([fullDoc], { type: 'text/html;charset=utf-8' });
    downloadBlobFile(
      blob,
      `${sanitizeFileName(schoolName || 'MMPS')}_Setup_Migration_Guide_${todayIso()}.html`
    );
  };

  const renderCodeBlock = (blockKey: string, title: string, code: string) => (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{title}</span>
        <button
          type="button"
          onClick={() => void handleCopyBlock(blockKey, code)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          {copiedKey === blockKey ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>कॉपी हो गया</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>कॉपी करें</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto leading-relaxed whitespace-pre-wrap">
        {code}
      </pre>
    </div>
  );

  return (
    <section
      id="mmps-setup-migration-guide"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header Row */}
      <div className="p-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Super Admin Handbook</span>
            <span aria-hidden="true">·</span>
            <span>GitHub · ZIP · Hostinger · Firebase</span>
          </div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#0018A8] dark:text-sky-400 shrink-0" />
            <span>ERP Setup &amp; Migration Guide (नई होस्टिंग, डोमेन व Firebase पूर्ण गाइड)</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl">
            इस ERP को GitHub या डाउनलोड की हुई ZIP फ़ाइल से Hostinger (hPanel/cPanel), Netlify, Vercel, Render या नए डोमेन व नए Firebase अकाउंट पर सेटअप करने की स्थायी स्टेप-बाय-स्टेप गाइडबुक।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenUserManual && (
            <button
              type="button"
              onClick={onOpenUserManual}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D90429] hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>3-यूज़र मैनुअल (PDF)</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrintPdfGuide}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadOfflineHtml}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Offline Guide (.HTML)</span>
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>{isExpanded ? 'गाइड बंद करें' : 'गाइड पढ़ें'}</span>
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-5 space-y-5">
          {/* Interactive Section Switcher */}
          <div
            role="tablist"
            aria-label="Setup and Migration Guide Sections"
            className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700"
          >
            {GUIDE_TABS.map((tab) => {
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSection(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0B1D51] text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Section 1: Proforma */}
          {activeSection === 'proforma' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
                  प्रोजेक्ट का तकनीकी बायोडाटा (Technical Proforma)
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2.5 px-3.5 font-semibold text-slate-700 dark:text-slate-300 w-56">
                          विवरण (Parameter)
                        </th>
                        <th className="py-2.5 px-3.5 font-semibold text-slate-700 dark:text-slate-300">
                          मान (Exact Value)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium">टेक्नोलॉजी स्टैक</td>
                        <td className="py-2.5 px-3.5">React 19 · TypeScript · Vite 8 · Tailwind CSS v4 · Express (server.ts)</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium">Node.js वर्ज़न</td>
                        <td className="py-2.5 px-3.5 font-mono tabular-nums">Node.js 22 LTS (न्यूनतम 20+)</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium">Install / Build Command</td>
                        <td className="py-2.5 px-3.5 font-mono">npm install  /  npm run build</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium">Output / Publish Folder</td>
                        <td className="py-2.5 px-3.5 font-mono">dist</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium">Server Start &amp; Port</td>
                        <td className="py-2.5 px-3.5 font-mono tabular-nums">npm start (NODE_ENV=production · PORT=3000)</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium">डेटाबेस व लॉगिन</td>
                        <td className="py-2.5 px-3.5">Firebase Firestore &amp; Auth (firebase-applet-config.json पहले से जुड़ा है)</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium">रेडीमेड कॉन्फ़िग फ़ाइलें</td>
                        <td className="py-2.5 px-3.5 font-mono">netlify.toml · vercel.json · render.yaml · Dockerfile</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
                  ज़रूरी Environment Variables (नई होस्टिंग की Settings में डालने हेतु)
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2.5 px-3.5 font-semibold text-slate-700 dark:text-slate-300 w-60">
                          Variable Name
                        </th>
                        <th className="py-2.5 px-3.5 font-semibold text-slate-700 dark:text-slate-300">
                          किस काम आता है?
                        </th>
                        <th className="py-2.5 px-3.5 font-semibold text-slate-700 dark:text-slate-300 w-40">
                          आवश्यकता
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                      <tr>
                        <td className="py-2.5 px-3.5 font-mono">VITE_GOOGLE_MAPS_API_KEY</td>
                        <td className="py-2.5 px-3.5">स्कूल बस लाइव GPS ट्रैकिंग मैप दिखाने के लिए</td>
                        <td className="py-2.5 px-3.5 font-medium">बस मैप के लिए ज़रूरी</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-mono">APP_URL</td>
                        <td className="py-2.5 px-3.5">आपका नया लाइव डोमेन (जैसे https://mynewschool.in)</td>
                        <td className="py-2.5 px-3.5 font-medium">ज़रूरी</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-mono">NODE_ENV / PORT</td>
                        <td className="py-2.5 px-3.5">NODE_ENV=production और PORT=3000</td>
                        <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-400">केवल Node Server पर</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-mono">VITE_SUPABASE_URL / ANON_KEY</td>
                        <td className="py-2.5 px-3.5">वैकल्पिक Row-Level PostgreSQL डेटाबेस हेतु</td>
                        <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-400">वैकल्पिक</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-mono">GEMINI_API_KEY</td>
                        <td className="py-2.5 px-3.5">AI फीचर चलाने हेतु</td>
                        <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-400">वैकल्पिक</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Section 2: GitHub -> Cloud */}
          {activeSection === 'github_cloud' && (
            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <p className="text-slate-800 dark:text-slate-200 font-medium">
                GitHub का Free Plan अनलिमिटेड Private व Public Repositories के लिए लाइफटाइम मुफ़्त (₹0) है। सुरक्षा के लिए अपनी Repository को हमेशा <strong>Private</strong> रखें।
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    विकल्प A: Netlify (100% Free)
                  </h3>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li><strong>app.netlify.com</strong> पर GitHub से लॉगिन करें।</li>
                    <li><strong>Add new site → Import an existing project → Deploy with GitHub</strong> चुनें।</li>
                    <li>अपनी ERP Repository चुनें — <code className="font-mono">netlify.toml</code> से Build (<code className="font-mono">npm run build</code>) और Publish (<code className="font-mono">dist</code>) अपने-आप भर जाएँगे।</li>
                    <li><strong>Environment variables</strong> में Keys डालें और <strong>Deploy site</strong> दबाएँ।</li>
                  </ol>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    विकल्प B: Vercel (100% Free)
                  </h3>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li><strong>vercel.com</strong> पर GitHub से लॉगिन करें।</li>
                    <li><strong>Add New → Project</strong> में अपनी ERP Repository पर <strong>Import</strong> दबाएँ।</li>
                    <li><code className="font-mono">vercel.json</code> के कारण Vite, <code className="font-mono">npm run build</code> और <code className="font-mono">dist</code> अपने-आप सेट हो जाएँगे।</li>
                    <li>Environment Variables जोड़कर <strong>Deploy</strong> दबाएँ।</li>
                  </ol>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    विकल्प C: Render (Full Node Server)
                  </h3>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li><strong>render.com</strong> पर GitHub से लॉगिन करें → <strong>New + → Web Service</strong>।</li>
                    <li>अपनी ERP Repository कनेक्ट करें (या <code className="font-mono">render.yaml</code> Blueprint चुनें)।</li>
                    <li>Build: <code className="font-mono">npm ci &amp;&amp; npm run build</code> और Start: <code className="font-mono">npm start</code> रखें।</li>
                    <li><code className="font-mono">NODE_ENV=production</code>, <code className="font-mono">PORT=3000</code> व अन्य Keys जोड़कर Create दबाएँ।</li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* Section 3: ZIP -> Hostinger hPanel / cPanel */}
          {activeSection === 'hostinger_zip' && (
            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    स्टेप-बाय-स्टेप: डाउनलोड की हुई ZIP से Hostinger पर लाइव करना
                  </h3>
                  <ol className="list-decimal list-inside space-y-2">
                    <li>कंप्यूटर में <strong>nodejs.org</strong> से <strong>Node.js (LTS)</strong> इंस्टॉल करें और अपनी ERP ZIP फ़ाइल को <strong>Extract All</strong> करें।</li>
                    <li>फोल्डर में <strong><code className="font-mono">.env</code></strong> फ़ाइल बनाकर Maps Key और नया डोमेन सेव करें।</li>
                    <li>फोल्डर में CMD/Terminal खोलकर <code className="font-mono">npm install</code> और <code className="font-mono">npm run build</code> चलाएँ — इससे <strong><code className="font-mono">dist</code></strong> फोल्डर तैयार होगा।</li>
                    <li><strong><code className="font-mono">dist</code></strong> के अंदर की सारी फ़ाइलें चुनकर एक छोटी ZIP (<code className="font-mono">mmps-live.zip</code>) बनाएँ।</li>
                    <li><strong>hpanel.hostinger.com</strong> → Websites → Manage → <strong>Files → File Manager</strong> (या cPanel → File Manager) → <strong><code className="font-mono">public_html</code></strong> खोलें और पुरानी <code className="font-mono">default.php</code> हटा दें।</li>
                    <li><strong>Upload</strong> से <code className="font-mono">mmps-live.zip</code> डालें → Right-Click → <strong>Extract</strong> (Folder path में सिर्फ <strong><code className="font-mono">.</code></strong> लिखें ताकि <code className="font-mono">index.html</code> सीधे <code className="font-mono">public_html</code> में आए) → ZIP डिलीट करें।</li>
                    <li><code className="font-mono">public_html</code> के अंदर <strong>New File</strong> से <strong><code className="font-mono">.htaccess</code></strong> बनाकर दाईं ओर दिया कोड सेव करें।</li>
                  </ol>
                </div>

                <div className="space-y-3">
                  {renderCodeBlock('env', '.env फ़ाइल का फॉर्मेट (फोल्डर के अंदर बनाएँ)', ENV_TEMPLATE)}
                  {renderCodeBlock('build', 'Build बनाने के CMD कमांड्स', BUILD_COMMANDS)}
                  {renderCodeBlock('htaccess', 'Hostinger public_html/.htaccess कोड (404 एरर रोकने हेतु)', HTACCESS_CODE)}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  वैकल्पिक: यदि ZIP फ़ाइल को किसी नए GitHub अकाउंट पर अपलोड करना हो
                </h4>
                {renderCodeBlock('git', 'ZIP से नए GitHub Repository में Push करने के कमांड्स', GIT_UPLOAD_COMMANDS)}
              </div>
            </div>
          )}

          {/* Section 4: Domain & SSL */}
          {activeSection === 'domain_ssl' && (
            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    1. होस्टिंग में Custom Domain जोड़ें
                  </h3>
                  <p>
                    <strong>Netlify:</strong> Site Configuration → Domain management → Add a domain.<br />
                    <strong>Vercel:</strong> Project Settings → Domains → Add.<br />
                    <strong>Render:</strong> Settings → Custom Domains → Add.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    2. डोमेन पैनल में DNS सेट करें
                  </h3>
                  <p>
                    GoDaddy / Hostinger / BigRock में <strong>DNS Management / DNS Zone</strong> खोलें और अपनी होस्टिंग द्वारा दिया गया <strong>A Record (@)</strong> तथा <strong>CNAME Record (www)</strong> सेव कर दें।
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    3. Free SSL (HTTPS 🔒) चालू करें
                  </h3>
                  <p>
                    Hostinger hPanel में <strong>Security → SSL</strong> के अंदर <strong>SSL Active</strong> और <strong>Force HTTPS = ON</strong> रखें। Netlify / Vercel पर SSL 15 मिनट – 2 घंटे में अपने-आप चालू हो जाता है।
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Section 5: Firebase Console & Maps */}
          {activeSection === 'firebase_console' && (
            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    1. Authentication → Authorized Domains (अति आवश्यक)
                  </h3>
                  <ol className="list-decimal list-inside space-y-1">
                    <li><strong>console.firebase.google.com</strong> पर <span className="font-mono">{adminEmail}</span> से लॉगिन करें और अपना ERP प्रोजेक्ट चुनें।</li>
                    <li>बाएँ मेनू में <strong>Build → Authentication → Settings → Authorized domains</strong> खोलें।</li>
                    <li><strong>Add domain</strong> दबाकर अपना नया डोमेन (<code className="font-mono">newdomain.in</code> और <code className="font-mono">www.newdomain.in</code>) जोड़ें — इसके बिना नए डोमेन पर लॉगिन काम नहीं करेगा।</li>
                  </ol>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    2. Firestore Database व Free Quota
                  </h3>
                  <ul className="list-disc list-inside space-y-1">
                    <li><strong>Build → Firestore Database → Data:</strong> आपका पूरा स्कूल डेटा यहाँ सुरक्षित रहता है (हाथ से कुछ डिलीट न करें)।</li>
                    <li><strong>Rules टैब:</strong> डेटा सुरक्षा नियम (<code className="font-mono">firestore.rules</code>) यहाँ दिखते हैं।</li>
                    <li><strong>Usage टैब:</strong> Free Quota में रोज़ ~50,000 Reads, 20,000 Writes और 1 GB Storage मुफ़्त मिलता है।</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    3. कभी बिल्कुल नया Firebase प्रोजेक्ट बनाना पड़े तो
                  </h3>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>नए Firebase प्रोजेक्ट में <strong>⚙️ Project Settings → Your apps</strong> से <code className="font-mono">firebaseConfig</code> कॉपी करें।</li>
                    <li>इन मानों को प्रोजेक्ट की <code className="font-mono">firebase-applet-config.json</code> फ़ाइल में अपडेट कर नया Build बनाएँ।</li>
                    <li>नए ERP में लॉगिन कर Super Admin → <strong>Restore Backup (.JSON)</strong> से अपनी सेव की हुई बैकअप फ़ाइल रिस्टोर कर दें।</li>
                  </ol>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    4. Google Maps Key व Billing सुरक्षा
                  </h3>
                  <ul className="list-disc list-inside space-y-1">
                    <li>यदि नए डोमेन पर लाइव बस मैप न दिखे, तो <strong>console.cloud.google.com → APIs &amp; Services → Credentials</strong> में अपनी Maps Key के <em>HTTP referrers</em> में <code className="font-mono">https://newdomain.in/*</code> जोड़ दें।</li>
                    <li>खर्च सुरक्षा के लिए <strong>Billing → Budgets &amp; alerts</strong> में ₹100 या ₹500 का Email Alert लगा कर रखें।</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Section 6: Android App (PWA & Google Play Store) */}
          {activeSection === 'android_app' && (
            <div className="space-y-5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {/* Part A: Instant Mobile PWA Install */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    A. Android मोबाइल (Chrome PWA — तुरंत ₹0 में)
                  </h3>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>मोबाइल के <strong>Google Chrome</strong> में अपना लाइव डोमेन (<code className="font-mono">https://www.mmpsnagora.in</code>) खोलें।</li>
                    <li>ऊपर दाईं ओर <strong>⋮ (3 Dots)</strong> दबाएँ → <strong>Install app</strong> या <strong>Add to Home screen</strong> चुनें।</li>
                    <li>स्कूल लोगो वाला असली फुल-स्क्रीन ऐप मोबाइल की होम स्क्रीन पर जुड़ जाएगा।</li>
                  </ol>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    B. iPhone / iOS (Safari PWA) व बस ड्राइवर
                  </h3>
                  <ul className="list-disc list-inside space-y-1">
                    <li><strong>iPhone:</strong> Safari में वेबसाइट खोलें → नीचे <strong>Share (⬆️)</strong> → <strong>Add to Home Screen → Add</strong>।</li>
                    <li><strong>बस ड्राइवर GPS शॉर्टकट:</strong> ड्राइवर के फोन में <code className="font-mono">/?portal=bus_driver</code> लिंक खोलकर Home Screen पर Add कर दें।</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    C. ऑटो-अपडेट का बड़ा फायदा (TWA)
                  </h3>
                  <p>
                    चूँकि आपका Android ऐप <strong>Trusted Web Activity (TWA)</strong> है, इसलिए भविष्य में जब भी आप वेबसाइट/ERP में कोई नया फ़ीचर या डिज़ाइन जोड़ेंगे, वह <strong>बिना Play Store पर दोबारा .aab अपलोड किए</strong> सभी छात्रों, स्टाफ व अभिभावकों के मोबाइल ऐप में अपने-आप अपडेट हो जाएगा!
                  </p>
                </div>
              </div>

              {/* Part B & C: PWABuilder + assetlinks.json */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    चरण 1: PWABuilder से Android .AAB और .APK बनाना
                  </h3>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li>कंप्यूटर में <strong>https://www.pwabuilder.com</strong> खोलें → अपना लाइव <strong><code className="font-mono">https://</code></strong> डोमेन लिखें → <strong>Start</strong> दबाएँ।</li>
                    <li>रिपोर्ट खुलने पर <strong>Package for Stores → Android (Google Play) → Generate Package</strong> पर क्लिक करें।</li>
                    <li>ये विवरण भरें:
                      <ul className="list-disc list-inside ml-4 mt-1 space-y-0.5">
                        <li><strong>Package ID:</strong> <code className="font-mono">in.mmpsnagora.www.twa</code> (या नए डोमेन का रिवर्स नाम)</li>
                        <li><strong>App Name:</strong> <code className="font-mono">{schoolName} ERP</code></li>
                        <li><strong>Host / Start URL:</strong> आपका डोमेन व <code className="font-mono">/</code></li>
                        <li><strong>Signing Key:</strong> <strong>New</strong> चुनें और पासवर्ड नोट कर लें।</li>
                      </ul>
                    </li>
                    <li><strong>Download Package</strong> दबाएँ। मिली ZIP में <strong><code className="font-mono">.aab</code></strong> (Play Store हेतु), <strong><code className="font-mono">.apk</code></strong> (सीधे फोन में इंस्टॉल/टेस्ट हेतु), <strong><code className="font-mono">assetlinks.json</code></strong> और <strong><code className="font-mono">signing.keystore</code></strong> (इसे हमेशा सुरक्षित रखें!) मिलेंगे।</li>
                  </ol>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    चरण 2: URL पट्टी हटाना (<code className="font-mono">public/.well-known/assetlinks.json</code>)
                  </h3>
                  <p>
                    Android ऐप खोलने पर ऊपर ब्राउज़र की URL पट्टी न दिखे (100% नेटिव फुल-स्क्रीन ऐप लगे), इसके लिए नीचे वाली फ़ाइल आपकी वेबसाइट पर <strong><code className="font-mono">https://आपका-डोमेन/.well-known/assetlinks.json</code></strong> पर लाइव होनी चाहिए। यह पहले से आपके प्रोजेक्ट में तैयार है — Play Store पर अपलोड के बाद बस Play App Signing की SHA-256 जोड़कर दोबारा Deploy कर दें:
                  </p>
                  {renderCodeBlock(
                    'assetlinks',
                    'public/.well-known/assetlinks.json (Package ID व SHA-256)',
                    ASSETLINKS_JSON
                  )}
                </div>
              </div>

              {/* Part D: Google Play Console Upload */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  चरण 3: Google Play Store (Play Console) पर ऐप अपलोड व पब्लिश करने की पूरी प्रक्रिया
                </h3>
                <ol className="list-decimal list-inside grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                  <li><strong>Developer Account:</strong> <strong>play.google.com/console</strong> पर Google Play Developer Account बनाएँ (एक बार $25 फीस + ID सत्यापन)।</li>
                  <li><strong>Create App:</strong> डैशबोर्ड पर <strong>Create app</strong> दबाएँ → App Name, Default Language, App &amp; Free चुनकर Create करें।</li>
                  <li><strong>Store Listing ग्राफिक्स:</strong> Short/Full Description, <strong>512×512 PNG App Icon</strong> (<code className="font-mono">public/pwa-512x512.png</code>), <strong>1024×500 Feature Graphic</strong> और 2–4 मोबाइल स्क्रीनशॉट्स अपलोड करें।</li>
                  <li><strong>App Content &amp; Privacy:</strong> Privacy Policy URL, Content Rating (Everyone), Target Audience और Data Safety फॉर्म पूरा करें।</li>
                  <li><strong>Closed Testing (पर्सनल अकाउंट):</strong> कम से कम <strong>12 टेस्टर्स (Gmail IDs)</strong> जोड़कर अपनी <code className="font-mono">.aab</code> फ़ाइल अपलोड करें और 14 दिन की टेस्टिंग पूरी करें।</li>
                  <li><strong>Play App Signing SHA-256:</strong> Play Console → <strong>Test and release → Setup → App signing</strong> से <strong>SHA-256 fingerprint</strong> कॉपी करें → <code className="font-mono">public/.well-known/assetlinks.json</code> में जोड़कर वेबसाइट दोबारा Deploy करें।</li>
                  <li><strong>Production Release:</strong> Production → <strong>Create new release</strong> → अपनी <strong><code className="font-mono">.aab</code></strong> फ़ाइल अपलोड करें → Release notes लिखकर <strong>Save → Next → Send for review</strong> दबाएँ।</li>
                  <li><strong>Play Store पर लाइव:</strong> Google के रिव्यू (लगभग 2–5 दिन) के बाद आपका स्कूल ERP ऐप आधिकारिक रूप से <strong>Google Play Store</strong> पर सर्च और डाउनलोड के लिए लाइव हो जाएगा!</li>
                </ol>
              </div>
            </div>
          )}

          {/* Section 7: Final Checklist */}
          {activeSection === 'checklist' && (
            <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                नए डोमेन पर ERP लाइव होने के बाद इन 5 बिंदुओं की जाँच करें
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                {[
                  {
                    title: '1. HTTPS सुरक्षा ताला (SSL)',
                    detail: 'ब्राउज़र एड्रेस बार में https:// के साथ सुरक्षा ताला दिखाई दे रहा है।',
                  },
                  {
                    title: '2. स्कूल ब्रांडिंग व लॉगिन स्क्रीन',
                    detail: 'लॉगिन स्क्रीन पर स्कूल का नाम, दो-रंगी लोगो और School Selector सही दिख रहा है।',
                  },
                  {
                    title: '3. Firebase डेटा ऑटो-लोड',
                    detail: 'Super Admin लॉगिन करते ही सभी छात्र, स्टाफ, फीस व रिकॉर्ड अपने-आप खुल रहे हैं।',
                  },
                  {
                    title: '4. मोबाइल PWA ऐप इंस्टॉल',
                    detail: 'मोबाइल Chrome में खोलने पर Install App / Add to Home Screen विकल्प सही काम कर रहा है।',
                  },
                  {
                    title: '5. लाइव बस GPS ट्रैकिंग',
                    detail: 'ड्राइवर ट्रैकिंग लिंक और स्टूडेंट पोर्टल पर लाइव बस मैप बिना एरर के खुल रहा है।',
                  },
                ].map((item) => (
                  <div key={item.title} className="p-3.5 flex items-start gap-3">
                    <FileText className="w-4 h-4 text-[#0018A8] dark:text-sky-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100">{item.title}</div>
                      <div className="text-slate-600 dark:text-slate-400 mt-0.5">{item.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
