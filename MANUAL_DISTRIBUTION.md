# 📦 Manual Distribution Guide

## 🚨 Build Tool Issues

The automated build tools (`electron-builder` and `electron-packager`) are experiencing permission issues on Windows. Here's how to distribute the app manually:

## 📁 Manual Distribution Method

### **Step 1: Create Distribution Package**

1. **Copy the entire project folder** to a USB drive or network location
2. **Include these essential files**:
   ```
   IvoTekë/
   ├── src/                    # Source code
   ├── node_modules/           # Dependencies
   ├── package.json            # Project configuration
   ├── NETWORK_TROUBLESHOOTING.md  # Network help
   └── MANUAL_DISTRIBUTION.md  # This guide
   ```

### **Step 2: Install on Target PC**

1. **Copy the folder** to the target PC (e.g., `C:\IvoTekë\`)
2. **Open Command Prompt** as Administrator
3. **Navigate to the folder**:
   ```cmd
   cd C:\IvoTekë
   ```
4. **Install dependencies**:
   ```cmd
   npm install
   ```
5. **Run the app**:
   ```cmd
   npm start
   ```

### **Step 3: Create Desktop Shortcut**

1. **Right-click on desktop** → New → Shortcut
2. **Browse to the folder** and select `npm.cmd`
3. **Add arguments**: `start`
4. **Name it**: "IvoTekë"
5. **Change icon** to use `src/assets/logo.png`

## 🔧 Alternative: Simple Executable

### **Method 1: Use Existing Build**

If you have the `dist/IvoTekë-win32-x64` folder from a previous build:

1. **Copy the entire folder** to target PC
2. **Run** `IvoTekë.exe` directly
3. **No installation needed**

### **Method 2: Create ZIP Package**

1. **Zip the source folder**:
   ```cmd
   powershell Compress-Archive -Path "src" -DestinationPath "IvoTekë-Source.zip"
   ```
2. **Include installation instructions** in the ZIP
3. **Users extract and run** `npm install` then `npm start`

## 🌐 Network Distribution

### **Shared Network Folder**
1. **Place the entire project** in a shared network folder
2. **Users copy the folder** to their local PC
3. **Follow installation steps** above

### **USB Distribution**
1. **Copy project to USB drive**
2. **Share with network users**
3. **Each user copies to their PC**

## 📋 User Instructions

### **For End Users:**

1. **Download** the IvoTekë folder
2. **Extract** to any location (e.g., `C:\IvoTekë\`)
3. **Open Command Prompt** in that folder
4. **Run**: `npm install` (first time only)
5. **Run**: `npm start` (every time you want to use the app)

### **Troubleshooting:**
- **If "npm not found"**: Install Node.js from https://nodejs.org/
- **If "permission denied"**: Run Command Prompt as Administrator
- **If "0 books found"**: Use the "Test Network" button and follow the troubleshooting guide

## 🎯 Advantages of Manual Distribution

- **No build tool issues**
- **Works on all Windows versions**
- **Easy to customize** before distribution
- **Smaller file size** (no bundled Electron)
- **Faster updates** (just replace source files)

## 🚨 Disadvantages

- **Requires Node.js** on target PCs
- **More complex setup** for end users
- **Not a single executable**

## 🔄 Future Improvements

Once the build issues are resolved, you can:

1. **Use the automated build tools** to create proper executables
2. **Create installers** for easier distribution
3. **Set up auto-updates** for better user experience

## 📞 Support

For distribution issues:
1. **Check the troubleshooting guide** first
2. **Verify Node.js is installed** on target PCs
3. **Test network connectivity** using the built-in tools
4. **Check Windows permissions** and network settings

## 💡 Pro Tips

- **Test the manual installation** on a clean PC first
- **Create a simple batch file** to run the app:
  ```batch
  @echo off
  cd /d "%~dp0"
  npm start
  ```
- **Include the troubleshooting guide** with every distribution
- **Test network connectivity** before distributing to users
