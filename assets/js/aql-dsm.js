(() => {
  const root = document.querySelector('.dsm');
  if (!root) return;

  const network = root.querySelector('.dsm-network');
  const stage = root.querySelector('.dsm-stage');
  const scene = root.querySelector('.dsm-scene');
  const nodes = root.querySelector('.dsm-nodes');
  const wires = root.querySelector('.dsm-wires');
  const trail = root.querySelector('.dsm-trail');
  const hint = root.querySelector('.dsm-hint');
  const pager = root.querySelector('.dsm-pagination');
  const bubble = root.querySelector('.dsm-bubble');
  const bubbleTitle = bubble.querySelector('h3');
  const bubbleContext = bubble.querySelector('.dsm-bubble-context');
  const bubbleBody = bubble.querySelector('.dsm-bubble-body');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const notes = JSON.parse(root.querySelector('#dsm-notes').textContent);
  const shortNames = [
    'Neurodevelopmental', 'Psychotic disorders', 'Bipolar disorders', 'Depressive disorders',
    'Anxiety disorders', 'OCD & related', 'Trauma & stressors', 'Dissociative disorders',
    'Somatic symptoms', 'Feeding & eating', 'Elimination disorders', 'Sleep–wake disorders',
    'Sexual dysfunctions', 'Gender dysphoria', 'Disruptive & conduct', 'Substance use & addiction',
    'Neurocognitive', 'Personality disorders', 'Paraphilic disorders', 'Other disorders & codes',
    'Medication effects', 'Other clinical concerns'
  ];
  const chapters = [...root.querySelectorAll('.dsm-chapter')].map((element, index) => ({
    title: element.querySelector('summary').textContent.trim(),
    label: shortNames[index],
    notes: Object.fromEntries([...element.querySelectorAll('[data-note] p')].map(
      paragraph => [paragraph.parentElement.dataset.note, paragraph.textContent]
    )),
    entries: [...element.querySelectorAll('.dsm-entries li')].map(entry => entry.textContent.trim()),
    source: element.querySelector('.dsm-source').textContent.trim()
  }));
  const pageSize = 10;
  const state = { chapter: null, entry: null, page: 0 };
  const topics = [['overview', 'Overview'], ['criteria', 'Criteria'], ['differentials', 'Differential diagnosis']];
  let positions = [];
  let activeButton = null;
  let returnFocus = null;
  let motion = null;

  function closeBubble(restoreFocus = false) {
    if (bubble.hidden) return;
    bubble.hidden = true;
    activeButton?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) activeButton?.focus({ preventScroll: true });
    activeButton = null;
  }

  function placeBubble() {
    if (!activeButton) return;
    const x = parseFloat(activeButton.style.left);
    const y = parseFloat(activeButton.style.top);
    const half = bubble.offsetWidth / 2;
    const height = bubble.offsetHeight;
    const above = stage.clientHeight - y < height + 57 && y > height + 22;
    bubble.style.left = Math.min(Math.max(x, half + 10), stage.clientWidth - half - 10) + 'px';
    bubble.style.top = Math.max(8, above ? y - height - 19 : Math.min(y + 44, stage.clientHeight - height - 8)) + 'px';
  }

  function openBubble(button, title, context, content) {
    if (activeButton === button) {
      closeBubble(true);
      return;
    }
    closeBubble();
    activeButton = button;
    button.setAttribute('aria-expanded', 'true');
    bubbleTitle.textContent = title;
    bubbleContext.textContent = context;
    bubbleBody.textContent = content;
    bubble.hidden = false;
    bubble.scrollTop = 0;
    placeBubble();
    bubbleTitle.focus({ preventScroll: true });
  }

  function navigate(chapter, entry, origin, page = 0, focusId = null) {
    const position = origin?.classList.contains('dsm-node')
      ? { x: parseFloat(origin.style.left), y: parseFloat(origin.style.top) }
      : null;
    state.chapter = chapter;
    state.entry = entry;
    state.page = page;
    returnFocus = focusId;
    render(position, true);
  }

  function noteNodes(context, getContent) {
    return topics.map(([id, label]) => ({
      id, label, type: 'note',
      click: button => openBubble(button, label, context, getContent(id))
    }));
  }

  function graphData() {
    const chapter = chapters[state.chapter];
    if (!chapter) {
      return {
        title: 'DSM‑5‑TR', label: 'DSM‑5‑TR', type: 'root',
        children: chapters.map((item, index) => ({
          id: 'chapter-' + index, label: item.label, title: item.title, type: 'chapter',
          click: button => navigate(index, null, button)
        }))
      };
    }

    if (state.entry !== null) {
      const entry = chapter.entries[state.entry];
      const related = notes[entry];
      const goBack = button => navigate(state.chapter, null, button, state.page, 'entry-' + state.entry);
      const children = [{
        id: 'previous', label: 'Back to chapter', type: 'back', click: goBack
      }];
      if (related) {
        children.push(...noteNodes(entry, id => related[id] + ' · DSM‑5‑TR (2022), p. ' + related.page));
      } else {
        children.push({
          id: 'source', label: 'Manual reference', type: 'note',
          click: button => openBubble(button, 'Manual reference', entry, chapter.source)
        });
      }
      return { title: entry, label: entry, type: 'entry', children };
    }

    const start = state.page * pageSize;
    const children = [{
      id: 'previous', label: 'All chapters', type: 'back',
      click: button => navigate(null, null, button, 0, 'chapter-' + state.chapter)
    }];
    children.push(...noteNodes(chapter.title, id => chapter.notes[id] + ' ' + chapter.source));
    children.push(...chapter.entries.slice(start, start + pageSize).map((entry, index) => ({
      id: 'entry-' + (start + index), label: entry, type: 'entry',
      click: button => navigate(state.chapter, start + index, button, state.page)
    })));
    return { title: chapter.title, label: chapter.title, type: 'chapter', children };
  }

  function pointLayout(count, width, height) {
    const columns = width < 480 ? 3 : width < 700 ? 4 : 5;
    const rows = Math.ceil((count + 1) / columns);
    const centerRow = Math.floor(rows / 2);
    const xMargin = width < 480 ? width * .16 : width < 700 ? 80 : 87;
    const stepX = (width - 2 * xMargin) / (columns - 1);
    const top = rows <= 2 ? height * .29 : 50;
    const stepY = rows === 1 ? 0 : (height - top - (rows <= 2 ? height * .31 : 80)) / (rows - 1);
    const center = { x: width / 2, y: top + centerRow * stepY };
    const points = [];
    if (count <= 4) {
      const middle = { x: width / 2, y: height * .41 };
      const reach = width < 420 ? width * .28 : Math.min(width * .32, 310);
      return [middle, ...[
        { x: middle.x - reach, y: middle.y - 111 },
        { x: middle.x + reach, y: middle.y - 81 },
        { x: middle.x - reach * .85, y: middle.y + 102 },
        { x: middle.x + reach * .92, y: middle.y + 138 }
      ].slice(0, count)];
    }
    for (let row = 0; row < rows; row++) {
      const isCenter = row === centerRow;
      const baseCount = Math.floor((count + 1) / rows);
      const length = baseCount + (row < (count + 1) % rows ? 1 : 0) - Number(isCenter);
      const slotCount = length + Number(isCenter);
      for (let col = 0; col < slotCount; col++) {
        if (isCenter && col === Math.floor(slotCount / 2)) continue;
        let x = width / 2 + (col - (slotCount - 1) / 2) * stepX;
        if (isCenter && slotCount % 2 === 0 && col > slotCount / 2) x += stepX * .25;
        if (isCenter && slotCount % 2 === 0 && col < slotCount / 2) x -= stepX * .16;
        const wobble = ((row * 7 + col * 11) % 17) - 8;
        points.push({ x: x + wobble * .55, y: top + row * stepY + wobble });
      }
    }
    return [center, ...points];
  }

  function drawWires() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const [center, ...branches] = positions;
    const lines = branches.map(({ x, y }) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const dx = x - center.x;
      const dy = y - center.y;
      line.setAttribute('d', 'M ' + center.x + ' ' + center.y + ' Q ' +
        (center.x + dx * .50 - dy * .11) + ' ' + (center.y + dy * .50 + dx * .10) + ' ' + x + ' ' + y);
      return line;
    });
    wires.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    wires.replaceChildren(...lines);
  }

  function positionNodes(data) {
    positions = pointLayout(data.children.length, stage.clientWidth, stage.clientHeight);
    [...nodes.children].forEach((node, index) => {
      node.style.left = positions[index].x + 'px';
      node.style.top = positions[index].y + 'px';
    });
    drawWires();
    if (!bubble.hidden) placeBubble();
  }

  function drawNode(item) {
    const element = document.createElement(item.click ? 'button' : 'div');
    element.className = 'dsm-node dsm-' + item.type + (item.click ? '' : ' dsm-focus');
    element.dataset.node = item.id || 'focus';
    element.title = item.title || item.label;
    const dot = document.createElement('span');
    dot.className = 'dsm-dot';
    dot.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'dsm-node-label';
    label.textContent = item.label;
    element.append(dot, label);
    if (item.click) {
      element.type = 'button';
      element.setAttribute('aria-label', item.title || item.label);
      if (item.type === 'note') {
        element.setAttribute('aria-expanded', 'false');
        element.setAttribute('aria-controls', 'dsm-bubble');
      }
      element.addEventListener('click', () => item.click(element));
    } else {
      element.tabIndex = -1;
    }
    return element;
  }

  function renderTrail(data) {
    const parts = [{ label: 'All chapters', chapter: null }];
    if (state.chapter !== null) parts.push({ label: chapters[state.chapter].label, chapter: state.chapter });
    if (state.entry !== null) parts.push({ label: data.title });
    trail.replaceChildren(...parts.map((part, index) => {
      const last = index === parts.length - 1;
      const item = document.createElement(last ? 'span' : 'button');
      if (last) {
        item.setAttribute('aria-current', 'location');
      } else {
        item.type = 'button';
        item.addEventListener('click', () => navigate(part.chapter, null, null, part.chapter === null ? 0 : state.page));
      }
      item.textContent = part.label;
      return item;
    }));
  }

  function render(origin = null, focus = false) {
    closeBubble();
    const data = graphData();
    stage.classList.toggle('dsm-atlas', state.chapter === null);
    stage.classList.toggle('dsm-wide-branch', data.children.length > 9 && state.chapter !== null);
    nodes.replaceChildren(drawNode(data), ...data.children.map(drawNode));
    renderTrail(data);
    positionNodes(data);
    hint.textContent = state.chapter === null ? 'Select a chapter to explore' : state.entry === null
      ? 'Select a diagnosis or a chapter note' : 'Select a node to open its note';

    const total = state.chapter !== null && state.entry === null ? chapters[state.chapter].entries.length : 0;
    pager.hidden = total <= pageSize;
    pager.querySelector('span').textContent = 'Entries ' + (1 + state.page * pageSize) + '–' +
      Math.min((state.page + 1) * pageSize, total) + ' of ' + total;
    pager.querySelector('[data-page="-1"]').disabled = state.page === 0;
    pager.querySelector('[data-page="1"]').disabled = (state.page + 1) * pageSize >= total;

    motion?.cancel();
    if (!reducedMotion.matches && scene.animate && focus) {
      const [center] = positions;
      const start = origin
        ? 'translate(' + (origin.x - center.x) * .72 + 'px, ' + (origin.y - center.y) * .72 + 'px) scale(.68)'
        : 'scale(.9)';
      motion = scene.animate(
        [{ transform: start, opacity: .43 }, { transform: 'none', opacity: 1 }],
        { duration: 450, easing: 'cubic-bezier(.16, .75, .24, 1)' }
      );
    }
    if (focus) {
      const target = [...nodes.children].find(node => node.dataset.node === returnFocus) || nodes.firstElementChild;
      target.focus({ preventScroll: true });
    }
  }

  root.querySelector('.dsm-close').addEventListener('click', () => closeBubble(true));
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !bubble.hidden) {
      event.stopPropagation();
      closeBubble(true);
    }
  });
  for (const button of pager.querySelectorAll('button')) {
    button.addEventListener('click', () => navigate(state.chapter, null, null, state.page + Number(button.dataset.page)));
  }
  network.hidden = false;
  render();
  root.querySelector('.dsm-fallback').hidden = true;
  new ResizeObserver(() => positionNodes(graphData())).observe(stage);
})();
