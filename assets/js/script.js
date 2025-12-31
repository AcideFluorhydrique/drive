// --- 主题切换逻辑 ---
const themeToggle = document.getElementById('theme-toggle');
const currentTheme = localStorage.getItem('theme');

// 初始检测：優先使用 localStorage，否則根據瀏覽器配置
if (currentTheme) {
    document.documentElement.setAttribute('data-theme', currentTheme);
} else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
}

// 监听切换按钮
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        let theme = document.documentElement.getAttribute('data-theme');
        let newTheme = theme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    });
}

// 👇 修改这里：你的 Codeberg 用户名 和 仓库名
const username = 'lanticy';
const repo = 'drive';
const branch = 'main'; // 默认分支
const exclude = ['README.md', '.github', '.git']; // 全局忽略的文件
const rootExclude = ['assets', 'index.html', 'style.css', 'script.js']; // 仅在根目录忽略的文件

// 🔐 设置访问密码（⚠️ 所有人都能看到源码，不要用重要密码）
const ACCESS_PASSWORD = '111'; // ← 修改为你想要的密码

const fileListRoot = document.getElementById('file-list');

// 文件类型图标
function getIcon(name) {
  const ext = name.split('.').pop().toLowerCase();
  
  const icons = {
    pdf: 'assets/images/PDF_file_icon.svg',
    doc: 'assets/images/docx_icon.svg',
    docx: 'assets/images/docx_icon.svg',
    
    ppt: 'assets/images/pptx_icon.svg',
    pptx: 'assets/images/pptx_icon.svg',
    
    xls: 'assets/images/xlsx_icon.svg',
    xlsx: 'assets/images/xlsx_icon.svg',

    jpg: 'assets/images/photo_32.png',
    jpeg: 'assets/images/photo_32.png',
    png: 'assets/images/photo_32.png',
    gif: 'assets/images/photo_32.png',
    svg: 'assets/images/photo_32.png',

    zip: 'assets/images/7-Zip_Icon.svg',
    rar: 'assets/images/7-Zip_Icon.svg',
    '7z': 'assets/images/7-Zip_Icon.svg',
    tar: 'assets/images/7-Zip_Icon.svg',
    gz: 'assets/images/7-Zip_Icon.svg',
    xpi: 'assets/images/7-Zip_Icon.svg',
    crx: 'assets/images/7-Zip_Icon.svg'
  };

  if (icons[ext]) {
    return `<img src="${icons[ext]}" alt="${ext}">`;
  }

  // 默认 Emoji
  // if (['zip', 'rar', '7z', 'tar', 'gz', 'xpi','crx'].includes(ext)) return '📦';
  if (['mp4', 'avi','webm', 'mov', 'mkv', 'm4a'].includes(ext)) return '🎬';
  if (['mp3', 'wav','ogg','aiff'].includes(ext)) return '🎵';
  if (['txt', 'rtf','py','cpp','c','h','js','html','css','md','ipynb','json', 'xml','sql'].includes(ext)) return '📄';

  return '💾';
}

// 生成预览链接
function getPreviewUrl(filePath) {
  const ext = filePath.split('.').pop().toLowerCase();
  // Codeberg raw link (對路徑進行編碼以處理空格等特殊字符)
  const encodedPath = filePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
  const rawUrl = `https://codeberg.org/${username}/${repo}/raw/branch/${branch}/${encodedPath}`;

  // Office 文件：使用微软预览器 (繞過 X-Frame-Options)
  // 注意：PDF 現在直接返回原始鏈接，由 openPreview 使用瀏覽器內建閱讀器
  if (['ppt', 'pptx', 'doc', 'docx', 'xls', 'xlsx'].includes(ext)) {
    return `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(rawUrl)}`;

    // return `https://docs.google.com/viewer?url=${encodeURIComponent(rawUrl)}&embedded=true`;

  }
  // 图片、音视频、PDF：直接返回原始链接
  else {
    return filePath;
  }
}

// API 获取数据
async function fetchRepoContents(path = '') {
    const url = `https://codeberg.org/api/v1/repos/${username}/${repo}/contents/${path}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    return await res.json();
}

// 递归渲染节点
function createTreeNode(item, parentPath) {
    const li = document.createElement('li');
    li.className = 'tree-node';
    
    // Codeberg/Gitea API returns 'path' field which is full relative path from repo root.
    const itemPath = item.path || (parentPath ? `${parentPath}/${item.name}` : item.name);

    if (item.type === 'dir') {
        // --- 文件夹渲染 ---
        
        // 头部（图标+名称）
        const div = document.createElement('div');
        div.className = 'node-content folder-header';
        div.innerHTML = `
            <span class="folder-arrow">▶</span>
            <span class="icon">📁</span>
            <span class="name">${item.name}</span>
        `;

        // 子容器
        const ul = document.createElement('ul');
        ul.className = 'children-container';
        
        let isLoaded = false;

        // 点击事件：展开/收起
        div.addEventListener('click', async (e) => {
            e.stopPropagation();
            const isExpanded = li.classList.contains('expanded');
            
            if (isExpanded) {
                // 收起
                li.classList.remove('expanded');
            } else {
                // 展开
                li.classList.add('expanded');
                
                // 如果未加载，則獲取數據
                if (!isLoaded) {
                    ul.innerHTML = '<li class="loading-text">⏳ 加载中...</li>';
                    try {
                        const children = await fetchRepoContents(itemPath);
                        ul.innerHTML = ''; // 清空 loading
                        
                        if (children.length === 0) {
                            ul.innerHTML = '<li class="loading-text">（空文件夹）</li>';
                        } else {
                            // 排序：文件夹在前
                            children.sort((a, b) => {
                                if (a.type === b.type) return a.name.localeCompare(b.name);
                                return a.type === 'dir' ? -1 : 1;
                            });
                            
                            children.forEach(child => {
                                if (!exclude.includes(child.name)) {
                                    ul.appendChild(createTreeNode(child, itemPath));
                                }
                            });
                        }
                        isLoaded = true;
                    } catch (err) {
                        ul.innerHTML = '<li class="error-text">❌ 加载失败</li>';
                        console.error(err);
                    }
                }
            }
        });

        li.appendChild(div);
        li.appendChild(ul);

    } else {
        // --- 文件渲染 ---
        const previewUrl = getPreviewUrl(itemPath);
        const ext = item.name.split('.').pop().toLowerCase();
        
        let actionText = '';
        let actionColor = '#2ecc71';
        
        if (['pdf', 'pptx', 'ppt', 'docx', 'xlsx'].includes(ext)) {
            actionText = '【预览】';
        } else if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) {
            actionText = '【查看】';
        } else {
            actionText = '【下载】';
            actionColor = '#3498db';
        }

        const div = document.createElement('div');
        div.className = 'node-content';
        
        div.innerHTML = `
            <span class="folder-arrow" style="opacity:0"></span> <!-- 占位对齐 -->
            <a href="#" class="file-link" onclick="openPreview('${previewUrl}', '${item.name}'); return false;">
                <span class="icon">${getIcon(item.name)}</span>
                <span class="name">${item.name}</span>
                <span class="size">(${(item.size / 1024).toFixed(1)} KB)</span>
                <span class="action-text" style="color: ${actionColor};">${actionText}</span>
            </a>
        `;
        
        li.appendChild(div);
    }
    
    return li;
}

// 加载根目录
async function loadRoot() {
    try {
        const items = await fetchRepoContents('');
        fileListRoot.innerHTML = ''; // 清空初始 loading
        
        // 排序
        items.sort((a, b) => {
            if (a.type === b.type) return a.name.localeCompare(b.name);
            return a.type === 'dir' ? -1 : 1;
        });

        items.forEach(item => {
            if (!exclude.includes(item.name) && !rootExclude.includes(item.name)) {
                fileListRoot.appendChild(createTreeNode(item, ''));
            }
        });
        
        if (fileListRoot.children.length === 0) {
             fileListRoot.innerHTML = '<li class="loading-text">仓库是空的</li>';
        }

    } catch (err) {
        fileListRoot.innerHTML = `<li class="error-text">❌ 加载根目录失败: ${err.message}</li>`;
        console.error('Main Load Error:', err);
    }
}

// 打开预览弹窗
function openPreview(url, filename) {
  const modal = document.getElementById('preview-modal');
  const container = document.getElementById('preview-content');
  const closeBtn = document.querySelector('.close-btn');
  const ext = filename.split('.').pop().toLowerCase();

  container.innerHTML = ''; // 清空舊內容
  
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
    // 圖片：使用 img 標籤 (不受 X-Frame-Options 限制)
    const img = document.createElement('img');
    img.src = url;
    img.style.maxWidth = '100%';
    img.style.maxHeight = '100%';
    img.style.objectFit = 'contain';
    container.appendChild(img);
  } else if (['mp4', 'webm', 'ogg'].includes(ext)) {
    // 視頻：使用 video 標籤
    const video = document.createElement('video');
    video.src = url;
    video.controls = true;
    video.style.maxWidth = '100%';
    video.style.maxHeight = '100%';
    container.appendChild(video);
  } else if (ext === 'pdf') {
    // PDF：使用 iframe 觸發瀏覽器內建閱讀器
    const iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';

    // 添加一個“在新窗口打開”的鏈接，以防 iframe 被攔截或用戶需要全屏
    const linkDiv = document.createElement('div');
    linkDiv.style.position = 'absolute';
    linkDiv.style.bottom = '10px';
    linkDiv.style.right = '20px';
    linkDiv.style.zIndex = '10001';
    linkDiv.innerHTML = `<a href="${url}" target="_blank" style="color: white; text-decoration: underline; font-size: 14px; background: rgba(0,0,0,0.5); padding: 5px 10px; border-radius: 4px;">在新窗口打開</a>`;
    
    container.appendChild(iframe);
    modal.appendChild(linkDiv);
  } else {
    // Office 等：使用 iframe (透過第三方預覽器)
    const iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';
    container.appendChild(iframe);
  }

  modal.style.display = 'flex';

  const closeModal = () => {
    container.innerHTML = ''; // 停止加載
    modal.style.display = 'none';
    // 移除可能存在的額外按鈕
    const extraLink = modal.querySelector('div[style*="z-index: 10001"]');
    if (extraLink) extraLink.remove();
  };

  closeBtn.onclick = closeModal;
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };
}

// 启动逻辑
window.onload = () => {
  const password = prompt("请输入访问密码：", "");
  if (password === null) {
    document.body.innerHTML = "<h1 style='text-align:center;color:#e74c3c;margin-top:100px;'>访问被取消</h1>";
    return;
  }
  if (password !== ACCESS_PASSWORD) {
    document.body.innerHTML = "<h1 style='text-align:center;color:#e74c3c;margin-top:100px;'>❌ 访问被拒绝：密码错误</h1>";
    return;
  }
  
  document.getElementById('update-time').textContent = new Date().toLocaleString();
  loadRoot();
};
