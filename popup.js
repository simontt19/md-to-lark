// 全局变量
let currentMarkdown = '';
let currentHtml = '';

// 等待DOM加载完成
document.addEventListener('DOMContentLoaded', function() {
  // DOM 元素
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const preview = document.getElementById('preview');
  const actions = document.getElementById('actions');
  const fileName = document.getElementById('fileName');
  const renderedPreview = document.getElementById('renderedPreview');
  const sourcePreviewElement = document.getElementById('sourcePreview');
  const sourcePreview = sourcePreviewElement ? sourcePreviewElement.querySelector('pre') : null;
  const insertBtn = document.getElementById('insertBtn');
  const clearBtn = document.getElementById('clearBtn');
  const status = document.getElementById('status');
  const includeImages = document.getElementById('includeImages');
  const keepFormatting = document.getElementById('keepFormatting');

  // 检查必要元素是否存在
  if (!dropZone || !fileInput) {
    console.error('Required elements not found');
    return;
  }

  // 初始化拖拽事件
  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('dragover', handleDragOver);
  dropZone.addEventListener('dragleave', handleDragLeave);
  dropZone.addEventListener('drop', handleDrop);
  fileInput.addEventListener('change', handleFileSelect);

  // 标签切换
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tab = e.target.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      const tabContent = document.getElementById(tab + 'Preview');
      if (tabContent) {
        tabContent.classList.add('active');
      }
    });
  });

  // 清除按钮
  if (clearBtn) {
    clearBtn.addEventListener('click', clearFile);
  }

  // 插入按钮
  if (insertBtn) {
    insertBtn.addEventListener('click', insertToLark);
  }

  // 将函数定义移到作用域内
  window.handleDragOver = handleDragOver;
  window.handleDragLeave = handleDragLeave;
  window.handleDrop = handleDrop;
  window.handleFileSelect = handleFileSelect;
  window.clearFile = clearFile;
  window.insertToLark = insertToLark;
});

// 拖拽处理函数
function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
  const dropZone = document.getElementById('dropZone');
  if (dropZone) dropZone.classList.add('dragover');
}

function handleDragLeave(e) {
  e.preventDefault();
  e.stopPropagation();
  const dropZone = document.getElementById('dropZone');
  if (dropZone) dropZone.classList.remove('dragover');
}

function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  const dropZone = document.getElementById('dropZone');
  if (dropZone) dropZone.classList.remove('dragover');
  
  const files = e.dataTransfer.files;
  if (files.length > 0) {
    const file = files[0];
    if (file.name.endsWith('.md') || file.name.endsWith('.markdown')) {
      processFile(file);
    } else {
      showStatus('请选择 Markdown 文件 (.md 或 .markdown)', 'error');
    }
  }
}

function handleFileSelect(e) {
  const file = e.target.files[0];
  if (file) {
    processFile(file);
  }
}

// 处理文件
async function processFile(file) {
  const fileName = document.getElementById('fileName');
  const includeImages = document.getElementById('includeImages');
  const sourcePreview = document.getElementById('sourcePreview')?.querySelector('pre');
  const renderedPreview = document.getElementById('renderedPreview');
  const dropZone = document.getElementById('dropZone');
  const preview = document.getElementById('preview');
  const actions = document.getElementById('actions');
  
  if (fileName) fileName.textContent = file.name;
  
  try {
    // 读取文件内容
    const text = await readFileAsText(file);
    currentMarkdown = text;
    
    // 处理本地图片
    if (includeImages?.checked) {
      currentMarkdown = await processLocalImages(currentMarkdown, file);
    }
    
    // 解析 Markdown
    currentHtml = parseMarkdown(currentMarkdown);
    
    // 显示预览
    if (sourcePreview) sourcePreview.textContent = currentMarkdown;
    if (renderedPreview) renderedPreview.innerHTML = currentHtml;
    
    // 显示UI
    if (dropZone) dropZone.style.display = 'none';
    if (preview) preview.style.display = 'block';
    if (actions) actions.style.display = 'block';
    
    showStatus('文件加载成功', 'success');
  } catch (error) {
    console.error('Error processing file:', error);
    showStatus('文件处理失败: ' + error.message, 'error');
  }
}

// 读取文件为文本
function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

// 处理本地图片（转为base64）
async function processLocalImages(markdown, file) {
  const imgRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  const matches = [...markdown.matchAll(imgRegex)];
  
  for (const match of matches) {
    const [fullMatch, altText, imgPath] = match;
    
    // 检查是否为本地图片路径
    if (!imgPath.startsWith('http://') && !imgPath.startsWith('https://') && !imgPath.startsWith('data:')) {
      try {
        // 这里简化处理，实际需要根据相对路径读取图片
        // 由于浏览器安全限制，无法直接读取本地文件系统
        // 可以提示用户将图片一起拖入或使用在线图片
        console.warn('Local image detected:', imgPath);
        // 暂时保持原样，可以在后续版本中优化
      } catch (error) {
        console.error('Error processing image:', error);
      }
    }
  }
  
  return markdown;
}

// 解析 Markdown 为 HTML
function parseMarkdown(markdown) {
  if (typeof marked === 'undefined') {
    // 如果 marked.js 未加载，使用基础解析
    return basicMarkdownParse(markdown);
  }
  
  // 配置 marked
  marked.setOptions({
    breaks: true,
    gfm: true,
    tables: true,
    pedantic: false,
    sanitize: false,
    smartLists: true,
    smartypants: false
  });
  
  return marked.parse(markdown);
}

// 基础 Markdown 解析（备用）
function basicMarkdownParse(markdown) {
  let html = markdown;
  
  // 标题
  html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
  
  // 粗体
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');
  
  // 斜体
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/_(.+?)_/g, '<em>$1</em>');
  
  // 链接
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  
  // 图片
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />');
  
  // 代码块
  html = html.replace(/```(.*?)\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>');
  
  // 行内代码
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  
  // 换行
  html = html.replace(/\n/g, '<br>');
  
  // 段落
  html = '<p>' + html.replace(/<br><br>/g, '</p><p>') + '</p>';
  
  return html;
}

// 清除文件
function clearFile() {
  const fileInput = document.getElementById('fileInput');
  const dropZone = document.getElementById('dropZone');
  const preview = document.getElementById('preview');
  const actions = document.getElementById('actions');
  const status = document.getElementById('status');
  
  currentMarkdown = '';
  currentHtml = '';
  if (fileInput) fileInput.value = '';
  
  if (dropZone) dropZone.style.display = 'block';
  if (preview) preview.style.display = 'none';
  if (actions) actions.style.display = 'none';
  if (status) status.style.display = 'none';
}

// 插入到飞书文档
async function insertToLark() {
  const insertBtn = document.getElementById('insertBtn');
  const keepFormatting = document.getElementById('keepFormatting');
  const includeImages = document.getElementById('includeImages');
  
  try {
    if (insertBtn) insertBtn.disabled = true;
    showStatus('正在插入内容...', 'warning');
    
    // 获取当前标签页
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // 检查是否为飞书文档页面
    if (!tab.url.includes('feishu.cn') && !tab.url.includes('larksuite.com')) {
      showStatus('请在飞书文档页面使用此功能', 'error');
      if (insertBtn) insertBtn.disabled = false;
      return;
    }
    
    // 准备要插入的内容
    let contentToInsert = keepFormatting?.checked ? currentHtml : currentMarkdown;
    
    // 如果不包含图片，移除img标签
    if (!includeImages?.checked) {
      contentToInsert = contentToInsert.replace(/<img[^>]*>/g, '');
      contentToInsert = contentToInsert.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '[$1]');
    }
    
    // 尝试发送消息到 content script
    chrome.tabs.sendMessage(tab.id, {
      action: 'insertContent',
      content: contentToInsert,
      isHtml: keepFormatting?.checked || false
    }, async (response) => {
      if (insertBtn) insertBtn.disabled = false;
      
      // 如果连接失败，尝试注入脚本
      if (chrome.runtime.lastError) {
        console.log('Content script not found, injecting...', chrome.runtime.lastError.message);
        try {
          // 注入content script
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content.js']
          });
          
          // 等待脚本加载
          setTimeout(() => {
            // 重新尝试发送消息
            chrome.tabs.sendMessage(tab.id, {
              action: 'insertContent',
              content: contentToInsert,
              isHtml: keepFormatting?.checked || false
            }, (response) => {
              if (chrome.runtime.lastError) {
                showStatus('插入失败: ' + chrome.runtime.lastError.message, 'error');
                return;
              }
              
              if (response && response.success) {
                showStatus('内容已成功插入到飞书文档！', 'success');
                setTimeout(() => {
                  window.close();
                }, 2000);
              } else {
                showStatus('插入失败: ' + (response ? response.error : '未知错误'), 'error');
              }
            });
          }, 500);
          
        } catch (error) {
          console.error('Failed to inject script:', error);
          showStatus('插入失败: 无法注入脚本', 'error');
        }
        return;
      }
      
      if (response && response.success) {
        showStatus('内容已成功插入到飞书文档！', 'success');
        // 3秒后关闭弹窗
        setTimeout(() => {
          window.close();
        }, 2000);
      } else {
        showStatus('插入失败: ' + (response ? response.error : '未知错误'), 'error');
      }
    });
  } catch (error) {
    console.error('Error inserting content:', error);
    showStatus('插入失败: ' + error.message, 'error');
    if (insertBtn) insertBtn.disabled = false;
  }
}

// 显示状态消息
function showStatus(message, type) {
  const status = document.getElementById('status');
  if (!status) return;
  
  status.textContent = message;
  status.className = 'status-message ' + type;
  status.style.display = 'block';
  
  if (type === 'success' || type === 'warning') {
    setTimeout(() => {
      status.style.display = 'none';
    }, 3000);
  }
}