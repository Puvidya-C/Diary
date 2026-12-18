(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const storage = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : value;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        // Preferences are optional when browser storage is unavailable.
      }
    }
  };

  const csrf = () => $('input[name="csrfmiddlewaretoken"]')?.value || '';
  const toast = (message) => {
    const region = $('#toast-region');
    if (!region) return;
    const item = document.createElement('div');
    item.className = 'toast';
    item.textContent = message;
    region.append(item);
    window.setTimeout(() => item.remove(), 3000);
  };

  function burst(element, className, glyphs, count) {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    for (let i = 0; i < count; i += 1) {
      const particle = document.createElement('span');
      particle.className = className;
      particle.textContent = glyphs[i % glyphs.length];
      particle.style.left = `${rect.left + Math.random() * rect.width}px`;
      particle.style.top = `${rect.top + Math.random() * rect.height}px`;
      if (className === 'confetti') {
        particle.style.backgroundColor = ['#e8a4b9', '#f5d992', '#a78ac9', '#98b986'][i % 4];
        particle.style.setProperty('--drift', `${Math.round(Math.random() * 130 - 65)}px`);
      }
      document.body.append(particle);
      window.setTimeout(() => particle.remove(), 1800);
    }
  }

  function turnPage(element) {
    const frame = $('#book-frame');
    frame?.classList.remove('page-turning');
    void frame?.offsetWidth;
    frame?.classList.add('page-turning');
    window.setTimeout(() => frame?.classList.remove('page-turning'), 750);
    if (storage.get('diary-sound', 'off') === 'on') playPaperSound();
    const rect = element?.getBoundingClientRect();
    if (rect) {
      for (let i = 0; i < 7; i += 1) {
        const spark = document.createElement('span');
        spark.className = 'sparkle';
        spark.textContent = i % 2 ? '✧' : '✦';
        spark.style.left = `${rect.left + rect.width * (.3 + Math.random() * .5)}px`;
        spark.style.top = `${rect.top + rect.height * (.25 + Math.random() * .5)}px`;
        document.body.append(spark);
        window.setTimeout(() => spark.remove(), 800);
      }
    }
  }

  function playPaperSound() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const buffer = context.createBuffer(1, context.sampleRate * .16, context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i += 1) {
      channel[i] = (Math.random() * 2 - 1) * (1 - i / channel.length);
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    gain.gain.value = .045;
    source.connect(filter).connect(gain).connect(context.destination);
    source.onended = () => context.close();
    source.start();
  }

  function initAppearance() {
    const animationsEnabled = storage.get('diary-animations', 'on') !== 'off';
    const nightEnabled = storage.get('diary-night', 'on') !== 'off';
    document.documentElement.classList.toggle('no-animations', !animationsEnabled);
    document.documentElement.classList.toggle('day-theme', !nightEnabled);
    const animationControl = $('#animations-setting');
    const nightControl = $('#night-setting');
    const soundControl = $('#sound-setting');
    if (animationControl) animationControl.checked = animationsEnabled;
    if (nightControl) nightControl.checked = nightEnabled;
    if (soundControl) soundControl.checked = storage.get('diary-sound', 'off') === 'on';
    animationControl?.addEventListener('change', () => {
      storage.set('diary-animations', animationControl.checked ? 'on' : 'off');
      document.documentElement.classList.toggle('no-animations', !animationControl.checked);
    });
    nightControl?.addEventListener('change', () => {
      storage.set('diary-night', nightControl.checked ? 'on' : 'off');
      document.documentElement.classList.toggle('day-theme', !nightControl.checked);
    });
    soundControl?.addEventListener('change', () => storage.set('diary-sound', soundControl.checked ? 'on' : 'off'));
    $('#theme-toggle')?.addEventListener('click', () => {
      const isDay = document.documentElement.classList.toggle('day-theme');
      storage.set('diary-night', isDay ? 'off' : 'on');
      if (nightControl) nightControl.checked = !isDay;
    });
  }

  function initBookOpening() {
    const overlay = $('#opening-overlay');
    const openButton = $('#open-book');
    if (!overlay || !openButton || document.documentElement.classList.contains('no-animations')) return;
    if (storage.get('diary-book-opened', 'no') === 'yes') return;
    overlay.classList.add('visible');
    openButton.addEventListener('click', () => {
      overlay.classList.add('opening');
      storage.set('diary-book-opened', 'yes');
      window.setTimeout(() => overlay.remove(), 950);
    }, { once: true });
  }

  function initNavigation() {
    $$('.main-nav a, .brand, .top-actions a, .entry-row, .keepsake-card, .text-link').forEach((link) => {
      link.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
        const target = new URL(link.href, window.location.href);
        if (target.origin !== window.location.origin || target.pathname === window.location.pathname) return;
        event.preventDefault();
        turnPage($('#book-pages'));
        const frame = $('#book-frame');
        frame?.classList.add('navigating');
        window.setTimeout(() => { window.location.href = target.href; }, 220);
      });
    });
    const monthLinks = $$('.month-arrow');
    monthLinks.forEach((link) => link.addEventListener('click', (event) => {
      event.preventDefault();
      turnPage($('#book-pages'));
      window.setTimeout(() => { window.location.href = link.href; }, 220);
    }));
  }

  function initWelcomeTyping() {
    const heading = $('.typing-title');
    if (!heading || document.documentElement.classList.contains('no-animations')) return;
    heading.setAttribute('aria-label', 'Welcome to your Moonpetal Diary');
    heading.innerHTML = '<span class="typing-first"></span><br><span class="typing-second"></span><span class="typing-cursor" aria-hidden="true">▍</span>';
    const first = $('.typing-first', heading);
    const second = $('.typing-second', heading);
    const lines = [['Welcome to your', first], ['Moonpetal Diary', second]];
    let lineIndex = 0;
    let characterIndex = 0;
    const typeNext = () => {
      if (lineIndex >= lines.length) {
        heading.classList.add('typing-complete');
        return;
      }
      const [text, target] = lines[lineIndex];
      target.textContent = text.slice(0, characterIndex + 1);
      characterIndex += 1;
      if (characterIndex >= text.length) {
        lineIndex += 1;
        characterIndex = 0;
        window.setTimeout(typeNext, 180);
      } else {
        window.setTimeout(typeNext, 48);
      }
    };
    typeNext();
  }

  function initWriter() {
    if (!window.diaryWriter) return;
    const left = $('#left-writing');
    const right = $('#right-writing');
    const title = $('#entry-title');
    const date = $('#entry-date');
    const mood = $('#entry-mood');
    const keepsake = $('#entry-keepsake');
    const saveButton = $('#save-entry');
    const saveState = $('#save-state');
    const pages = new Map();
    let entryId = window.diaryWriter.entryId;
    let spread = 0;
    let saveTimer;
    let savePromise = Promise.resolve();
    let handlingOverflow = false;
    let savedOnce = false;

    const initialData = JSON.parse($('#entry-data')?.textContent || 'null');
    if (initialData) {
      initialData.pages.forEach((page) => pages.set(page.number, page.content));
      mood.value = initialData.mood;
      if (keepsake) keepsake.checked = initialData.is_keepsake;
    }
    if (!pages.size) {
      pages.set(1, '');
      pages.set(2, '');
    }
    const ensurePage = (number) => {
      if (!pages.has(number)) pages.set(number, '');
    };
    const readEditors = () => {
      pages.set(spread * 2 + 1, left.innerText.replace(/\r/g, ''));
      pages.set(spread * 2 + 2, right.innerText.replace(/\r/g, ''));
    };
    const pageArray = () => [...pages.entries()]
      .sort(([a], [b]) => a - b)
      .map(([number, content]) => ({ number, content }));

    function renderSpread() {
      const first = spread * 2 + 1;
      ensurePage(first);
      ensurePage(first + 1);
      left.textContent = pages.get(first) || '';
      right.textContent = pages.get(first + 1) || '';
      $('#left-page-number').textContent = first;
      $('#right-page-number').textContent = first + 1;
      $('#spread-indicator').textContent = `${first} — ${first + 1}`;
      $('#previous-spread').disabled = spread === 0;
      $('#next-spread').disabled = false;
    }

    function setSaveState(state, text) {
      saveState.classList.toggle('saving', state === 'saving');
      saveState.classList.toggle('error', state === 'error');
      $('span', saveState).textContent = text;
    }

    async function persist() {
      setSaveState('saving', 'Saving…');
      const data = {
        title: title.value.trim() || 'A new little story',
        date: date.value,
        mood: mood.value,
        is_keepsake: Boolean(keepsake?.checked),
        pages: pageArray()
      };
      const url = entryId ? `${window.diaryWriter.detailBase}${entryId}/` : window.diaryWriter.createUrl;
      const method = entryId ? 'PUT' : 'POST';
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf() },
        credentials: 'same-origin',
        body: JSON.stringify(data)
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Could not save this page.');
      }
      const result = await response.json();
      entryId = result.id;
      window.diaryWriter.entryId = entryId;
      result.pages.forEach((page) => pages.set(page.number, page.content));
      if (window.location.pathname === '/write/') {
        window.history.replaceState({}, '', `/write/${entryId}/`);
      }
      setSaveState('saved', 'All changes saved');
      if (!savedOnce) {
        savedOnce = true;
        burst(saveButton, 'heart-float', ['♡', '♥', '✧'], 9);
        burst(saveButton, 'confetti', [''], 22);
        toast('Your story is tucked safely away ✨');
      }
      return result;
    }

    function queueSave(delay = 850) {
      window.clearTimeout(saveTimer);
      setSaveState('saving', 'Unsaved changes…');
      saveTimer = window.setTimeout(() => {
        savePromise = savePromise.then(persist).catch((error) => {
          setSaveState('error', 'Could not save');
          toast(error.message);
        });
      }, delay);
    }

    function fits(element, value) {
      element.textContent = value;
      return element.scrollHeight <= element.clientHeight + 1;
    }

    function fittingPrefix(element, value) {
      let low = 0;
      let high = value.length;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (fits(element, value.slice(0, middle))) low = middle;
        else high = middle - 1;
      }
      let split = low;
      const whitespace = value.lastIndexOf(' ', low);
      const newline = value.lastIndexOf('\n', low);
      split = Math.max(whitespace, newline);
      if (split < Math.floor(value.length * .55)) split = low;
      if (split <= 0) split = Math.min(value.length, low || 1);
      return split;
    }

    function handleOverflow(element) {
      if (handlingOverflow || element.scrollHeight <= element.clientHeight + 1) return;
      handlingOverflow = true;
      let activeEditor = element;
      let turnedPage = false;
      while (activeEditor.scrollHeight > activeEditor.clientHeight + 1) {
        const isLeft = activeEditor === left;
        const currentNumber = spread * 2 + (isLeft ? 1 : 2);
        const text = activeEditor.innerText.replace(/\r/g, '');
        const split = fittingPrefix(activeEditor, text);
        const kept = text.slice(0, split).replace(/\s+$/, '');
        const remainder = text.slice(split).replace(/^\s+/, '');
        pages.set(currentNumber, kept);
        activeEditor.textContent = kept;

        const nextNumber = currentNumber + 1;
        ensurePage(nextNumber);
        const existing = pages.get(nextNumber) || '';
        const combined = remainder ? `${remainder}${existing ? `\n${existing}` : ''}` : existing;
        pages.set(nextNumber, combined);

        if (isLeft) {
          right.textContent = combined;
          activeEditor = right;
        } else {
          spread += 1;
          ensurePage(nextNumber + 1);
          renderSpread();
          left.textContent = combined;
          activeEditor = left;
          turnedPage = true;
        }
      }
      renderSpread();
      activeEditor.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(activeEditor);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
      if (turnedPage) {
        const frame = $('#book-frame');
        frame?.classList.add('page-turning');
        window.setTimeout(() => frame?.classList.remove('page-turning'), 750);
        if (storage.get('diary-sound', 'off') === 'on') playPaperSound();
      }
      queueSave(100);
      handlingOverflow = false;
    }

    [left, right].forEach((editor) => {
      editor.addEventListener('input', () => {
        pages.set(spread * 2 + (editor === left ? 1 : 2), editor.innerText.replace(/\r/g, ''));
        handleOverflow(editor);
        queueSave();
      });
      editor.addEventListener('paste', (event) => {
        event.preventDefault();
        const text = event.clipboardData?.getData('text/plain') || '';
        document.execCommand('insertText', false, text);
      });
    });
    title.addEventListener('input', () => queueSave());
    date.addEventListener('change', () => queueSave());
    mood.addEventListener('change', () => queueSave());
    keepsake?.addEventListener('change', () => queueSave());

    $('#previous-spread').addEventListener('click', () => {
      if (spread === 0) return;
      readEditors();
      spread -= 1;
      renderSpread();
      turnPage($('#book-pages'));
    });
    $('#next-spread').addEventListener('click', () => {
      readEditors();
      spread += 1;
      ensurePage(spread * 2 + 1);
      ensurePage(spread * 2 + 2);
      renderSpread();
      turnPage($('#book-pages'));
      queueSave(150);
    });
    saveButton.addEventListener('click', async () => {
      window.clearTimeout(saveTimer);
      try {
        await savePromise;
        await persist();
      } catch (error) {
        setSaveState('error', 'Could not save');
        toast(error.message);
      }
    });
    $('#delete-entry')?.addEventListener('click', async () => {
      if (!entryId || !window.confirm('Delete this diary story and all its pages?')) return;
      const response = await fetch(`${window.diaryWriter.detailBase}${entryId}/`, {
        method: 'DELETE',
        headers: { 'X-CSRFToken': csrf() },
        credentials: 'same-origin'
      });
      if (!response.ok) {
        toast('This story could not be deleted.');
        return;
      }
      window.location.href = '/';
    });
    renderSpread();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initAppearance();
    initBookOpening();
    initNavigation();
    initWelcomeTyping();
    initWriter();
    const pages = $('#book-pages');
    if (pages && storage.get('diary-animations', 'on') !== 'off') {
      window.setTimeout(() => {
        pages.classList.add('page-turning');
        window.setTimeout(() => pages.classList.remove('page-turning'), 750);
      }, 120);
    }
  });
})();
