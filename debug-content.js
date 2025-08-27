// 调试版本的Content Script
console.log('🔧 DEBUG: Content script loaded');
console.log('🔧 DEBUG: URL:', window.location.href);
console.log('🔧 DEBUG: Title:', document.title);

// 立即检查编辑器
setTimeout(() => {
  console.log('🔧 DEBUG: Checking for editors...');
  const allContentEditable = document.querySelectorAll('[contenteditable="true"]');
  console.log('🔧 DEBUG: Found contenteditable elements:', allContentEditable.length);
  
  allContentEditable.forEach((el, index) => {
    console.log(`🔧 DEBUG: Element ${index}:`, {
      tagName: el.tagName,
      className: el.className,
      id: el.id,
      visible: isElementVisible(el),
      text: el.textContent.substring(0, 50)
    });
  });
}, 2000);

// 监听消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('🔧 DEBUG: Received message:', request);
  
  if (request.action === 'insertContent') {
    console.log('🔧 DEBUG: Attempting to insert content');
    
    // 简单测试：直接查找第一个可编辑元素
    const editor = document.querySelector('[contenteditable="true"]');
    if (editor) {
      console.log('🔧 DEBUG: Found editor:', editor);
      try {
        // 简单插入测试
        editor.focus();
        
        if (request.isHtml) {
          editor.innerHTML += request.content;
        } else {
          editor.textContent += request.content;
        }
        
        console.log('🔧 DEBUG: Content inserted successfully');
        sendResponse({ success: true });
      } catch (error) {
        console.error('🔧 DEBUG: Insert failed:', error);
        sendResponse({ success: false, error: error.message });
      }
    } else {
      console.error('🔧 DEBUG: No editor found');
      sendResponse({ success: false, error: 'No editor found' });
    }
  }
  
  return true;
});

// 辅助函数
function isElementVisible(el) {
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  return rect.width > 0 && 
         rect.height > 0 && 
         style.display !== 'none' && 
         style.visibility !== 'hidden';
}

// 导出调试信息
window.debugMDLark = {
  findAllEditors: () => {
    return Array.from(document.querySelectorAll('[contenteditable="true"]')).map(el => ({
      element: el,
      tagName: el.tagName,
      className: el.className,
      id: el.id,
      visible: isElementVisible(el)
    }));
  }
};