// script.js
const editor = document.getElementById('editor');
const preview = document.getElementById('preview');
const previewWrap = document.getElementById('previewWrap');
const fileInput = document.getElementById('fileInput');
const exportBtn = document.getElementById('exportBtn');
const status = document.getElementById('status');
const toolBtns = document.querySelectorAll('.tool-btn');

let currentFileName = 'document';

// --- Default Markdown ---
const defaultMd = `---
title: Welcome to Markdown Viewer
---

# Welcome to Markdown Viewer

## ✨ Key Features
- **Split-Screen Live Preview** with Sync Scroll
- **Mermaid Diagrams** for visual documentation
- **LaTeX Math Support** for scientific notation

## 💻 Code with Syntax Highlighting
\`\`\`javascript
function renderMarkdown() {
  console.log("Syntax highlighting is automatic!");
}
\`\`\`

## 🧮 Mathematical Expressions
Inline equation: $$E = mc^2$$

Display equations:
$$\\frac{\\partial f}{\\partial x} = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}$$

## 📊 Mermaid Diagrams
\`\`\`mermaid
flowchart LR
    A[Start] --> B{Is it working?}
    B -->|Yes| C[Great!]
    B -->|No| D[Debug]
\`\`\`
`;

editor.value = defaultMd;

// --- Initialize Marked.js with Extensions ---
try {
  if (window.markedHighlight) {
    const { markedHighlight } = window.markedHighlight;
    marked.use(
      markedHighlight({
        langPrefix: 'hljs language-',
        highlight(code, lang) {
          if (lang && window.hljs && hljs.getLanguage(lang)) {
            try {
              return hljs.highlight(code, { language: lang }).value;
            } catch (__) {}
          }
          return code;
        }
      })
    );
  }
} catch (e) {
  console.error("Gagal memuat highlight.js extension:", e);
}

try {
  // Use window.markedKatex or whatever the UMD exposes
  const katexExt = window.markedKatexExtension || window.markedKatex;
  if (katexExt) {
    const plugin = typeof katexExt === 'function' ? katexExt : katexExt.default;
    if (plugin) marked.use(plugin({ throwOnError: false }));
  }
} catch (e) {
  console.error("Gagal memuat KaTeX extension:", e);
}

marked.setOptions({ breaks: true, gfm: true });

// --- Mermaid Initialization ---
if (window.mermaid) {
  mermaid.initialize({ startOnLoad: false, theme: 'default' });
}

// --- Render Logic ---
async function render() {
  const markdown = editor.value || '';
  let rawHtml = '';
  try {
    rawHtml = marked.parse(markdown);
  } catch (e) {
    console.error("Marked parse error:", e);
    rawHtml = "<p>Error rendering markdown</p>";
  }
  
  // Memasukkan HTML langsung agar tag matematika (KaTeX) tidak terhapus oleh DOMPurify
  preview.innerHTML = rawHtml;

  // Render Mermaid diagrams
  try {
    if (window.mermaid) {
      // Marked renders code blocks as <pre><code class="language-mermaid">
      // We need to transform them to <div class="mermaid"> for Mermaid to process
      const mermaidBlocks = preview.querySelectorAll('code.language-mermaid');
      mermaidBlocks.forEach((block, index) => {
        const graphDefinition = block.textContent;
        const id = 'mermaid-' + Date.now() + '-' + index;
        
        const div = document.createElement('div');
        div.className = 'mermaid';
        div.id = id;
        div.textContent = graphDefinition;
        
        const pre = block.parentElement;
        pre.replaceWith(div);
      });

      if (mermaidBlocks.length > 0) {
        await mermaid.run({
          nodes: preview.querySelectorAll('.mermaid')
        });
      }
    }
  } catch (error) {
    console.error("Mermaid error:", error);
  }
}

editor.addEventListener('input', render);
render(); // Initial render

// --- Sync Scrolling ---
let isSyncingLeft = false;
let isSyncingRight = false;

editor.addEventListener('scroll', () => {
  if (!isSyncingLeft) {
    isSyncingRight = true;
    const percentage = editor.scrollTop / (editor.scrollHeight - editor.clientHeight);
    previewWrap.scrollTop = percentage * (previewWrap.scrollHeight - previewWrap.clientHeight);
  }
  isSyncingLeft = false;
});

previewWrap.addEventListener('scroll', () => {
  if (!isSyncingRight) {
    isSyncingLeft = true;
    const percentage = previewWrap.scrollTop / (previewWrap.scrollHeight - previewWrap.clientHeight);
    editor.scrollTop = percentage * (editor.scrollHeight - editor.clientHeight);
  }
  isSyncingRight = false;
});

// --- Toolbar Logic ---
toolBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const text = editor.value;
    const selected = text.substring(start, end);
    
    let replacement = '';
    let cursorOffset = 0;

    switch (action) {
      case 'bold': replacement = `**${selected || 'teks tebal'}**`; cursorOffset = 2; break;
      case 'italic': replacement = `*${selected || 'teks miring'}*`; cursorOffset = 1; break;
      case 'strikethrough': replacement = `~~${selected || 'teks dicoret'}~~`; cursorOffset = 2; break;
      case 'h1': replacement = `\n# ${selected || 'Heading 1'}\n`; cursorOffset = 3; break;
      case 'h2': replacement = `\n## ${selected || 'Heading 2'}\n`; cursorOffset = 4; break;
      case 'h3': replacement = `\n### ${selected || 'Heading 3'}\n`; cursorOffset = 5; break;
      case 'link': replacement = `[${selected || 'teks tautan'}](url)`; cursorOffset = 1; break;
      case 'image': replacement = `![${selected || 'alt teks'}](url-gambar)`; cursorOffset = 2; break;
      case 'code': 
        if(selected.includes('\n') || selected === '') {
          replacement = `\n\`\`\`\n${selected || 'masukkan kode'}\n\`\`\`\n`; cursorOffset = 5;
        } else {
          replacement = `\`${selected}\``; cursorOffset = 1;
        }
        break;
      case 'ul': replacement = `\n- ${selected || 'Item list'}`; cursorOffset = 3; break;
      case 'ol': replacement = `\n1. ${selected || 'Item list'}`; cursorOffset = 4; break;
      case 'quote': replacement = `\n> ${selected || 'Kutipan'}`; cursorOffset = 3; break;
    }

    editor.value = text.substring(0, start) + replacement + text.substring(end);
    render();
    
    // Set focus back and adjust cursor
    editor.focus();
    if (!selected) {
      editor.setSelectionRange(start + cursorOffset, start + cursorOffset + (replacement.length - cursorOffset * 2));
    }
  });
});

// --- File Operations ---
fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  
  currentFileName = file.name.replace(/\.[^/.]+$/, '') || 'document';
  const reader = new FileReader();
  
  reader.onload = (ev) => {
    editor.value = ev.target.result;
    render();
    showStatus(`Loaded: ${file.name}`);
  };
  reader.readAsText(file);
});

exportBtn.addEventListener('click', () => {
  showStatus('Membuat PDF...');
  
  const opt = {
    margin:       [12, 12, 12, 12],
    filename:     currentFileName + '.pdf',
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
    jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak:    { mode: ['avoid-all', 'css', 'legacy'] }
  };
  
  html2pdf().set(opt).from(preview).save().then(() => {
    showStatus('PDF berhasil dibuat ✓');
  }).catch(err => {
    showStatus('Gagal export PDF');
    console.error(err);
  });
});

let statusTimeout;
function showStatus(msg) {
  status.textContent = msg;
  clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => {
    status.textContent = '';
  }, 4000);
}
