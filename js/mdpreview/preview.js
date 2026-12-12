const markdownInput = document.getElementById('markdown-input');
const markdownPreview = document.getElementById('markdown-preview');
const openFileWindowBtn = document.getElementById('open-file-window');
const fileInput = document.getElementById('file-input');
const toggleButton = document.getElementById('toggle-button');
const container = document.querySelector('.container');
const toggleTooltip = toggleButton.nextElementSibling;

const previewPane = document.querySelector('.preview'); // the element that actually scrolls

const DEFAULT_TITLE = 'untitled.md';
let fileTitle = DEFAULT_TITLE; // until a file is opened (or a shared link brings a title)

// Scroll position as a 0..1 ratio, so it maps between editor and preview
function getScrollRatio(el) {
  const max = el.scrollHeight - el.clientHeight;
  return max > 0 ? el.scrollTop / max : 0;
}

function setScrollRatio(el, ratio) {
  el.scrollTop = ratio * (el.scrollHeight - el.clientHeight);
}

const shareButton = document.getElementById('share-button');

// Incremented on every preview update, so outdated async renders can be dropped
let previewVersion = 0;

// Above this length the link switches from ?content= to #content=
// (the hash is never sent to the server, so it has no length limit)
const MAX_QUERY_LINK_LENGTH = 8000;

// Initialize the application
async function init() {
  setFileTitle(fileTitle);
  const loaded = await loadSharedContent();
  if (!loaded) loadReadmeOnStartup();
  updateToggleButtonTooltip();
  updateToggleButtonImage();
}

// Add a right border to the markdown input
// when there is no scrollbar
function checkScrollbar() {
  if (markdownInput.scrollHeight > markdownInput.clientHeight) {
    markdownInput.style.border = 'none';
  } else {
    markdownInput.style.borderRight = '1px solid #c9d1d9';
  }
}

// Function to update the markdown preview
function updatePreview(markdownText = markdownInput.value) {
  const htmlContent = marked.parse(markdownText);
  markdownPreview.innerHTML = DOMPurify.sanitize(htmlContent);
  const version = ++previewVersion;

  GHMermaid.prepare(markdownPreview);
  highlightCodeBlocks();
  renderMathExpressions();
  addCopyButtons();
  GHMermaid.render(markdownPreview, () => version !== previewVersion);
}

// Function to highlight code blocks
function highlightCodeBlocks() {
  document.querySelectorAll('pre code').forEach(block => {
    hljs.highlightElement(block);
  });
}

// Function to render math expressions with KaTeX
function renderMathExpressions() {
  renderMathInElement(markdownPreview, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\(', right: '\\)', display: false },
      { left: '\\[', right: '\\]', display: true }
    ],
    throwOnError: false
  });
}

// Function to add copy buttons to code blocks
function addCopyButtons() {
  const codeBlocks = markdownPreview.querySelectorAll('pre > code');
  codeBlocks.forEach(codeBlock => {
    const container = createCodeBlockContainer(codeBlock);
    const copyButton = createCopyButton(codeBlock);

    // Sticky holder placed before the <pre>, so it can follow the scroll
    const sticky = document.createElement('div');
    sticky.className = 'copy-sticky';
    sticky.appendChild(copyButton);
    container.insertBefore(sticky, container.firstChild);
  });
}

// Function to create a container for code blocks
function createCodeBlockContainer(codeBlock) {
  const preElement = codeBlock.parentElement;
  const container = document.createElement('div');
  container.className = 'code-block';
  preElement.parentNode.insertBefore(container, preElement);
  container.appendChild(preElement);
  return container;
}

// Function to create a copy button
function createCopyButton(codeBlock) {
  const copyButton = document.createElement('button');
  copyButton.className = 'copy-btn';
  copyButton.innerHTML = COPY_ICON;

  copyButton.addEventListener('click', () => {
    navigator.clipboard.writeText(codeBlock.innerText).then(() => {
      showCopiedState(copyButton);
    });
  });

  return copyButton;
}

// Function to show copied state on button
function showCopiedState(copyButton) {
  copyButton.classList.add('copied');
  copyButton.innerHTML = CHECK_ICON;

  setTimeout(() => {
    copyButton.classList.remove('copied');
    copyButton.innerHTML = COPY_ICON;
  }, 1500);
}

// Function to update the toggle button image based on state
const CODE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`;

const COPY_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;

const CHECK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

function updateToggleButtonImage() {
  toggleButton.innerHTML = container.classList.contains('full-width')
    ? CODE_ICON
    : `<img src="imgs/show.png" alt="Show">`;
}

// Update tooltip for the toggle button
function updateToggleButtonTooltip() {
  toggleTooltip.textContent = container.classList.contains('full-width') ? 'Source' : 'Preview';
}

// Open file input dialog when the "+" button is clicked
openFileWindowBtn.addEventListener('click', () => {
  openFileWindowBtn.blur();
  fileInput.value = '';
  updatePreview();
  fileInput.click();
});

// Load README.md on startup
function loadReadmeOnStartup() {
  setFileTitle("readme.md");
  fetch('https://raw.githubusercontent.com/hatixntsoa/markdown.previewer/master/README.md')
    .then(response => response.ok ? response.text() : Promise.reject())
    .then(data => {
      markdownInput.value = data;
      updatePreview();
    })
    .catch(() => {
      markdownInput.value = '# Markdown Previewer\n\nThe README could not be loaded. Open the source panel and start typing your Markdown.';
      updatePreview();
    });
}

const MARKDOWN_EXTENSIONS = ['md', 'markdown', 'mdown', 'mkd'];

// File extension -> highlight.js language name (anything else falls back to the extension itself)
const LANGUAGE_ALIASES = {
  txt: 'text', text: 'text', log: 'text',
  yml: 'yaml', py: 'python', js: 'javascript', mjs: 'javascript', ts: 'typescript',
  sh: 'bash', zsh: 'bash', rb: 'ruby', rs: 'rust', htm: 'html', h: 'c',
  cs: 'csharp', kt: 'kotlin', ps1: 'powershell', tf: 'hcl'
};

function getFileExtension(fileName) {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

// Wrap text in a fenced block, using a longer fence if the text itself contains ```
function wrapInCodeBlock(text, language) {
  const runs = text.match(/^ {0,3}`{3,}[ \t]*$/gm) || [];
  const longest = runs.reduce((max, run) => Math.max(max, run.trim().length), 0);
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}${language}\n${text.replace(/\n$/, '')}\n${fence}\n`;
}

// Markdown files stay as they are, every other file becomes a code block
function prepareFileContent(fileName, text) {
  const ext = getFileExtension(fileName);
  if (MARKDOWN_EXTENSIONS.includes(ext)) return text;
  return wrapInCodeBlock(text, LANGUAGE_ALIASES[ext] || ext || 'text');
}

// Handle file input change event
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = e => {
      setFileTitle(file.name);
      markdownInput.value = prepareFileContent(file.name, e.target.result);
      const isMarkdown = MARKDOWN_EXTENSIONS.includes(getFileExtension(file.name));
      markdownPreview.classList.toggle('wrap-code', !isMarkdown);
      container.classList.add('full-width');
      updateToggleButtonImage();
      updateToggleButtonTooltip();
      updatePreview();
      markdownInput.scrollTop = 0;
      previewPane.scrollTop = 0;
      scheduleUrlUpdate();
    };
    reader.readAsText(file);
  }
});

// ---------- File title in the header ----------

const fileTitleEl = document.getElementById('file-title');
const MAX_TITLE_LENGTH = 255;

function setFileTitle(name) {
  fileTitle = (name || DEFAULT_TITLE).slice(0, MAX_TITLE_LENGTH);
  fileTitleEl.title = fileTitle; // full name on hover
  fitFileTitle();
}

// Too long for the header: cut the middle of the name, keep the extension
// e.g. test121212...2.md
function fitFileTitle() {
  if (fileTitleEl.classList.contains('editing')) return;
  const name = fileTitle;
  fileTitleEl.textContent = name;
  if (!name || fileTitleEl.scrollWidth <= fileTitleEl.clientWidth) return;

  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  const tail = base.slice(-1);
  const build = keep => base.slice(0, keep) + '...' + tail + ext;

  // Binary search for the most characters of the name that still fit
  let low = 0;
  let high = base.length - 1;
  let best = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    fileTitleEl.textContent = build(mid);
    if (fileTitleEl.scrollWidth <= fileTitleEl.clientWidth) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  fileTitleEl.textContent = build(best);
}

// Refit when the header width changes (window resize, rotation, ...)
new ResizeObserver(fitFileTitle).observe(fileTitleEl);

// Rename: only the name is editable, the extension stays fixed
// (double click on desktop, single tap on touch screens)
function startTitleEdit() {
  if (fileTitleEl.classList.contains('editing')) return;

  const dot = fileTitle.lastIndexOf('.');
  const base = dot > 0 ? fileTitle.slice(0, dot) : fileTitle;
  const ext = dot > 0 ? fileTitle.slice(dot) : '';

  const input = document.createElement('input');
  input.className = 'title-input';
  input.value = base;
  input.maxLength = MAX_TITLE_LENGTH - ext.length;
  input.spellcheck = false;
  input.setAttribute('aria-label', 'File name');

  const extEl = document.createElement('span');
  extEl.className = 'title-ext';
  extEl.textContent = ext;

  fileTitleEl.classList.add('editing');
  fileTitleEl.replaceChildren(input, extEl);
  input.focus();
  input.select();

  let finished = false;
  const finish = save => {
    if (finished) return;
    finished = true;
    fileTitleEl.classList.remove('editing');

    // Slashes and other characters that are not allowed in file names are dropped
    const name = input.value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim() || 'untitled';
    if (save) {
      setFileTitle(name + ext);
      scheduleUrlUpdate();
    } else {
      fitFileTitle(); // back to the old name
    }
  };

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') finish(true);
    else if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
}

fileTitleEl.addEventListener('dblclick', startTitleEdit);
fileTitleEl.addEventListener('click', () => {
  if (window.matchMedia('(hover: none)').matches) startTitleEdit(); // touch: one tap
});

// ---------- Live address bar ----------

let urlUpdateTimer;
let urlUpdateVersion = 0;

// Wait until the user pauses typing, then refresh the address bar
function scheduleUrlUpdate() {
  clearTimeout(urlUpdateTimer);
  urlUpdateTimer = setTimeout(updateAddressBar, 300);
}

async function updateAddressBar() {
  const version = ++urlUpdateVersion;
  const text = markdownInput.value;
  const url = text.trim() ? await buildShareUrl(text) : window.location.pathname;
  if (version !== urlUpdateVersion) return; // a newer edit took over

  try {
    history.replaceState(null, '', url); // replaceState: no history entry per keystroke
  } catch (error) {
    // e.g. opened from file://, where the address bar cannot be rewritten
  }
}

// Toggle full preview mode
toggleButton.addEventListener('click', () => {
  const previewShown = container.classList.contains('full-width');
  const from = previewShown ? previewPane : markdownInput;
  const to = previewShown ? markdownInput : previewPane;
  const ratio = getScrollRatio(from);

  container.classList.toggle('full-width');
  updateToggleButtonImage();
  updateToggleButtonTooltip();
  toggleButton.blur();

  if (!previewShown) updatePreview(); // going to preview: refresh it first
  else scheduleUrlUpdate();           // going back to edit

  setScrollRatio(to, ratio);
});

// Update preview on markdown input change
markdownInput.addEventListener('input', () => {
  scheduleUrlUpdate();
  fileInput.value = '';
  updatePreview();
});

// ---------- Share link helpers ----------

// Marker placed at the start of compressed links ("~" is not a Base64 character)
const COMPRESSED_PREFIX = '~';

// Safety cap for decompressed content (protects against "zip bomb" links)
const MAX_DECOMPRESSED_BYTES = 5 * 1024 * 1024;

// Bytes -> URL-safe Base64
function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// URL-safe Base64 -> bytes
function base64UrlToBytes(encoded) {
  let b64 = encoded.replace(/ /g, '+').replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const binary = atob(b64);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

// Compress bytes with deflate (browser built-in)
async function deflateBytes(bytes) {
  const stream = new Blob([bytes]).stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Decompress bytes, refusing absurdly large output
async function inflateBytes(bytes) {
  const stream = new Blob([bytes]).stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_DECOMPRESSED_BYTES) {
      await reader.cancel();
      throw new Error('Shared content is too large');
    }
    chunks.push(value);
  }

  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

// Markdown text -> compact link-safe string (compressed when it helps)
async function encodeContent(text) {
  const bytes = new TextEncoder().encode(text);
  const plain = bytesToBase64Url(bytes);

  if (typeof CompressionStream === 'undefined') return plain;

  try {
    const compressed = COMPRESSED_PREFIX + bytesToBase64Url(await deflateBytes(bytes));
    return compressed.length < plain.length ? compressed : plain;
  } catch (error) {
    return plain;
  }
}

// Link-safe string -> Markdown text (understands old uncompressed links too)
async function decodeContent(encoded) {
  if (encoded.startsWith(COMPRESSED_PREFIX)) {
    const bytes = await inflateBytes(base64UrlToBytes(encoded.slice(1)));
    return new TextDecoder().decode(bytes);
  }
  return new TextDecoder().decode(base64UrlToBytes(encoded));
}

// Read a shared value from ?name=... (or #name=...)
function getUrlParam(name) {
  const fromQuery = new URLSearchParams(window.location.search).get(name);
  if (fromQuery) return fromQuery;
  return new URLSearchParams(window.location.hash.slice(1)).get(name);
}

function getSharedParam() {
  return getUrlParam('content');
}
// Load shared content if present. Resolves to true when something was loaded
async function loadSharedContent() {
  const shared = getSharedParam();
  if (!shared) return false;

  const title = getUrlParam('title') || '';
  setFileTitle(title);

  try {
    markdownInput.value = await decodeContent(shared);
  } catch (error) {
    console.error('Invalid shared content:', error);
    markdownInput.value = '# Could not open this link\n\nThis browser cannot unpack the compressed content. Try a newer browser.';
    container.classList.add('full-width');
    updatePreview();
    return true;
  }

  markdownPreview.classList.toggle('wrap-code', !!title && !MARKDOWN_EXTENSIONS.includes(getFileExtension(title)));
  container.classList.add('full-width');
  updatePreview();
  return true;
}

// Build the share URL for the current editor content
async function buildShareUrl(text = markdownInput.value) {
  const base = window.location.origin + window.location.pathname;
  const encoded = await encodeContent(text);
  const params = (fileTitle !== DEFAULT_TITLE ? `title=${encodeURIComponent(fileTitle)}&` : '') + `content=${encoded}`;
  const queryUrl = `${base}?${params}`;
  return queryUrl.length > MAX_QUERY_LINK_LENGTH
    ? `${base}#${params}`
    : queryUrl;
}

// Show a short message in the share button tooltip
const shareTooltip = shareButton.nextElementSibling;
let shareTooltipTimer;

function flashShareTooltip(message) {
  shareTooltip.textContent = message;
  shareTooltip.classList.add('show');
  clearTimeout(shareTooltipTimer);
  shareTooltipTimer = setTimeout(() => {
    shareTooltip.classList.remove('show');
    setTimeout(() => { shareTooltip.textContent = 'Share'; }, 300);
  }, 1500);
}

// Copy text to the clipboard (with a fallback for non-secure contexts)
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
    // fall through to the legacy method
  }

  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.top = '0';
  helper.style.left = '0';
  helper.style.width = '1px';
  helper.style.height = '1px';
  helper.style.opacity = '0';
  helper.style.fontSize = '16px'; // stops iOS from zooming in
  document.body.appendChild(helper);

  helper.focus();
  helper.select();
  helper.setSelectionRange(0, text.length);

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch (error) {
    copied = false;
  }

  helper.remove();
  return copied;
}

shareButton.addEventListener('click', async () => {
  shareButton.blur();

  if (!markdownInput.value.trim()) {
    flashShareTooltip('Nothing to share');
    return;
  }

  const url = await buildShareUrl();
  if (await copyText(url)) {
    flashShareTooltip('Link copied!');
  } else {
    window.prompt('Copy this link:', url);
  }
});

// Initialize the application
init();
