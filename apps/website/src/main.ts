// Toast notification helper
function showToast(message: string): void {
  const existingToast = document.querySelector('.toast');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerText = message;
  document.body.appendChild(toast);

  setTimeout((): void => {
    toast.remove();
  }, 2500);
}

// 1. Installer Package Tab Selector (PNPM, NPM, YARN, BUN)
const pkgTabs = document.querySelectorAll<HTMLButtonElement>('.pkg-tab');
const installCmdText = document.getElementById('install-command-text');
const heroCopyBtn = document.getElementById('hero-copy-btn');

pkgTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    pkgTabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const cmd = tab.getAttribute('data-cmd') || 'pnpm add mailport';
    if (installCmdText) {
      installCmdText.innerText = cmd;
    }
  });
});

if (heroCopyBtn) {
  heroCopyBtn.addEventListener('click', () => {
    const textToCopy = installCmdText?.innerText.trim() || 'pnpm add mailport';
    navigator.clipboard.writeText(textToCopy);
    heroCopyBtn.innerText = 'COPIED!';
    showToast(`Copied "${textToCopy}" to clipboard`);
    setTimeout(() => {
      heroCopyBtn.innerText = 'COPY COMMAND';
    }, 2000);
  });
}

// 2. Documentation Tab Buttons (.doc-tab-btn -> .doc-pane)
const docTabBtns = document.querySelectorAll<HTMLButtonElement>('.doc-tab-btn');
const docPanes = document.querySelectorAll<HTMLDivElement>('.doc-pane');

docTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const docId = btn.getAttribute('data-doc');
    docTabBtns.forEach((b) => b.classList.remove('active'));
    docPanes.forEach((p) => p.classList.remove('active'));

    btn.classList.add('active');
    if (docId) {
      document.getElementById(`doc-${docId}`)?.classList.add('active');
    }
  });
});

// Copy snippet buttons inside doc panes
const copySnippetBtns = document.querySelectorAll<HTMLButtonElement>('.copy-snippet-btn');
copySnippetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const pane = btn.closest('.doc-pane');
    const code = pane?.querySelector('code')?.innerText || '';
    if (code) {
      navigator.clipboard.writeText(code);
      btn.innerText = 'COPIED!';
      showToast('Copied TypeScript code snippet');
      setTimeout(() => {
        btn.innerText = 'COPY SNIPPET';
      }, 2000);
    }
  });
});

// 3. Interactive Playground Console Tabs (.console-tab -> .console-pane)
const consoleTabs = document.querySelectorAll<HTMLButtonElement>('.console-tab');
const consolePanes = document.querySelectorAll<HTMLDivElement>('.console-pane');

consoleTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const targetId = tab.getAttribute('data-target');
    consoleTabs.forEach((t) => t.classList.remove('active'));
    consolePanes.forEach((p) => p.classList.remove('active'));

    tab.classList.add('active');
    if (targetId) {
      document.getElementById(targetId)?.classList.add('active');
    }
  });
});

// Playground Simulator Logic
const pgFrom = document.getElementById('pg-from') as HTMLInputElement | null;
const pgTo = document.getElementById('pg-to') as HTMLInputElement | null;
const pgCc = document.getElementById('pg-cc') as HTMLInputElement | null;
const pgBcc = document.getElementById('pg-bcc') as HTMLInputElement | null;
const pgSubject = document.getElementById('pg-subject') as HTMLInputElement | null;
const pgText = document.getElementById('pg-text') as HTMLTextAreaElement | null;
const pgHtml = document.getElementById('pg-html') as HTMLTextAreaElement | null;
const pgAttachmentToggle = document.getElementById(
  'pg-attachment-toggle',
) as HTMLInputElement | null;
const pgOutcome = document.getElementById('pg-outcome') as HTMLSelectElement | null;
const pgRunBtn = document.getElementById('pg-run-btn');

const mimeOutputCode = document.getElementById('mime-output-code');
const inboxOutputCode = document.getElementById('inbox-output-code');
const tsCodeOutput = document.getElementById('ts-code-output');

if (pgRunBtn) {
  pgRunBtn.addEventListener('click', async () => {
    const fromVal = pgFrom?.value || 'sender@example.com';
    const toVal = pgTo?.value || 'recipient@example.com';
    const bccVal = pgBcc?.value || '';
    const subjectVal = pgSubject?.value || 'Welcome to MailPort';
    const textVal = pgText?.value || 'Hello from MailPort!';
    const htmlVal = pgHtml?.value || '';
    const hasAtt = pgAttachmentToggle?.checked ?? true;
    const outcomeVal = pgOutcome?.value || 'success';

    const boundary = '----=_Part_MailPort_' + Math.random().toString(36).substring(2, 10);
    const dateStr = new Date().toUTCString();
    const msgId = `<${Math.random().toString(36).substring(2, 12)}@relay.internal>`;

    // Generate MIME Output
    const mimeLines = [
      `Date: ${dateStr}`,
      `Message-ID: ${msgId}`,
      `From: ${fromVal}`,
      `To: ${toVal}`,
    ];
    if (pgCc?.value) mimeLines.push(`Cc: ${pgCc.value}`);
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
      mimeLines.push('JVBERi0xLjQKJ... [128 KB Streamed Chunk Data Base64]');
      mimeLines.push(`--${boundary}--`);
    } else {
      mimeLines.push('Content-Type: text/plain; charset=utf-8');
      mimeLines.push('Content-Transfer-Encoding: quoted-printable\r\n');
      mimeLines.push(textVal);
    }

    if (mimeOutputCode) mimeOutputCode.textContent = mimeLines.join('\n');

    // Generate Inbox Snapshot JSON
    const inboxSnapshot = {
      id: msgId,
      status: outcomeVal === 'success' ? 'accepted' : 'rejected',
      from: fromVal,
      to: [toVal],
      cc: pgCc?.value ? [pgCc.value] : [],
      bcc: bccVal ? [bccVal] : [],
      subject: subjectVal,
      text: textVal,
      html: htmlVal || undefined,
      attachmentsCount: hasAtt ? 1 : 0,
      deliveredAt: new Date().toISOString(),
    };
    if (inboxOutputCode) inboxOutputCode.textContent = JSON.stringify(inboxSnapshot, null, 2);

    // Generate TS Executable Code
    const tsCode = `import { createMailer, smtp } from 'mailport';

const mailer = createMailer({
  transport: smtp({ host: 'smtp.example.com' }),
});

const result = await mailer.send({
  from: ${JSON.stringify(fromVal)},
  to: ${JSON.stringify(toVal)},
  ${pgCc?.value ? `cc: ${JSON.stringify(pgCc.value)},` : ''}
  ${bccVal ? `bcc: ${JSON.stringify(bccVal)},` : ''}
  subject: ${JSON.stringify(subjectVal)},
  text: ${JSON.stringify(textVal)},
  ${htmlVal ? `html: ${JSON.stringify(htmlVal)},` : ''}
  ${hasAtt ? `attachments: [{ filename: 'sample.pdf', path: './sample.pdf' }]` : ''}
});`;
    if (tsCodeOutput) tsCodeOutput.textContent = tsCode;

    showToast('Simulation executed successfully!');
  });
}

// Copy buttons inside console panes
const copyMimeBtn = document.getElementById('copy-mime-btn');
const copyInboxBtn = document.getElementById('copy-inbox-btn');
const copyCodeBtn = document.getElementById('copy-code-btn');

if (copyMimeBtn && mimeOutputCode) {
  copyMimeBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(mimeOutputCode.textContent || '');
    showToast('Copied MIME Stream output');
  });
}
if (copyInboxBtn && inboxOutputCode) {
  copyInboxBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(inboxOutputCode.textContent || '');
    showToast('Copied Inbox JSON snapshot');
  });
}
if (copyCodeBtn && tsCodeOutput) {
  copyCodeBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(tsCodeOutput.textContent || '');
    showToast('Copied TypeScript executable code');
  });
}

// Mobile Nav Toggle Menu
const mobileToggleBtn = document.getElementById('mobile-toggle-btn');
const navLinksMenu = document.getElementById('nav-links-menu');
if (mobileToggleBtn && navLinksMenu) {
  mobileToggleBtn.addEventListener('click', () => {
    navLinksMenu.classList.toggle('open');
  });
}
