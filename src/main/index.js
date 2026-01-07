import { app, shell, BrowserWindow, ipcMain,session } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import express from 'express'
const { URL } = require('url');

const BASE_URL = 'http://localhost'; // Placeholder base URL

function getPathFromUrl(urlString) {
  // 创建 URL 对象，如果 urlString 是相对路径，则使用 BASE_URL
  const urlObject = new URL(urlString, BASE_URL);
  // 返回路径部分和查询字符串部分
  return urlObject.pathname + urlObject.search;
}

function getLastPathSegment(urlString) {
  const urlObject = new URL(urlString, BASE_URL);
  const pathname = urlObject.pathname;
  const segments = pathname.split('/').filter(segment => segment !== '');
  return segments.length > 0 ? segments[segments.length - 1] : '';
}

let expressApp;
let httpServer;
let transactionIdList = []
let hasLoad

function getRandomTransactionByUrl(url) {
  // 根据给定的 url 筛选出匹配的 transactionIdList
  const matchedTransactions = transactionIdList
      .filter(item => getLastPathSegment(item.url) === getLastPathSegment(url))
      .sort((a, b) => b.time - a.time); // 按时间倒序排列
      console.log('matchedTransactions',matchedTransactions);

  // 如果匹配的数据少于3条，直接随机选一条
  if (matchedTransactions.length > 0 && matchedTransactions.length < 3) {
      return matchedTransactions[Math.floor(Math.random() * matchedTransactions.length)];
  }

  // 如果匹配到3条或更多，取最新的前3条
  if (matchedTransactions.length >= 3) {
      const topThreeTransactions = matchedTransactions.slice(0, 3);
      return topThreeTransactions[Math.floor(Math.random() * topThreeTransactions.length)];
  }

  // 如果没有匹配的 url，则从整个列表中随机选时间在前三的
  const topTransactions = transactionIdList
      .sort((a, b) => b.time - a.time)
      .slice(0, 3); // 取时间最新的前三条

  return topTransactions[Math.floor(Math.random() * topTransactions.length)];
}

function createExpressApp() {
    expressApp = express();
    expressApp.use(express.json());

    expressApp.post('/getTid', (req, res) => {
      if (!req.body) {
        res.json({
        success: false,
        msg: '请求参数缺少'
      })
    }
    const {path} = req.body
    if ( !path) {
      res.json({
        success: false,
        msg: '请求参数缺少'
      })
    }
    // 查找对应的 transactionId
    try {
      const t = getRandomTransactionByUrl(path)
      
  
          res.json({
              success: true,
              data: t
          });
    } catch (error) {
      res.json({
        success: false,
        msg: error.message
      })
      
    }
    });
}

// 清除所有 WebView 存储数据
async function clearWebViewData() {
  const sessionData = session.defaultSession;

  // 清除 Cookie
  const cookies = await sessionData.cookies.get({});
  for (const cookie of cookies) {
      await sessionData.cookies.remove(cookie.url, cookie.name);
  }

  // 清除缓存
  await sessionData.clearCache();

  // 清除存储数据
  await sessionData.clearStorageData();

  console.log('WebView data cleared: cookies, cache, storage');
}


function createWindow() {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 360,
    height: 300,
    show: true,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      webviewTag: true,
      webSecurity: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    console.log('ready-to-show');
    //mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

   // 拦截请求
   const webContents = mainWindow.webContents;

   // 使用 session 来拦截请求
   session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
       const xClientTransactionId = details.requestHeaders['x-client-transaction-id'];

          if (xClientTransactionId) {
              
              const obj = {
                transactionId: xClientTransactionId,
                url: getPathFromUrl(details.url),
                time: new Date().getTime()
          }
          console.log(obj);
           // 在这里保存 x-client-transaction-id，比如存储到文件或数据库
           if (!hasLoad) {
            mainWindow.webContents.send('load-success')
            hasLoad = true

            
           }
           transactionIdList.push(obj)
       }

       // 继续请求
       callback({ requestHeaders: details.requestHeaders });
   });

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    //mainWindow.webContents.openDevTools({mode:'detach'})
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  createExpressApp()

// IPC 处理器：处理启动服务器请求
ipcMain.handle('start-server', async (event, port) => {
  return new Promise((resolve, reject) => {
      if (httpServer) {
          return reject(new Error('Server is already running'));
      }

      httpServer = expressApp.listen(port, (err) => {
          if (err) {
              reject(err);
          } else {
              console.log(`HTTP server running on port ${port}`);
              resolve();
          }
      });
  });
});

// IPC 处理器：处理停止服务器请求
ipcMain.on('stop-server', () => {
  if (httpServer) {
      httpServer.close(() => {
          console.log('HTTP server stopped');
          httpServer = null; // 重置服务器
      });
  }
});
ipcMain.on('clear-data',() => {
  clearWebViewData()
})


  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})



// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app"s specific main process
// code. You can also put them in separate files and require them here.
