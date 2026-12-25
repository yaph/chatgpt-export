# ChatGPT Export Browser Bookmarklet

Exports a ChatGPT conversation to a Markdown file with a single click.

## Installation

Visit the [ChatGPT to Markdown web page](https://geeksta.net/tools/chatgpt-to-markdown/) and drag the bookmarklet link to your browser's bookmark toolbar.

Alternatively, clone this repository, install the dependencies, and build it yourself:

```sh
npm install
npm run build
```

## How it works

Clicking the bookmarklet on a ChatGPT conversation page clones `document.body`, cleans up UI chrome, converts the conversation HTML to Markdown using [Turndown](https://github.com/mixmark-io/turndown), and downloads the result as a `.md` file named after the conversation title.

Turndown and the GFM tables plugin are bundled directly into the bookmarklet — no external scripts are fetched at runtime, which is required to satisfy ChatGPT's Content-Security-Policy.

The script handles two DOM layouts:

- **Current layout (2025+):** turns are identified by visually-hidden `h4` headings (`"You said:"` / `"ChatGPT said:"`). Code blocks rendered as CodeMirror 6 editors are flattened into standard fenced code blocks before conversion.
- **Legacy layout:** turns are identified by `.text-message` elements.
