# Markdown Previewer

<p align="center">
 <img height="100" src="https://raw.githubusercontent.com/hatixntsoa/markdown.previewer/master/imgs/marknote.png"/>
</p>

<div align="center">

<p>

``Markdown Previewer`` is a simple web-based tool that allows you to write, edit, and preview Markdown text in real-time. The application supports syntax highlighting for code blocks, mathematical expressions with KaTeX, and the ability to copy code blocks with a single click. Users can load Markdown files from their local system to view and edit them directly in the previewer, and share any document through a single link.

</p>

### Contents

[Features](#features) |
[Installation](#installation) |
[Usage](#usage) |
[Sharing](#sharing) |
[Dependencies](#dependencies) |
[Contributing](#contributing)

</div>

## Features

- **Real-time Markdown Preview:** As you type in the Markdown input area, the preview pane updates in real-time to reflect your changes.
- **Code Syntax Highlighting:** Supports syntax highlighting for code blocks using `highlight.js`.
- **KaTeX Integration:** Render mathematical expressions inline and in display mode using KaTeX.
- **Load Markdown Files:** Upload and load `.md` files directly into the editor for preview and further editing.
- **Copy Code Blocks:** Easily copy code blocks to the clipboard with a single click.
- **Share Links:** Share any Markdown document through a single link that opens directly in preview mode, with no account and no server-side storage.
- **Safe Rendering:** Rendered HTML is sanitized with `DOMPurify`, so shared documents cannot run malicious scripts.
- **Responsive Design:** Toggle between a full-width preview or side-by-side view with the editor for an improved writing experience.

### Installation

<details>
<summary><strong>1. Standalone Installation</strong></summary>

1. **Clone the repository:**
   ```bash
   git clone https://github.com/hatixntsoa/markdown.previewer.git
   ```
   
2. **Navigate to the project directory:**
   ```bash
   cd markdown.previewer
   ```

3. **Open `index.html` in your browser:**
   - Simply open the `index.html` file in your preferred web browser to start using the Markdown Previewer.

</details>

<details>
<summary><strong>2. Web Server Hosted Installation</strong></summary>

**For Linux (Apache or Nginx):**

1. **Clone the repository directly to the web server directory:**
   - For **Apache** (default document root: `/var/www/html/`):
     ```bash
     sudo git clone https://github.com/hatixntsoa/markdown.previewer.git /var/www/html/markdown.previewer
     ```
   - For **Nginx** (default document root: `/usr/share/nginx/html/`):
     ```bash
     sudo git clone https://github.com/hatixntsoa/markdown.previewer.git /usr/share/nginx/html/markdown.previewer
     ```

2. **Ensure the web server is running:**
   - For **Apache**:
     ```bash
     sudo systemctl start apache2
     ```
   - For **Nginx**:
     ```bash
     sudo systemctl start nginx
     ```

3. **Access the Markdown Previewer in your browser:**
   - Navigate to `http://localhost/markdown.previewer`.

---

**For Windows (Using WAMP or XAMPP):**

1. **Clone the repository to your local machine:**
   ```bash
   git clone https://github.com/hatixntsoa/markdown.previewer.git
   ```

2. **Copy the project directory to the WAMP or XAMPP document root:**
   - For **WAMP** (usually `C:\wamp64\www\`):
     ```bash
     xcopy markdown.previewer C:\wamp64\www\markdown.previewer /E /I
     ```
   - For **XAMPP** (usually `C:\xampp\htdocs\`):
     ```bash
     xcopy markdown.previewer C:\xampp\htdocs\markdown.previewer /E /I
     ```

3. **Start the WAMP or XAMPP server.**

4. **Access the Markdown Previewer in your browser:**
   - Navigate to `http://localhost/markdown.previewer`.

___

</details>

## Usage

- **Writing Markdown:**
  - Type your Markdown content in the textarea on the left side of the screen.
  - The preview pane on the right side will automatically update to show the rendered HTML.

- **Uploading a Markdown File:**
  - Click the "+" button (floating button) to open the file input dialog.
  - Select a `.md` file from your computer.
  - The content of the file will be loaded into the editor, and the preview will be updated accordingly.

- **Copying Code Blocks:**
  - Hover over any code block in the preview pane.
  - Click the copy button that appears in the top-right corner of the code block to copy its content to your clipboard.

- **Toggle Full Preview Mode:**
  - Use the toggle button (floating button) to switch between a side-by-side view and a full-width preview mode.

- **Sharing a Document:**
  - Click the link button (the third floating button) to copy a share link for the current content.
  - See the [Sharing](#sharing) section for details.

## Sharing

Any Markdown document can be turned into a link. Anyone who opens that link sees the document rendered right away in full preview mode, exactly like a shared input in CyberChef.

### How to share

1. Write or load your Markdown in the editor (use the toggle button to show the source panel).
2. Click the **Share Link** button. The tooltip shows **Link copied!** once the link is on your clipboard.
3. Paste the link anywhere: a chat, an email, an issue, a note.

### Example

Take this small document:

```markdown
# Hello from Markdown Previewer

This whole document lives **inside the link**.

- Lists and `inline code`
- Math with KaTeX: $E = mc^2$
- Quotes:

> Sharing Markdown has never been this easy.
```

Its share link looks like this:

```text
https://markdown.hatixntsoa.me/?content=~Rc4xCgIxEAXQfk7xQauFtbAUtBMEFRQtrMS4-ZrB7ASSuIu3FyvfCd4EG8aY8Mipx97ll0-j4ZA5KEdmkXPQgjGkSPjUvXtaRdSBBU2jVtQTNRBR7dU0M5EWOy21wJnHTS2qEV3yvEmLvasBo9aArTvzssB0jSX67jqfSovjO1WWhcgKp-Cy2vMfCq7AODDjThrqL0VXPjP5Ag
```

[Open the example](https://markdown.hatixntsoa.me/?content=~Rc4xCgIxEAXQfk7xQauFtbAUtBMEFRQtrMS4-ZrB7ASSuIu3FyvfCd4EG8aY8Mipx97ll0-j4ZA5KEdmkXPQgjGkSPjUvXtaRdSBBU2jVtQTNRBR7dU0M5EWOy21wJnHTS2qEV3yvEmLvasBo9aArTvzssB0jSX67jqfSovjO1WWhcgKp-Cy2vMfCq7AODDjThrqL0VXPjP5Ag) and the rendered document appears immediately.

### How it works

The document is stored in the link itself, so nothing is uploaded and no database is involved.

1. **Encode:** the Markdown text is converted to UTF-8 bytes, so accents and emoji are preserved.
2. **Compress:** the bytes are compressed with deflate, using the browser's built-in `CompressionStream` (no extra library).
3. **Make it URL-safe:** the result is encoded as URL-safe Base64 (`-` and `_` instead of `+` and `/`, no `=` padding).
4. **Build the link:** a `~` prefix marks the content as compressed, and it is placed in the `content` parameter: `?content=~...`.

When a link is opened, the page does the same steps in reverse before rendering the document.

A few details worth knowing:

- Compression is only used when it makes the link shorter, so very short notes stay in plain Base64 (without the `~`).
- Links longer than 8000 characters use `#content=` instead of `?content=`. The part after `#` is never sent to the server, so it has no server-side length limit.
- Both `?content=` and `#content=` are understood when opening a link, and links created before compression existed still work.
- Browsers without `CompressionStream` generate plain links instead of compressed ones.
- Decompressed content is capped at 5 MB, and the rendered HTML is sanitized with DOMPurify, so a crafted link cannot freeze the page or run scripts.
- A link that cannot be decoded is ignored and the default page is shown.

On real documents, compression makes links roughly 40% to 65% shorter. For example, this project's own `README.md` goes from 6515 to about 2460 characters.

### Why it is useful

- **No account, no upload, no backend:** the link is the document. There is nothing to host, log into, or clean up afterwards.
- **Share Markdown-ready documents instantly:** notes, meeting minutes, documentation drafts, formulas or code snippets can be sent in any chat, email or issue tracker and are rendered for the reader straight away.
- **Always renders the same way:** the reader gets the same GitHub-style preview, math and syntax highlighting, whatever device they use.
- **Easy to keep:** a link can be bookmarked or pasted into a note to keep a document you can reopen later.

> **Privacy note:** the content is encoded and compressed, **not encrypted**. Anyone who has the link can read the document, and links using `?content=` appear in server logs and browser history. Do not share secrets such as passwords or private keys this way.

## Dependencies

- [Marked.js](https://github.com/markedjs/marked) - A fast, powerful Markdown parser and compiler.
- [highlight.js](https://highlightjs.org/) - JavaScript syntax highlighter for code blocks.
- [KaTeX](https://katex.org/) - Fast math typesetting library.
- [DOMPurify](https://github.com/cure53/DOMPurify) - HTML sanitizer used to make rendered and shared Markdown safe.
- [PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps) - Basic setup for a progressive web app (PWA).

Share links also rely on the browser's built-in [Compression Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Compression_Streams_API), which needs no installation and is available in current versions of Chrome, Edge, Firefox and Safari.

## Contributing

If you'd like to contribute to this project, feel free to fork the repository and submit a pull request. Contributions, bug reports, and feature requests are welcome!
