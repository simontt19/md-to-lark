// Background Service Worker
console.log('MD to Lark Doc Extension - Background service worker started');

// 安装事件
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('Extension installed');
    // 首次安装时的初始化
    chrome.storage.local.set({
      installDate: new Date().toISOString(),
      version: chrome.runtime.getManifest().version
    });
  } else if (details.reason === 'update') {
    console.log('Extension updated');
    // 更新后的处理
    const previousVersion = details.previousVersion;
    const currentVersion = chrome.runtime.getManifest().version;
    console.log(`Updated from ${previousVersion} to ${currentVersion}`);
  }
});

// 监听来自content script的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'log') {
    // 用于调试的日志记录
    console.log('Log from content script:', request.message, sender.tab?.url);
    sendResponse({ received: true });
  } else if (request.action === 'getTabInfo') {
    // 获取当前标签页信息
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      sendResponse({ tab: tabs[0] });
    });
    return true; // 保持消息通道打开
  }
});

// 监听标签页更新
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // 当飞书文档页面加载完成时
  if (changeInfo.status === 'complete' && 
      (tab.url?.includes('feishu.cn/docx') || 
       tab.url?.includes('feishu.cn/docs') ||
       tab.url?.includes('larksuite.com/docx') ||
       tab.url?.includes('larksuite.com/docs'))) {
    
    // 可以在这里执行一些初始化操作
    console.log('Feishu/Lark document page loaded:', tab.url);
    
    // 检查content script是否已注入
    chrome.tabs.sendMessage(tabId, { action: 'ping' }, (response) => {
      if (chrome.runtime.lastError) {
        // Content script未响应，可能需要重新注入
        console.log('Content script not responding, may need re-injection');
        // 注意：Manifest V3中，content scripts会自动注入，通常不需要手动处理
      } else {
        console.log('Content script is active');
      }
    });
  }
});

// 处理扩展图标点击（如果没有popup）
// 注意：因为我们已经设置了popup，这个事件不会触发
chrome.action.onClicked.addListener((tab) => {
  console.log('Extension icon clicked');
});

// 监听存储变化
chrome.storage.onChanged.addListener((changes, namespace) => {
  for (let [key, { oldValue, newValue }] of Object.entries(changes)) {
    console.log(`Storage key "${key}" in namespace "${namespace}" changed:`,
                `Old value:`, oldValue,
                `New value:`, newValue);
  }
});

// 处理扩展卸载
chrome.runtime.setUninstallURL('https://example.com/uninstall-survey', () => {
  if (chrome.runtime.lastError) {
    console.error('Error setting uninstall URL:', chrome.runtime.lastError);
  }
});

// 定期清理存储（可选）
function cleanupStorage() {
  chrome.storage.local.get(null, (items) => {
    const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
    const keysToRemove = [];
    
    for (const [key, value] of Object.entries(items)) {
      // 清理超过一周的临时数据
      if (key.startsWith('temp_') && value.timestamp && value.timestamp < oneWeekAgo) {
        keysToRemove.push(key);
      }
    }
    
    if (keysToRemove.length > 0) {
      chrome.storage.local.remove(keysToRemove, () => {
        console.log('Cleaned up old storage items:', keysToRemove);
      });
    }
  });
}

// 每天清理一次存储
chrome.alarms.create('cleanupStorage', { periodInMinutes: 1440 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'cleanupStorage') {
    cleanupStorage();
  }
});

// 处理错误
self.addEventListener('error', (event) => {
  console.error('Background script error:', event.error);
});

self.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
});

// 辅助函数：检查URL是否为飞书文档
function isLarkDocument(url) {
  if (!url) return false;
  return url.includes('feishu.cn/docx') || 
         url.includes('feishu.cn/docs') ||
         url.includes('larksuite.com/docx') ||
         url.includes('larksuite.com/docs');
}

// 辅助函数：获取当前活动的飞书文档标签
async function getActiveLarkTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const larkTab = tabs.find(tab => isLarkDocument(tab.url));
  return larkTab || null;
}

// 导出供其他脚本使用
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    isLarkDocument,
    getActiveLarkTab
  };
}