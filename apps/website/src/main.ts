// Copy button & install pill feedback handlers with toast notification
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

const copyBtn1 = document.getElementById('copy-btn-1');
if (copyBtn1) {
  copyBtn1.addEventListener('click', (): void => {
    navigator.clipboard.writeText('pnpm add mailport');
    copyBtn1.innerText = 'Copied!';
    showToast('Copied "pnpm add mailport" to clipboard');
    setTimeout((): void => {
      copyBtn1.innerText = 'Copy';
    }, 2000);
  });
}

// Copy Install Pills
const installPills = document.querySelectorAll<HTMLElement>('.install-pill');
installPills.forEach((pill): void => {
  pill.addEventListener('click', (): void => {
    const textToCopy = pill.getAttribute('data-copy') || pill.innerText.trim();
    navigator.clipboard.writeText(textToCopy);
    showToast(`Copied "${textToCopy}" to clipboard`);
  });
});

// Documentation Sidebar Tab Navigation
const sideBtns = document.querySelectorAll<HTMLButtonElement>('.side-btn');
const docPanes = document.querySelectorAll<HTMLDivElement>('.doc-pane');

sideBtns.forEach((btn): void => {
  btn.addEventListener('click', (): void => {
    const targetId = btn.getAttribute('data-target');

    sideBtns.forEach((b): void => b.classList.remove('active'));
    docPanes.forEach((p): void => p.classList.remove('active'));

    btn.classList.add('active');
    if (targetId) {
      document.getElementById(targetId)?.classList.add('active');
    }
  });
});

// Interactive Browser MIME Stream Simulator
const simFrom = document.getElementById('sim-from') as HTMLInputElement | null;
const simTo = document.getElementById('sim-to') as HTMLInputElement | null;
const simSubject = document.getElementById('sim-subject') as HTMLInputElement | null;
const simBody = document.getElementById('sim-body') as HTMLTextAreaElement | null;
const simAttachment = document.getElementById('sim-attachment') as HTMLSelectElement | null;
const btnGenerate = document.getElementById('btn-generate');
const btnShare = document.getElementById('btn-share');
const btnReset = document.getElementById('btn-reset');
const outputBox = document.getElementById('stream-output');
const statChunks = document.getElementById('stat-chunks');
const statBytes = document.getElementById('stat-bytes');
const statDuration = document.getElementById('stat-duration');

if (btnGenerate && outputBox) {
  btnGenerate.addEventListener('click', async () => {
    const fromVal = simFrom?.value || 'sender@example.com';
    const toVal = simTo?.value || 'recipient@example.com';
    const subjectVal = simSubject?.value || 'Test Subject';
    const bodyVal = simBody?.value || 'Hello from MailPort Playground!';
    const attachmentVal = simAttachment?.value || 'none';

    outputBox.textContent = 'Generating MIME stream...\n';

    const startTime = performance.now();
    let totalBytes = 0;
    let chunkCount = 0;

    const boundary = '----=_Part_MailPort_' + Math.random().toString(36).substring(2, 10);
    const dateStr = new Date().toUTCString();
    const msgId = `<${Math.random().toString(36).substring(2, 12)}@relay.internal>`;

    // Build MIME lines chunk array
    const chunks: string[] = [];

    // 1. Top headers
    const topHeaders = [
      `Date: ${dateStr}`,
      `Message-ID: ${msgId}`,
      `From: ${fromVal}`,
      `To: ${toVal}`,
      `Subject: ${subjectVal}`,
      'MIME-Version: 1.0',
    ];

    if (attachmentVal !== 'none') {
      topHeaders.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
    } else {
      topHeaders.push('Content-Type: text/plain; charset=utf-8');
      topHeaders.push('Content-Transfer-Encoding: quoted-printable');
    }

    chunks.push(topHeaders.join('\r\n') + '\r\n\r\n');

    if (attachmentVal !== 'none') {
      chunks.push(`--${boundary}\r\n`);
      chunks.push('Content-Type: text/plain; charset=utf-8\r\n');
      chunks.push('Content-Transfer-Encoding: quoted-printable\r\n\r\n');
      chunks.push(bodyVal + '\r\n');

      chunks.push(`\r\n--${boundary}\r\n`);
      chunks.push(
        `Content-Type: application/octet-stream; filename="sample_${attachmentVal}.bin"\r\n`,
      );
      chunks.push('Content-Transfer-Encoding: base64\r\n');
      chunks.push(
        'Content-Disposition: attachment; filename="sample_' + attachmentVal + '.bin"\r\n\r\n',
      );

      // Simulate attachment chunk streaming
      const targetMb = parseInt(attachmentVal.replace('mb', ''), 10) || 1;
      const fakeChunkBase64 =
        'SGVsbG8gTWFpbFBvcnQgU3RyZWFtaW5nIEF0dGFjaG1lbnQgQ2h1bmsgaW4gQmFzZTY0Cg==\r\n';

      for (let i = 0; i < Math.min(10, targetMb * 2); i++) {
        chunks.push(fakeChunkBase64);
      }
      if (targetMb > 5) {
        chunks.push(
          `[... ${targetMb} MB stream continuation chunks omitted in browser preview ...]\r\n`,
        );
      }

      chunks.push(`\r\n--${boundary}--\r\n`);
    } else {
      chunks.push(bodyVal + '\r\n');
    }

    outputBox.textContent = '';
    const encoder = new TextEncoder();

    for (const chunk of chunks) {
      await new Promise((resolve) => setTimeout(resolve, 15)); // Smooth micro-animation
      outputBox.textContent += chunk;
      const bytes = encoder.encode(chunk).length;
      totalBytes += bytes;
      chunkCount++;

      if (statChunks) statChunks.textContent = `Chunks: ${chunkCount}`;
      if (statBytes) statBytes.textContent = `Bytes: ${(totalBytes / 1024).toFixed(2)} KB`;
      if (statDuration)
        statDuration.textContent = `Duration: ${(performance.now() - startTime).toFixed(1)} ms`;
      outputBox.scrollTop = outputBox.scrollHeight;
    }
  });
}

// Reset button handler
if (btnReset) {
  btnReset.addEventListener('click', () => {
    if (simFrom) simFrom.value = 'sender@example.com';
    if (simTo) simTo.value = 'recipient@example.com';
    if (simSubject) simSubject.value = 'Hello from MailPort';
    if (simBody) simBody.value = 'Testing bounded-memory MIME streaming.';
    if (simAttachment) simAttachment.value = 'none';
    if (outputBox)
      outputBox.textContent = 'Click "Generate MIME Stream" to test browser simulator.';
    if (statChunks) statChunks.textContent = 'Chunks: 0';
    if (statBytes) statBytes.textContent = 'Bytes: 0 KB';
    if (statDuration) statDuration.textContent = 'Duration: 0 ms';
  });
}

// Share Playground Link handler
if (btnShare) {
  btnShare.addEventListener('click', () => {
    const params = new URLSearchParams({
      subject: simSubject?.value || '',
      att: simAttachment?.value || 'none',
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}#playground?${params.toString()}`;
    navigator.clipboard.writeText(shareUrl);
    btnShare.innerText = 'Link Copied!';
    showToast('Playground configuration URL copied');
    setTimeout(() => {
      btnShare.innerText = 'Share Link';
    }, 2000);
  });
}
