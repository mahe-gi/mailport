// Copy button feedback
const copyBtn1 = document.getElementById('copy-btn-1');

if (copyBtn1) {
  copyBtn1.addEventListener('click', (): void => {
    navigator.clipboard.writeText('npm install mailport');
    copyBtn1.innerText = 'Copied!';
    setTimeout((): void => {
      copyBtn1.innerText = 'Copy';
    }, 2000);
  });
}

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
