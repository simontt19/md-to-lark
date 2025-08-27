// Content Script - 注入到飞书文档页面
console.log('MD to Lark Doc Extension loaded on:', window.location.href);

// 添加页面信息
console.log('Page title:', document.title);
console.log('User agent:', navigator.userAgent);

// 监听来自 popup 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'insertContent') {
    insertContentToEditor(request.content, request.isHtml)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((error) => {
        console.error('Insert error:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // 保持消息通道打开
  } else if (request.action === 'ping') {
    // 用于检测content script是否活跃
    sendResponse({ pong: true });
  }
});

// 插入内容到编辑器
async function insertContentToEditor(content, isHtml) {
  try {
    // 查找飞书文档编辑器
    const editor = findEditor();
    if (!editor) {
      throw new Error('未找到飞书文档编辑器，请确保光标在编辑区域');
    }

    // 确保编辑器获得焦点
    editor.focus();

    if (isHtml) {
      // 方法1：使用剪贴板API插入HTML内容
      await insertViaClipboard(content, editor);
    } else {
      // 方法2：插入纯文本
      await insertPlainText(content, editor);
    }

    return true;
  } catch (error) {
    console.error('Error inserting content:', error);
    throw error;
  }
}

// 查找编辑器元素
function findEditor() {
  // 飞书文档可能使用的编辑器选择器（优先级排序）
  const selectors = [
    // 飞书特定选择器
    '.lark-editor-content[contenteditable="true"]',
    '.lake-editor[contenteditable="true"]',
    '.doc-content [contenteditable="true"]',
    '.editor-container [contenteditable="true"]',
    '[data-slate-editor="true"]',
    '.ql-editor[contenteditable="true"]',
    
    // 通用选择器
    '[role="textbox"][contenteditable="true"]',
    '[data-testid="editor"][contenteditable="true"]',
    '.editor-content[contenteditable="true"]',
    '[contenteditable="true"]'
  ];

  for (const selector of selectors) {
    const elements = document.querySelectorAll(selector);
    // 查找可见且可编辑的元素
    for (const el of elements) {
      if (isElementVisible(el) && el.isContentEditable) {
        console.log('Found editor with selector:', selector);
        return el;
      }
    }
  }

  // 如果没找到，尝试更通用的方法
  const allEditable = document.querySelectorAll('[contenteditable="true"]');
  for (const el of allEditable) {
    if (isElementVisible(el)) {
      console.log('Found generic editable element');
      return el;
    }
  }

  return null;
}

// 检查元素是否可见
function isElementVisible(el) {
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  return rect.width > 0 && 
         rect.height > 0 && 
         style.display !== 'none' && 
         style.visibility !== 'hidden' &&
         style.opacity !== '0';
}

// 通过剪贴板API插入HTML内容
async function insertViaClipboard(htmlContent, editor) {
  try {
    // 方法1：使用 Clipboard API
    if (navigator.clipboard && navigator.clipboard.write) {
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const clipboardItem = new ClipboardItem({ 'text/html': blob });
      
      await navigator.clipboard.write([clipboardItem]);
      
      // 触发粘贴
      document.execCommand('paste');
      return;
    }
  } catch (error) {
    console.log('Clipboard API failed, trying alternative method:', error);
  }

  // 方法2：模拟粘贴事件
  try {
    // 创建 DataTransfer 对象
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/html', htmlContent);
    dataTransfer.setData('text/plain', htmlToText(htmlContent));

    // 创建粘贴事件
    const pasteEvent = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: dataTransfer
    });

    // 分发事件
    editor.dispatchEvent(pasteEvent);
    return;
  } catch (error) {
    console.log('Paste event failed, trying direct insertion:', error);
  }

  // 方法3：直接插入HTML（最后的备选方案）
  try {
    const selection = window.getSelection();
    const range = selection.getRangeAt(0);
    range.deleteContents();

    // 创建临时元素来解析HTML
    const temp = document.createElement('div');
    temp.innerHTML = htmlContent;

    // 插入所有子节点
    const fragment = document.createDocumentFragment();
    while (temp.firstChild) {
      fragment.appendChild(temp.firstChild);
    }
    range.insertNode(fragment);

    // 移动光标到插入内容的末尾
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);

    // 触发输入事件
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));
  } catch (error) {
    console.error('Direct insertion failed:', error);
    throw new Error('无法插入内容，请尝试手动粘贴');
  }
}

// 插入纯文本
async function insertPlainText(text, editor) {
  try {
    // 方法1：使用 document.execCommand
    if (document.execCommand('insertText', false, text)) {
      return;
    }
  } catch (error) {
    console.log('execCommand failed:', error);
  }

  // 方法2：模拟输入事件
  try {
    const selection = window.getSelection();
    const range = selection.getRangeAt(0);
    range.deleteContents();
    
    const textNode = document.createTextNode(text);
    range.insertNode(textNode);
    
    // 移动光标到文本末尾
    range.setStartAfter(textNode);
    range.setEndAfter(textNode);
    selection.removeAllRanges();
    selection.addRange(range);
    
    // 触发输入事件
    editor.dispatchEvent(new InputEvent('input', {
      bubbles: true,
      cancelable: true,
      inputType: 'insertText',
      data: text
    }));
  } catch (error) {
    console.error('Text insertion failed:', error);
    throw new Error('无法插入文本内容');
  }
}

// HTML转纯文本
function htmlToText(html) {
  const temp = document.createElement('div');
  temp.innerHTML = html;
  return temp.textContent || temp.innerText || '';
}

// 监听页面变化，确保编辑器可用
let observerInitialized = false;

function initializeObserver() {
  if (observerInitialized) return;
  
  const observer = new MutationObserver(() => {
    const editor = findEditor();
    if (editor) {
      console.log('Editor detected and ready');
      // 可以在这里添加一些初始化逻辑
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  observerInitialized = true;
}

// 页面加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeObserver);
} else {
  initializeObserver();
}

// 添加辅助函数：等待编辑器加载
function waitForEditor(timeout = 5000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    
    const checkEditor = () => {
      const editor = findEditor();
      if (editor) {
        resolve(editor);
      } else if (Date.now() - startTime > timeout) {
        reject(new Error('Editor not found within timeout'));
      } else {
        setTimeout(checkEditor, 100);
      }
    };
    
    checkEditor();
  });
}

// 增强的内容插入函数
async function enhancedInsert(content, isHtml) {
  try {
    // 等待编辑器就绪
    const editor = await waitForEditor();
    
    // 确保编辑器可编辑
    if (!editor.isContentEditable) {
      editor.contentEditable = true;
    }
    
    // 聚焦编辑器
    editor.focus();
    
    // 等待一小段时间确保聚焦生效
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 插入内容
    if (isHtml) {
      await insertViaClipboard(content, editor);
    } else {
      await insertPlainText(content, editor);
    }
    
    return true;
  } catch (error) {
    console.error('Enhanced insert failed:', error);
    throw error;
  }
}

// 调试辅助：在控制台输出当前页面的编辑器信息
console.log('MD to Lark Extension: Checking for editors...');
setTimeout(() => {
  const editor = findEditor();
  if (editor) {
    console.log('Editor found:', editor);
    console.log('Editor classes:', editor.className);
    console.log('Editor parent:', editor.parentElement);
  } else {
    console.log('No editor found on initial check');
  }
}, 1000);