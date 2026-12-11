const markdownInput = document.getElementById('markdown-input');
const markdownPreview = document.getElementById('markdown-preview');
const openFileWindowBtn = document.getElementById('open-file-window');
const fileInput = document.getElementById('file-input');
const toggleButton = document.getElementById('toggle-button');
const container = document.querySelector('.container');
const toggleTooltip = toggleButton.nextElementSibling;

const previewPane = document.querySelector('.preview'); // the element that actually scrolls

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

    container.appendChild(copyButton);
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
  copyButton.innerHTML = `<img src="imgs/copy.png" alt="Copy">`;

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
  copyButton.innerHTML = `<img src="imgs/check.png" alt="Copied">`;

  setTimeout(() => {
    copyButton.classList.remove('copied');
    copyButton.innerHTML = `<img src="imgs/copy.png" alt="Copy">`;
  }, 1500);
}

// Function to update the toggle button image based on state
const CODE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`;

function updateToggleButtonImage() {
  toggleButton.innerHTML = container.classList.contains('full-width')
    ? `<img src="imgs/show.png" alt="Show">`
    : CODE_ICON;
}

// Update tooltip for the toggle button
function updateToggleButtonTooltip() {
  toggleTooltip.textContent = container.classList.contains('full-width') ? 'Show Source' : 'Hide Source';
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

// Handle file input change event
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = e => {
      markdownInput.value = e.target.result;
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

// Read the shared content from ?content=... (or #content=...)
function getSharedParam() {
  const fromQuery = new URLSearchParams(window.location.search).get('content');
  if (fromQuery) return fromQuery;
  return new URLSearchParams(window.location.hash.slice(1)).get('content');
}

// Load shared content if present. Resolves to true when something was loaded
async function loadSharedContent() {
  const shared = getSharedParam();
  if (!shared) return false;

  try {
    markdownInput.value = await decodeContent(shared);
  } catch (error) {
    console.error('Invalid shared content:', error);
    return false;
  }

  container.classList.add('full-width'); // preview only, like CyberChef output
  updatePreview();
  return true;
}

// Build the share URL for the current editor content
async function buildShareUrl(text = markdownInput.value) {
  const base = window.location.origin + window.location.pathname;
  const encoded = await encodeContent(text);
  const queryUrl = `${base}?content=${encoded}`;
  return queryUrl.length > MAX_QUERY_LINK_LENGTH
    ? `${base}#content=${encoded}`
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
    setTimeout(() => { shareTooltip.textContent = 'Share Link'; }, 300);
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
