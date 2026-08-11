import Lenis from 'lenis';

// ==========================================================================
// 1. LENIS SMOOTH SCROLL ARCHITECTURE
// ==========================================================================
let lenis: Lenis | null = null;

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  lenis = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  function raf(time: number): void {
    lenis?.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);
}

// ==========================================================================
// 2. PRELOADER & TELEMETRY BOOT SEQUENCE
// ==========================================================================
const preloader = document.getElementById('preloader');
const preloaderBar = document.getElementById('preloader-progress');
const preloaderTelemetry = document.getElementById('preloader-telemetry');

const bootLogs = [
  '[SYS_INIT] MAILPORT TRANSPORT OS v0.0.3',
  '[MEM_CHECK] BOUNDED-MEMORY STREAM ENGINE ... PASS',
  '[SMTP_NET] SINGLE-CONNECTION POOL ... READY',
  '[PIPELINE] ALL TRANSPORT NODES ACTIVE',
];

let bootIndex = 0;
let progress = 0;

const bootInterval = setInterval(() => {
  progress += 25;
  if (preloaderBar) preloaderBar.style.width = `${progress}%`;
  if (preloaderTelemetry && bootLogs[bootIndex]) {
    preloaderTelemetry.innerText = bootLogs[bootIndex];
    bootIndex++;
  }

  if (progress >= 100) {
    clearInterval(bootInterval);
    setTimeout(() => {
      preloader?.classList.add('loaded');
    }, 300);
  }
}, 180);

// ==========================================================================
// 3. HERO CANVAS TRANSPORT PIPELINE ANIMATION
// ==========================================================================
const canvas = document.getElementById('hero-pipeline-canvas') as HTMLCanvasElement | null;

if (canvas) {
  const ctx = canvas.getContext('2d');
  let width = (canvas.width = canvas.parentElement?.clientWidth || 600);
  let height = (canvas.height = canvas.parentElement?.clientHeight || 440);

  window.addEventListener('resize', () => {
    if (canvas.parentElement) {
      width = canvas.width = canvas.parentElement.clientWidth;
      height = canvas.height = canvas.parentElement.clientHeight;
    }
  });

  interface Packet {
    x: number;
    y: number;
    speed: number;
    size: number;
    alpha: number;
    label: string;
  }

  const packets: Packet[] = [];
  const nodeLabels = ['MIME_PART', 'UTF8_CHUNK', 'BASE64_STREAM', 'SMTP_DATA'];

  for (let i = 0; i < 8; i++) {
    packets.push({
      x: Math.random() * width,
      y: 100 + Math.random() * (height - 200),
      speed: 1.5 + Math.random() * 2.5,
      size: 4 + Math.random() * 3,
      alpha: 0.4 + Math.random() * 0.6,
      label: nodeLabels[i % nodeLabels.length],
    });
  }

  let mouseX = width / 2;
  let mouseY = height / 2;

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
  });

  function renderPipeline(): void {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Draw Network Routing Lines
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.15)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);

    const yMid = height / 2;
    ctx.moveTo(50, yMid - 60);
    ctx.lineTo(width - 50, yMid - 60);

    ctx.moveTo(50, yMid + 60);
    ctx.lineTo(width - 50, yMid + 60);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Central MailPort Processing Hub Node
    const hubX = width / 2;
    const hubY = height / 2;

    ctx.beginPath();
    ctx.arc(hubX, hubY, 32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(37, 99, 235, 0.2)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#60a5fa';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MAILPORT_CORE', hubX, hubY + 4);

    // Update & Draw Moving Packets
    packets.forEach((p) => {
      p.x += p.speed;
      if (p.x > width + 20) p.x = -20;

      // Mouse Proximity Repulsion
      const dx = mouseX - p.x;
      const dy = mouseY - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 80) {
        p.y += (dy / dist) * -1.5;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(96, 165, 250, ${p.alpha})`;
      ctx.fill();

      // Telemetry Packet Trail
      ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
      ctx.font = '8px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(p.label, p.x + 8, p.y + 3);
    });

    requestAnimationFrame(renderPipeline);
  }

  renderPipeline();
}

// ==========================================================================
// 4. MANIFESTO EDITORIAL WORD REVEAL ON SCROLL
// ==========================================================================
const manifestoWords = document.querySelectorAll<HTMLElement>('.manifesto-word');

if (manifestoWords.length > 0) {
  window.addEventListener('scroll', () => {
    const scrollPos = window.scrollY + window.innerHeight * 0.7;
    manifestoWords.forEach((word) => {
      const top = word.getBoundingClientRect().top + window.scrollY;
      if (scrollPos > top) {
        word.classList.add('active');
      } else {
        word.classList.remove('active');
      }
    });
  });
}

// ==========================================================================
// 5. INSTALLER PACKAGE SELECTOR & COPY TOAST
// ==========================================================================
function showToast(message: string): void {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerText = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.remove(), 2500);
}

const pkgTabs = document.querySelectorAll<HTMLButtonElement>('.pkg-tab-btn');
const installCmdText = document.getElementById('install-command-text');
const copyInstallBtn = document.getElementById('copy-install-btn');

pkgTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    pkgTabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const cmd = tab.getAttribute('data-cmd') || 'pnpm add mailport';
    if (installCmdText) installCmdText.innerText = cmd;
  });
});

if (copyInstallBtn) {
  copyInstallBtn.addEventListener('click', () => {
    const cmd = installCmdText?.innerText.trim() || 'pnpm add mailport';
    navigator.clipboard.writeText(cmd);
    copyInstallBtn.innerText = 'COPIED!';
    showToast(`Copied "${cmd}" to clipboard`);
    setTimeout(() => {
      copyInstallBtn.innerText = 'COPY';
    }, 2000);
  });
}

// ==========================================================================
// 6. INTERACTIVE PLAYGROUND SIMULATOR
// ==========================================================================
const pgFrom = document.getElementById('pg-from') as HTMLInputElement | null;
const pgTo = document.getElementById('pg-to') as HTMLInputElement | null;
const pgCc = document.getElementById('pg-cc') as HTMLInputElement | null;
const pgBcc = document.getElementById('pg-bcc') as HTMLInputElement | null;
const pgSubject = document.getElementById('pg-subject') as HTMLInputElement | null;
const pgText = document.getElementById('pg-text') as HTMLTextAreaElement | null;
const pgHtml = document.getElementById('pg-html') as HTMLTextAreaElement | null;
const pgAttToggle = document.getElementById('pg-att-toggle') as HTMLInputElement | null;
const pgOutcome = document.getElementById('pg-outcome') as HTMLSelectElement | null;
const pgRunBtn = document.getElementById('pg-run-btn');

const mimeOutputCode = document.getElementById('mime-output-code');
const inboxOutputCode = document.getElementById('inbox-output-code');
const tsCodeOutput = document.getElementById('ts-code-output');

if (pgRunBtn) {
  pgRunBtn.addEventListener('click', () => {
    const fromVal = pgFrom?.value || 'sender@example.com';
    const toVal = pgTo?.value || 'recipient@example.com';
    const ccVal = pgCc?.value || '';
    const bccVal = pgBcc?.value || '';
    const subjectVal = pgSubject?.value || 'Welcome to MailPort';
    const textVal = pgText?.value || 'Hello from MailPort!';
    const htmlVal = pgHtml?.value || '';
    const hasAtt = pgAttToggle?.checked ?? true;
    const outcomeVal = pgOutcome?.value || 'success';

    const boundary = '----=_Part_MailPort_' + Math.random().toString(36).substring(2, 10);
    const dateStr = new Date().toUTCString();
    const msgId = `<${Math.random().toString(36).substring(2, 12)}@relay.internal>`;

    // MIME Output
    const mimeLines = [
      `Date: ${dateStr}`,
      `Message-ID: ${msgId}`,
      `From: ${fromVal}`,
      `To: ${toVal}`,
    ];
    if (ccVal) mimeLines.push(`Cc: ${ccVal}`);
    mimeLines.push(`Subject: ${subjectVal}`);
    mimeLines.push('MIME-Version: 1.0');

    if (hasAtt) {
      mimeLines.push(`Content-Type: multipart/mixed; boundary="${boundary}"\r\n`);
      mimeLines.push(`--${boundary}`);
      mimeLines.push('Content-Type: text/plain; charset=utf-8');
      mimeLines.push('Content-Transfer-Encoding: quoted-printable\r\n');
      mimeLines.push(textVal);
      if (htmlVal) {
        mimeLines.push(`\r\n--${boundary}`);
        mimeLines.push('Content-Type: text/html; charset=utf-8');
        mimeLines.push('Content-Transfer-Encoding: quoted-printable\r\n');
        mimeLines.push(htmlVal);
      }
      mimeLines.push(`\r\n--${boundary}`);
      mimeLines.push('Content-Type: application/pdf; name="sample.pdf"');
      mimeLines.push('Content-Transfer-Encoding: base64');
      mimeLines.push('Content-Disposition: attachment; filename="sample.pdf"\r\n');
      mimeLines.push('JVBERi0xLjQKJ... [128 KB Bounded Stream Chunk Base64]');
      mimeLines.push(`--${boundary}--`);
    } else {
      mimeLines.push('Content-Type: text/plain; charset=utf-8');
      mimeLines.push('Content-Transfer-Encoding: quoted-printable\r\n');
      mimeLines.push(textVal);
    }

    if (mimeOutputCode) mimeOutputCode.textContent = mimeLines.join('\n');

    // Inbox JSON Snapshot
    const inboxSnapshot = {
      id: msgId,
      status: outcomeVal === 'success' ? 'accepted' : 'rejected',
      from: fromVal,
      to: [toVal],
      cc: ccVal ? [ccVal] : [],
      bcc: bccVal ? [bccVal] : [],
      subject: subjectVal,
      text: textVal,
      html: htmlVal || undefined,
      attachmentsCount: hasAtt ? 1 : 0,
      deliveredAt: new Date().toISOString(),
    };
    if (inboxOutputCode) inboxOutputCode.textContent = JSON.stringify(inboxSnapshot, null, 2);

    // Executable TS Code
    const tsCode = `import { createMailer, smtp } from 'mailport';

const mailer = createMailer({
  transport: smtp({ host: 'smtp.example.com' }),
});

const result = await mailer.send({
  from: ${JSON.stringify(fromVal)},
  to: ${JSON.stringify(toVal)},
  ${ccVal ? `cc: ${JSON.stringify(ccVal)},` : ''}
  ${bccVal ? `bcc: ${JSON.stringify(bccVal)},` : ''}
  subject: ${JSON.stringify(subjectVal)},
  text: ${JSON.stringify(textVal)},
  ${htmlVal ? `html: ${JSON.stringify(htmlVal)},` : ''}
  ${hasAtt ? `attachments: [{ filename: 'sample.pdf', path: './sample.pdf' }]` : ''}
});`;
    if (tsCodeOutput) tsCodeOutput.textContent = tsCode;

    showToast('Simulation executed cleanly!');
  });
}

// Console Tabs Switcher
const consoleTabBtns = document.querySelectorAll<HTMLButtonElement>('.console-tab-btn');
const consolePanes = document.querySelectorAll<HTMLDivElement>('.console-pane');

consoleTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.getAttribute('data-target');
    consoleTabBtns.forEach((b) => b.classList.remove('active'));
    consolePanes.forEach((p) => p.classList.remove('active'));

    btn.classList.add('active');
    if (target) document.getElementById(target)?.classList.add('active');
  });
});

// ==========================================================================
// 7. CUSTOM CURSOR & MAGNETIC BUTTON PHYSICS
// ==========================================================================
const cursorDot = document.getElementById('custom-cursor');
const cursorFollower = document.getElementById('custom-cursor-follower');

if (cursorDot && cursorFollower && window.matchMedia('(pointer: fine)').matches) {
  let posX = 0,
    posY = 0;
  let followerX = 0,
    followerY = 0;

  window.addEventListener('mousemove', (e) => {
    posX = e.clientX;
    posY = e.clientY;
    cursorDot.style.transform = `translate3d(${posX}px, ${posY}px, 0) translate(-50%, -50%)`;
  });

  function animateFollower(): void {
    followerX += (posX - followerX) * 0.15;
    followerY += (posY - followerY) * 0.15;
    if (cursorFollower) {
      cursorFollower.style.transform = `translate3d(${followerX}px, ${followerY}px, 0) translate(-50%, -50%)`;
    }
    requestAnimationFrame(animateFollower);
  }
  requestAnimationFrame(animateFollower);

  // Magnetic hover effects
  const magneticBtns = document.querySelectorAll<HTMLElement>('.btn-magnetic, a, button');
  magneticBtns.forEach((btn) => {
    btn.addEventListener('mouseenter', () => {
      cursorFollower.style.width = '60px';
      cursorFollower.style.height = '60px';
      cursorFollower.style.borderColor = 'rgba(96, 165, 250, 0.8)';
    });
    btn.addEventListener('mouseleave', () => {
      cursorFollower.style.width = '40px';
      cursorFollower.style.height = '40px';
      cursorFollower.style.borderColor = 'rgba(59, 130, 246, 0.4)';
    });
  });
}

// Header Scroll Glassmorphism State
const siteHeader = document.querySelector('.site-header');
window.addEventListener('scroll', () => {
  if (window.scrollY > 40) {
    siteHeader?.classList.add('scrolled');
  } else {
    siteHeader?.classList.remove('scrolled');
  }
});

// Mobile Nav Toggle
const mobileToggleBtn = document.getElementById('mobile-toggle-btn');
const navMenu = document.getElementById('nav-links-menu');
if (mobileToggleBtn && navMenu) {
  mobileToggleBtn.addEventListener('click', () => {
    navMenu.classList.toggle('open');
  });
}
