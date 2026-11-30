(() => {
  const root = document.querySelector('.dsm');
  if (!root) return;

  const select = root.querySelector('#dsm-chapter');
  const title = root.querySelector('#dsm-current');
  const reading = root.querySelector('#dsm-reading');
  const graph = root.querySelector('.dsm-graph');
  const chapters = [...root.querySelectorAll('.dsm-chapter')];
  const branches = [...root.querySelectorAll('[data-branch]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let motion;

  function show(branch) {
    const chapter = chapters[select.selectedIndex];
    title.textContent = select.selectedOptions[0].textContent;
    for (const button of branches) {
      button.setAttribute('aria-pressed', String(button.dataset.branch === branch));
    }
    reading.replaceChildren(
      chapter.querySelector('[data-note="' + branch + '"]').cloneNode(true),
      chapter.querySelector('.dsm-source').cloneNode(true)
    );
    motion?.cancel();
    if (!reduced.matches && reading.animate) {
      motion = reading.animate(
        [{ opacity: .55, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
        { duration: 220, easing: 'ease-out' }
      );
    }
  }

  select.addEventListener('change', () => {
    show('overview');
    if (!reduced.matches && graph.animate) {
      graph.animate([{ opacity: .7 }, { opacity: 1 }], { duration: 230 });
    }
  });
  for (const button of branches) {
    button.addEventListener('click', () => show(button.dataset.branch));
  }
  show('overview');
  root.querySelector('.dsm-network').hidden = false;
  root.querySelector('.dsm-fallback').hidden = true;
})();
