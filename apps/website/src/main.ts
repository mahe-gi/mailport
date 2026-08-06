// Copy install button
const copyBtn = document.getElementById('copy-install-btn');
const installCmd = document.getElementById('install-cmd');

if (copyBtn && installCmd) {
  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(installCmd.innerText);
    copyBtn.innerHTML = '✓';
    setTimeout(() => {
      copyBtn.innerHTML =
        '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>';
    }, 2000);
  });
}

// Tabs
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-tab');

    tabBtns.forEach((b) => b.classList.remove('active'));
    tabContents.forEach((c) => c.classList.remove('active'));

    btn.classList.add('active');
    if (targetId) {
      document.getElementById(targetId)?.classList.add('active');
    }
  });
});

// Interactive Email Stream & Transport Simulator
const btnRunSim = document.getElementById('btn-run-sim');
const simFromInput = document.getElementById('sim-from') as HTMLInputElement;
const simToInput = document.getElementById('sim-to') as HTMLInputElement;
const simSubjectInput = document.getElementById('sim-subject') as HTMLInputElement;
const simBodyInput = document.getElementById('sim-body') as HTMLTextAreaElement;
const simTransportSelect = document.getElementById('sim-transport') as HTMLSelectElement;
const simTlsSelect = document.getElementById('sim-tls') as HTMLSelectElement;
const simLogBox = document.getElementById('sim-log-box');
const simStatusBadge = document.getElementById('sim-status');

if (btnRunSim && simLogBox && simStatusBadge) {
  btnRunSim.addEventListener('click', async (): Promise<void> => {
    const from = simFromInput.value || 'sender@example.com';
    const toRaw = simToInput.value || 'recipient@example.com';
    const subject = simSubjectInput.value || 'Hello';
    const body = simBodyInput.value || 'Sample text';
    const transportType = simTransportSelect.value;
    const tlsType = simTlsSelect.value;

    simLogBox.innerHTML = '';
    simStatusBadge.className = 'badge';
    simStatusBadge.innerText = 'Streaming...';

    const appendLog = (
      text: string,
      type: 'info' | 'success' | 'smtp-in' | 'smtp-out' | 'comment' = 'info',
    ): void => {
      const line = document.createElement('div');
      line.className = `log-line ${type}`;
      line.innerText = text;
      simLogBox.appendChild(line);
      simLogBox.scrollTop = simLogBox.scrollHeight;
    };

    appendLog(
      `[Core Engine] Initializing mailer with ${transportType.toUpperCase()} transport...`,
      'info',
    );
    await sleep(300);

    if (transportType === 'smtp') {
      appendLog(
        `[SMTP Transport] Connecting to 127.0.0.1:587 (TLS: ${tlsType.toUpperCase()})...`,
        'info',
      );
      await sleep(250);
      appendLog(`S: 220 smtp.mailport.pages.dev ESMTP MailPort Ready`, 'smtp-in');
      await sleep(200);

      appendLog(`C: EHLO localhost`, 'smtp-out');
      await sleep(200);
      appendLog(`S: 250-smtp.mailport.pages.dev Hello localhost`, 'smtp-in');
      appendLog(`S: 250-STARTTLS`, 'smtp-in');
      appendLog(`S: 250 AUTH PLAIN LOGIN`, 'smtp-in');
      await sleep(250);

      if (tlsType === 'starttls') {
        appendLog(`C: STARTTLS`, 'smtp-out');
        await sleep(200);
        appendLog(`S: 220 2.0.0 Ready to start TLS`, 'smtp-in');
        appendLog(
          `[TLS Handshake] Negotiating TLS v1.3 with strict X509v3 SAN certificate verification...`,
          'info',
        );
        await sleep(300);
        appendLog(`[TLS Handshake] Verification PASSED (SAN: localhost, IP: 127.0.0.1)`, 'success');
        await sleep(200);

        appendLog(`C: EHLO localhost`, 'smtp-out');
        await sleep(200);
        appendLog(`S: 250 smtp.mailport.pages.dev Hello post-TLS`, 'smtp-in');
        await sleep(200);
      }

      appendLog(`C: MAIL FROM:<${from.trim()}>`, 'smtp-out');
      await sleep(200);
      appendLog(`S: 250 2.1.0 Sender OK`, 'smtp-in');
      await sleep(200);

      const recipients = toRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const rcpt of recipients) {
        appendLog(`C: RCPT TO:<${rcpt}>`, 'smtp-out');
        await sleep(150);
        appendLog(`S: 250 2.1.5 Recipient <${rcpt}> OK`, 'smtp-in');
      }

      await sleep(200);
      appendLog(`C: DATA`, 'smtp-out');
      await sleep(200);
      appendLog(`S: 354 Start mail input; end with <CR><LF>.<CR><LF>`, 'smtp-in');
      await sleep(250);

      appendLog(`[Streaming MIME Builder] Encoding headers & body chunks...`, 'info');
      await sleep(300);

      appendLog(`--- [EMITTED MIME STREAM CHUNK] ---`, 'comment');
      appendLog(`Date: ${new Date().toUTCString()}`);
      appendLog(`From: ${from}`);
      appendLog(`To: ${recipients.join(', ')}`);
      appendLog(`Subject: ${subject}`);
      appendLog(`Content-Type: text/plain; charset=utf-8`);
      appendLog(`Content-Transfer-Encoding: 7bit\r\n`);
      appendLog(body);
      appendLog(`-----------------------------------`, 'comment');
      await sleep(300);

      appendLog(`[Dot-Stuffer] Appending SMTP termination sequence (CRLF . CRLF)...`, 'info');
      appendLog(`C: .`, 'smtp-out');
      await sleep(300);

      appendLog(
        `S: 250 2.0.0 Message accepted for delivery (ID: mp_${Math.random().toString(36).slice(2, 10)})`,
        'smtp-in',
      );
      await sleep(200);

      appendLog(`C: QUIT`, 'smtp-out');
      appendLog(`S: 221 2.0.0 Bye`, 'smtp-in');
      await sleep(200);

      simStatusBadge.className = 'badge badge-success';
      simStatusBadge.innerText = 'Accepted';
      appendLog(`[Result] Delivery Status: ACCEPTED (${recipients.length} recipients)`, 'success');
    } else {
      appendLog(`[InMemoryTransport] Capturing message in local memory inbox...`, 'info');
      await sleep(400);

      appendLog(`[InMemoryInbox] Message added to inbox. Total inbox count: 1`, 'success');
      simStatusBadge.className = 'badge badge-success';
      simStatusBadge.innerText = 'Captured (InMemory)';
      appendLog(`[Result] Delivery Status: ACCEPTED (0 network calls made)`, 'success');
    }
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
