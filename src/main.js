const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const express = require('express');
const cors = require('cors');
const fs = require('fs-extra');

let mainWindow;
let server;
let libraryPath = '';
let userPreferences = {};

// Express server for network access
function startServer() {
  server = express();
  server.use(cors());
  server.use(express.static(path.join(__dirname, 'renderer')));
  
  // API endpoint to get books
  server.get('/api/books', async (req, res) => {
    try {
      if (!libraryPath) {
        return res.json({ books: [] });
      }
      const books = await scanForBooks(libraryPath);
      res.json({ books });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Note: Download functionality has been removed for security
  // Books can only be browsed and read within the application

  const port = 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

// Test network connectivity
async function testNetworkPath(networkPath) {
  try {
    // Try to access the directory
    await fs.access(networkPath, fs.constants.R_OK);
    console.log(`Network path accessible: ${networkPath}`);
    return true;
  } catch (error) {
    console.log(`Network path not accessible: ${networkPath}`);
    console.log(`Error: ${error.message}`);
    return false;
  }
}

// Scan for books in the specified directory
async function scanForBooks(directory, includeSubfolders = false) {
  const books = [];
  const supportedExtensions = ['.pdf', '.docx', '.epub'];
  
  try {
    // Test if directory is accessible
    if (!(await testNetworkPath(directory))) {
      throw new Error(`Cannot access directory: ${directory}`);
    }
    
    await scanDirectory(directory, books, supportedExtensions, includeSubfolders, directory);
    
  } catch (error) {
    console.error('Error scanning for books:', error);
    throw error; // Re-throw to handle in calling function
  }
  
  return books;
}

// Recursive function to scan directories
async function scanDirectory(currentDir, books, supportedExtensions, includeSubfolders, rootDir, depth = 0) {
  try {
    // Prevent infinite recursion
    if (depth > 10) {
      if (depth === 1) { // Only log at first level to reduce spam
        console.warn(`Maximum depth reached for directory: ${currentDir}`);
      }
      return;
    }
    
    const files = await fs.readdir(currentDir);
    
    for (const file of files) {
      const filePath = path.join(currentDir, file);
      try {
        const stats = await fs.stat(filePath);
        
        if (stats.isFile()) {
          const ext = path.extname(file).toLowerCase();
          if (supportedExtensions.includes(ext)) {
            // Calculate relative folder path for display
            const relativeFolderPath = currentDir === rootDir ? '' : path.relative(rootDir, currentDir);
            
            books.push({
              filename: file,
              path: filePath,
              extension: ext,
              size: stats.size,
              modified: stats.mtime,
              title: path.parse(file).name,
              folder: relativeFolderPath
            });
          }
        } else if (stats.isDirectory() && includeSubfolders) {
          // Skip hidden directories and system directories
          if (!file.startsWith('.') && !file.startsWith('$') && !file.startsWith('~')) {
            await scanDirectory(filePath, books, supportedExtensions, includeSubfolders, rootDir, depth + 1);
          }
        }
      } catch (fileError) {
        // Only log errors at root level to reduce spam
        if (depth === 0) {
          console.log(`Error reading file ${file}:`, fileError.message);
        }
        // Continue with other files
      }
    }
  } catch (dirError) {
    // Only log errors at root level to reduce spam
    if (depth === 0) {
      console.error(`Error scanning directory ${currentDir}:`, dirError);
    }
    // Continue with parent directory scanning
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    // icon: path.join(__dirname, 'assets', 'logo.png'),
    title: 'BookTheque - Digital Library Manager',
    show: false
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // Show window when ready and maximize
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  loadUserPreferences();
  createWindow();
  startServer();
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Load user preferences
function loadUserPreferences() {
  try {
    const userDataPath = path.join(app.getPath('userData'), 'preferences.json');
    if (fs.existsSync(userDataPath)) {
      const data = fs.readFileSync(userDataPath, 'utf8');
      userPreferences = JSON.parse(data);
      if (userPreferences.libraryPath) {
        libraryPath = userPreferences.libraryPath;
      }
    }
  } catch (error) {
    console.error('Error loading preferences:', error);
  }
}

// Save user preferences
function saveUserPreferences() {
  try {
    const userDataPath = path.join(app.getPath('userData'), 'preferences.json');
    const data = JSON.stringify(userPreferences, null, 2);
    fs.writeFileSync(userDataPath, data);
  } catch (error) {
    console.error('Error saving preferences:', error);
  }
}

// IPC handlers
ipcMain.handle('select-library-folder', async () => {
  try {
    // Open folder selection dialog
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: 'Select Library Folder'
    });
    
    if (!result.canceled && result.filePaths.length > 0) {
      const selectedPath = result.filePaths[0];
      
      // Test if directory is accessible
      if (await testNetworkPath(selectedPath)) {
        const books = await scanForBooks(selectedPath);
        if (books.length > 0) {
          libraryPath = selectedPath;
          userPreferences.libraryPath = selectedPath;
          saveUserPreferences();
          
          return { path: libraryPath, books };
        } else {
          throw new Error('No supported books found in the selected folder');
        }
      } else {
        throw new Error('Cannot access the selected folder');
      }
    }
    
    return null;
  } catch (error) {
    console.error('Error selecting library folder:', error);
    throw error;
  }
});

ipcMain.handle('get-books', async () => {
  if (!libraryPath) return [];
  // Default to false for initial scan (no subfolders)
  return await scanForBooks(libraryPath, false);
});

// Rescan library with options
ipcMain.handle('rescan-library', async (event, includeSubfolders = false) => {
  try {
    if (!libraryPath) {
      throw new Error('No library path set');
    }
    
    const books = await scanForBooks(libraryPath, includeSubfolders);
    
    return {
      path: libraryPath,
      books: books
    };
  } catch (error) {
    console.error('Error rescanning library:', error);
    throw error;
  }
});

ipcMain.handle('get-library-path', () => {
  return libraryPath;
});

ipcMain.handle('get-network-url', () => {
  const os = require('os');
  const interfaces = os.networkInterfaces();
  let localIP = '127.0.0.1';
  
  for (const name of Object.keys(interfaces)) {
    for (const interface of interfaces[name]) {
      if (interface.family === 'IPv4' && !interface.internal) {
        localIP = interface.address;
        break;
      }
    }
  }
  
  return `http://${localIP}:3000`;
});

// Debug network connectivity
ipcMain.handle('test-network-connectivity', async () => {
  const results = [];
  const possiblePaths = [
    '\\\\Ivodentserver\\d',
    '\\\\Ivodentserver\\d\\',
    '\\\\Ivodentserver\\d$',
    '\\\\Ivodentserver\\d$\\'
  ];
  
  for (const path of possiblePaths) {
    const isAccessible = await testNetworkPath(path);
    results.push({ path, accessible: isAccessible });
  }
  
  return results;
});

// Handle file reading as ArrayBuffer (for DOCX)
ipcMain.handle('read-file-as-array-buffer', async (event, filePath) => {
  try {
    const buffer = await fs.readFile(filePath);
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  } catch (error) {
    console.error('Error reading file as ArrayBuffer:', error);
    throw error;
  }
});
