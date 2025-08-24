const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectLibraryFolder: () => ipcRenderer.invoke('select-library-folder'),
  getBooks: () => ipcRenderer.invoke('get-books'),
  getLibraryPath: () => ipcRenderer.invoke('get-library-path'),
  getNetworkUrl: () => ipcRenderer.invoke('get-network-url'),
  testNetworkConnectivity: () => ipcRenderer.invoke('test-network-connectivity'),
  rescanLibrary: (includeSubfolders) => ipcRenderer.invoke('rescan-library', includeSubfolders),
  
  // Book reading functions
  readBook: (bookPath) => ipcRenderer.invoke('read-book', bookPath),
  readFileAsArrayBuffer: (filePath) => ipcRenderer.invoke('read-file-as-array-buffer', filePath),
  
  // Utility functions
  formatFileSize: (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  },
  
  formatDate: (date) => {
    return new Date(date).toLocaleDateString();
  }
});
