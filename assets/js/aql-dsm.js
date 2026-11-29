(() => {
  const explorer = document.querySelector('.dsm');
  if (!explorer) return;

  const search = explorer.querySelector('#dsm-search');
  const wheel = explorer.querySelector('.dsm-wheel');
  const count = explorer.querySelector('.dsm-count');
  const panel = explorer.querySelector('#dsm-entry-panel');
  const heading = panel.querySelector('h3');
  const selection = panel.querySelector('.dsm-selection');
  const open = explorer.querySelector('.dsm-open');
  const prev = explorer.querySelector('.dsm-prev');
  const next = explorer.querySelector('.dsm-next');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const index = [...explorer.querySelectorAll('.dsm-entry')].map(entry => ({
    name: entry.querySelector('summary').textContent.trim(),
    chapter: entry.closest('.dsm-branch').querySelector('summary').textContent.trim(),
    content: entry.querySelector('.dsm-entry-content')
  }));
  // Navigation clusters are editorial groupings of the existing DSM chapters.
  const clusters = [
    ['Development & cognition', [0, 16]],
    ['Mood & psychosis', [1, 2, 3]],
    ['Anxiety & stress', [4, 5, 6, 7]],
    ['Body, eating & sleep', [8, 9, 10, 11]],
    ['Sexuality & gender', [12, 13, 18]],
    ['Behaviour, personality & addiction', [14, 15, 17]],
    ['Other clinical entries', [19, 20, 21]]
  ];
  const chapters = [...explorer.querySelectorAll('.dsm-branch')].map(branch => branch.querySelector('summary').textContent.trim());
  const orbit = explorer.querySelector('.dsm-orbit');
  const scope = explorer.querySelector('.dsm-scope');
  const clearScope = explorer.querySelector('.dsm-clear-scope');
  let activeCluster = null;
  let activeChapter = null;
  let visible = [];
  let rows = [];
  let current = 0;
  let frame = 0;

  function sync() {
    frame = 0;
    if (!rows.length) return;
    const distance = rows[0].offsetHeight;
    const position = distance ? wheel.scrollTop / distance : 0;
    current = Math.max(0, Math.min(rows.length - 1, Math.round(position)));
    rows.forEach((row, i) => {
      const weight = Math.max(0, 1 - Math.abs(position - i) / 1.5);
      row.style.setProperty('--weight', weight.toFixed(2));
      if (i === current) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    });
    prev.disabled = current === 0;
    next.disabled = current === rows.length - 1;
  }

  function centre(i, smooth = true) {
    if (!rows.length) return;
    const target = Math.max(0, Math.min(rows.length - 1, i));
    wheel.scrollTo({ top: target * rows[0].offsetHeight, behavior: smooth && !reduced.matches ? 'smooth' : 'instant' });
  }

  function close(restoreFocus = false) {
    panel.hidden = true;
    selection.replaceChildren();
    open.setAttribute('aria-expanded', 'false');
    if (restoreFocus) open.focus();
  }

  function show(i) {
    const entry = visible[i];
    if (!entry) return;
    centre(i, false);
    sync();
    heading.textContent = entry.name;
    selection.replaceChildren(entry.content.cloneNode(true));
    panel.hidden = false;
    open.setAttribute('aria-expanded', 'true');
    heading.focus();
  }

  function filter() {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    visible = index.filter(entry =>
      (!activeChapter || entry.chapter === activeChapter) &&
      words.every(word => (entry.name + ' ' + entry.chapter).toLowerCase().includes(word))
    );
    rows = visible.map((entry, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = entry.name;
      button.addEventListener('click', () => show(i));
      return button;
    });
    wheel.replaceChildren(...rows);
    wheel.hidden = !rows.length;
    open.parentElement.hidden = !rows.length;
    count.textContent = words.length ? visible.length + (visible.length === 1 ? ' matching entry' : ' matching entries') : '';
    close();
    centre(0, false);
    sync();
  }

  function setChapter(chapter) {
    activeChapter = chapter;
    search.value = '';
    scope.textContent = chapter || 'Browse all diagnoses';
    clearScope.hidden = !chapter;
    filter();
  }

  function orbitButton(label, className, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }

  function renderOrbit() {
    const showingChapters = activeCluster !== null;
    const items = showingChapters ? clusters[activeCluster][1].map(id => chapters[id]) : clusters.map(cluster => cluster[0]);
    const ns = 'http://www.w3.org/2000/svg';
    const lines = document.createElementNS(ns, 'svg');
    lines.setAttribute('viewBox', '0 0 100 100');
    lines.setAttribute('aria-hidden', 'true');
    lines.classList.add('dsm-orbit-lines');
    for (const radius of [15, 35]) {
      const ring = document.createElementNS(ns, 'circle');
      ring.setAttribute('cx', '50');
      ring.setAttribute('cy', '50');
      ring.setAttribute('r', radius);
      lines.append(ring);
    }
    const centre = orbitButton(showingChapters ? 'All clusters' : 'DSM‑5‑TR', 'dsm-hub', () => {
      if (showingChapters) resetMap();
      else orbit.querySelector('.dsm-orbit-node')?.focus();
    });
    if (showingChapters) centre.setAttribute('aria-label', 'Return to all DSM clusters');
    orbit.replaceChildren(lines, centre);
    items.forEach((label, i) => {
      const angle = -Math.PI / 2 + i * 2 * Math.PI / items.length;
      const x = 50 + 35 * Math.cos(angle);
      const y = 50 + 35 * Math.sin(angle);
      const edge = document.createElementNS(ns, 'path');
      edge.setAttribute('d', `M ${50 + 15 * Math.cos(angle)} ${50 + 15 * Math.sin(angle)} Q ${x} 50 ${x} ${y}`);
      lines.append(edge);
      const node = orbitButton(label, 'dsm-orbit-node', () => {
        if (showingChapters) {
          setChapter(label);
          orbit.querySelectorAll('.dsm-orbit-node').forEach(button => button.setAttribute('aria-pressed', String(button === node)));
          scope.focus();
        } else {
          activeCluster = i;
          setChapter(null);
          renderOrbit();
          orbit.querySelector('.dsm-orbit-node')?.focus();
        }
      });
      node.style.setProperty('--x', x + '%');
      node.style.setProperty('--y', y + '%');
      if (showingChapters) node.setAttribute('aria-pressed', String(label === activeChapter));
      orbit.append(node);
    });
  }

  function resetMap() {
    activeCluster = null;
    setChapter(null);
    renderOrbit();
    orbit.querySelector('.dsm-hub')?.focus();
  }

  clearScope.addEventListener('click', resetMap);
  wheel.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(sync);
  }, { passive: true });
  wheel.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      centre(current + (event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter' && event.target === wheel) {
      event.preventDefault();
      show(current);
    }
  });
  search.addEventListener('input', filter);
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter' && rows.length) show(current);
  });
  prev.addEventListener('click', () => centre(current - 1));
  next.addEventListener('click', () => centre(current + 1));
  open.addEventListener('click', () => show(current));
  panel.querySelector('.dsm-close').addEventListener('click', () => close(true));
  explorer.querySelector('.dsm-tools').hidden = false;
  filter();
  renderOrbit();
  explorer.querySelector('.dsm-radial').hidden = false;
  explorer.querySelector('.dsm-tree').hidden = true;
})();
