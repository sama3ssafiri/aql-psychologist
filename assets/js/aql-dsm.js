(() => {
  const root = document.querySelector('.dsm');
  if (!root) return;
  const get = selector => root.querySelector(selector);
  const dial = get('.dsm-dial');
  const heading = get('#dsm-entry-title');
  const search = get('#dsm-search');
  const prev = get('.dsm-prev');
  const next = get('.dsm-next');
  const pageSize = 7;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const chapters = [...root.querySelectorAll('.dsm-branch')].map(branch => ({
    name: branch.querySelector('summary').textContent.trim(),
    children: [...branch.querySelectorAll('.dsm-entry')].map(entry => ({
      name: entry.querySelector('summary').textContent.trim(),
      content: entry.querySelector('.dsm-entry-content')
    }))
  }));
  const groups = [
    ['Development & cognition', 'Development', [0, 16]],
    ['Mood & psychosis', 'Mood & psychosis', [1, 2, 3]],
    ['Anxiety & stress', 'Anxiety & stress', [4, 5, 6, 7]],
    ['Body, eating & sleep', 'Body & sleep', [8, 9, 10, 11]],
    ['Sexuality & gender', 'Sexuality & gender', [12, 13, 18]],
    ['Behaviour, personality & addiction', 'Behaviour', [14, 15, 17]],
    ['Other clinical entries', 'Other entries', [19, 20, 21]]
  ].map(([name, short, ids]) => ({ name, short, children: ids.map(id => chapters[id]) }));
  const entries = chapters.flatMap(chapter => chapter.children.map(entry => {
    entry.chapter = chapter;
    return entry;
  }));
  const home = { name: 'DSM‑5‑TR', children: groups };
  let branch = home;
  let selected = null;
  let trail = [];
  let page = 0;

  function html(tag, label, action) {
    const element = document.createElement(tag);
    element.textContent = label;
    if (action) {
      element.type = 'button';
      element.addEventListener('click', action);
    }
    return element;
  }

  function svg(tag, attributes, parent = dial) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    parent.append(element);
    return element;
  }

  function point(radius, angle) {
    return [210 + radius * Math.cos(angle), 210 + radius * Math.sin(angle)];
  }

  function sector(start, end) {
    const a = point(194, start), b = point(194, end);
    const c = point(79, end), d = point(79, start);
    const large = Number(end - start > Math.PI);
    return `M${a} A194 194 0 ${large} 1 ${b} L${c} A79 79 0 ${large} 0 ${d} Z`;
  }

  function labelLines(label) {
    const words = label.split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
      if (line && line.length + word.length > 14) {
        lines.push(line);
        line = '';
      }
      line += (line ? ' ' : '') + word;
    }
    if (line) lines.push(line);
    if (lines.length > 3) return [...lines.slice(0, 2), lines[2].slice(0, 13) + '…'];
    return lines.map(text => text.length > 16 ? text.slice(0, 14) + '…' : text);
  }

  function choose(item) {
    if (item.children) {
      trail.push({ branch, page });
      branch = item;
      page = 0;
      selected = null;
    } else {
      selected = item;
      if (search.value.trim()) {
        const group = groups.find(group => group.children.includes(item.chapter));
        trail = [{ branch: home, page: 0 }, { branch: group, page: 0 }];
        branch = item.chapter;
        page = Math.floor(branch.children.indexOf(item) / pageSize);
        search.value = '';
      }
    }
    render(true);
    heading.focus({ preventScroll: true });
    if (selected && matchMedia('(max-width: 759px)').matches) {
      heading.scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'instant' : 'smooth' });
    }
  }

  function goBack(target) {
    const previous = trail[target];
    if (previous) {
      branch = previous.branch;
      page = previous.page;
      trail = trail.slice(0, target);
    } else {
      branch = home;
      page = 0;
      trail = [];
    }
    selected = null;
    search.value = '';
    render(true);
    heading.focus({ preventScroll: true });
  }

  function drawWheel(items) {
    dial.replaceChildren();
    svg('circle', { cx: 210, cy: 210, r: 207, class: 'dsm-wheel-guide' });
    svg('circle', { cx: 210, cy: 210, r: 69, class: 'dsm-wheel-core' });
    const step = Math.PI * 2 / Math.max(items.length, 3);
    items.forEach((item, index) => {
      const angle = -Math.PI / 2 + step * index;
      const wedge = svg('g', { role: 'button', tabindex: 0, 'aria-label': item.name, 'aria-pressed': String(item === selected), class: 'dsm-wedge', 'data-slot': index });
      svg('path', { d: sector(angle - step / 2 + .028, angle + step / 2 - .028) }, wedge);
      const [x, y] = point(137, angle);
      const lines = labelLines(item.short || item.name);
      const text = svg('text', { x, y: y - (lines.length - 1) * 7, 'text-anchor': 'middle', 'aria-hidden': 'true' }, wedge);
      lines.forEach((line, i) => {
        svg('tspan', { x, dy: i ? 15 : 0 }, text).textContent = line;
      });
      wedge.addEventListener('click', () => choose(item));
      wedge.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          choose(item);
        } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
          event.preventDefault();
          const offset = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
          dial.querySelector('[data-slot="' + (index + offset + items.length) % items.length + '"]').focus();
        }
      });
    });
    const coreTitle = branch === home ? 'DSM‑5‑TR' : selected ? 'Diagnosis' : branch.children[0]?.children ? 'Chapters' : 'Diagnoses';
    svg('text', { x: 210, y: 210, 'text-anchor': 'middle', class: 'dsm-wheel-title' }).textContent = coreTitle;
    svg('text', { x: 210, y: 232, 'text-anchor': 'middle', class: 'dsm-wheel-sub' }).textContent = branch === home ? 'Section II' : branch.children.length + ' entries';
  }

  function render(animate = false) {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const items = words.length
      ? entries.filter(entry => words.every(word => (entry.name + ' ' + entry.chapter.name).toLowerCase().includes(word)))
      : branch.children;
    const pages = Math.max(1, Math.ceil(items.length / pageSize));
    page = Math.min(page, pages - 1);
    const visible = items.slice(page * pageSize, (page + 1) * pageSize);
    drawWheel(visible);

    get('.dsm-pager').hidden = pages < 2;
    get('.dsm-page-count').textContent = (page + 1) + ' / ' + pages;
    prev.disabled = page === 0;
    next.disabled = page + 1 === pages;

    const nav = get('.dsm-trail');
    nav.replaceChildren();
    trail.forEach(({ branch: ancestor }, i) => nav.append(html('button', ancestor.name, () => goBack(i))));
    if (words.length && !trail.length) nav.append(html('button', home.name, () => goBack()));
    const location = html('span', words.length ? 'Search results' : branch.name);
    location.setAttribute('aria-current', 'location');
    nav.append(location);

    heading.textContent = selected?.name ?? (words.length ? 'Search results' : branch === home ? 'Explore the chapters' : branch.name);
    get('.dsm-level').textContent = selected ? 'Diagnosis reference' : words.length ? items.length + ' matches' : branch === home ? 'Seven browsing groups' : 'Section II';
    const content = get('.dsm-selection');
    content.replaceChildren();
    if (selected) {
      const details = selected.content.cloneNode(true);
      const first = details.querySelector('details');
      if (first) first.open = true;
      content.append(details, html('button', 'Back to diagnoses', () => {
        const slot = visible.indexOf(selected);
        selected = null;
        render();
        const wedge = dial.querySelector('[data-slot="' + slot + '"]');
        (wedge ?? heading).focus();
      }));
    } else if (!items.length) {
      content.append(html('p', 'No matches. Try another diagnosis or chapter name.'));
    } else {
      const list = html('ul', '');
      list.className = 'dsm-picker';
      visible.forEach(item => {
        const row = html('li', '');
        row.append(html('button', item.name, () => choose(item)));
        list.append(row);
      });
      content.append(list);
    }
    if (animate && !reduced.matches && dial.animate) {
      dial.animate([{ opacity: .48, transform: 'scale(.975)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
    }
  }

  function movePage(direction) {
    page += direction;
    selected = null;
    render(true);
    if ((direction > 0 ? next : prev).disabled) (direction > 0 ? prev : next).focus();
  }

  prev.addEventListener('click', () => movePage(-1));
  next.addEventListener('click', () => movePage(1));
  search.addEventListener('input', () => {
    page = 0;
    selected = null;
    render();
  });
  render();
  get('.dsm-app').hidden = false;
  get('.dsm-tree').hidden = true;
})();
