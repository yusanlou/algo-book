(() => {
  const gates = document.querySelectorAll('.sandbox-gate');
  gates.forEach((gate) => {
    const btn = gate.querySelector('.sandbox-toggle-btn');
    const card = gate.nextElementSibling;
    const status = gate.querySelector('.sandbox-gate-status');
    if (!btn || !card) return;

    btn.addEventListener('click', () => {
      const opening = card.hidden;
      card.hidden = !opening;
      gate.classList.toggle('is-open', opening);
      btn.setAttribute('aria-expanded', String(opening));
      btn.textContent = opening ? '▾ 收起沙盒（暂停省电）' : '▶ 展开交互沙盒';
      if (status) {
        status.textContent = opening
          ? '🟢 实时交互运行中 · 收起或滚出视口即自动休眠'
          : '🎮 交互沙盒已收起（零性能占用）';
      }
      if (opening && !gate.dataset.loaded) {
        gate.dataset.loaded = '1';
        const src = gate.dataset.sandboxSrc;
        if (src) {
          const s = document.createElement('script');
          s.src = src;
          document.body.appendChild(s);
        }
      }
    });
  });
})();
