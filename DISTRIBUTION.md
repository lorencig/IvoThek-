# 📚 IvoTekë Distribution Guide

## 🎯 Distribution Options

### **Option 1: Portable Executable (Recommended for Network PCs)**
- **File**: `IvoTekë-Portable.exe`
- **Size**: ~100-200MB
- **Pros**: No installation, easy distribution, works on any PC
- **Cons**: Larger file size, no auto-updates
- **Best for**: Network environments, shared computers, quick deployment

### **Option 2: Installer Package**
- **File**: `IvoTekë Setup.exe`
- **Size**: ~50-100MB
- **Pros**: Smaller download, professional installation, auto-updates possible
- **Cons**: Requires admin rights, network restrictions
- **Best for**: Individual users, managed environments

## 🚀 Building the Software

### **Install Dependencies**
```bash
npm install
```

### **Build Commands**

#### **Build Portable Version Only**
```bash
npm run build:portable
```

#### **Build Installer Only**
```bash
npm run build:installer
```

#### **Build Both Versions**
```bash
npm run build:all
```

#### **Clean Build Directory**
```bash
npm run clean
```

## 📁 Output Files

After building, you'll find the files in the `dist` folder:

```
dist/
├── IvoTekë-Portable.exe          # Portable version
├── IvoTekë Setup.exe             # Installer version
└── win-unpacked/                 # Unpacked files (for testing)
```

## 🌐 Network Distribution Strategies

### **Strategy 1: Shared Network Folder**
1. Place `IvoTekë-Portable.exe` in a shared network folder
2. Users copy the file to their local PC
3. Run directly from any location

### **Strategy 2: USB Drive Distribution**
1. Copy `IvoTekë-Portable.exe` to USB drive
2. Share with network users
3. Users copy to their PC and run

### **Strategy 3: Email Distribution**
1. Send `IvoTekë-Portable.exe` via email
2. Users download and run
3. No installation required

## 🔧 Configuration for Network Use

### **Library Path Setup**
The app is configured to use: `\\Ivodentserver\d`

### **Network Requirements**
- Windows network sharing enabled
- Proper permissions on the shared folder
- Network discovery enabled

## 📋 User Instructions

### **For Portable Version:**
1. Download `IvoTekë-Portable.exe`
2. Place in any folder on your PC
3. Double-click to run
4. No installation required

### **For Installer Version:**
1. Download `IvoTekë Setup.exe`
2. Run as administrator
3. Follow installation wizard
4. Use start menu or desktop shortcut

## 🚨 Important Notes

### **Security Considerations**
- Portable version doesn't modify system files
- Installer version requires admin rights
- Both versions create local data files for user preferences

### **Performance**
- Portable version loads slightly slower on first run
- Installer version integrates better with Windows
- Both versions have identical functionality

### **Updates**
- Manual distribution required for both versions
- Consider creating a simple update checker
- Version information displayed in app

## 🎉 Distribution Checklist

- [ ] Test both versions thoroughly
- [ ] Verify network path configuration
- [ ] Create user documentation
- [ ] Test on different Windows versions
- [ ] Verify all features work correctly
- [ ] Package with logo and branding
- [ ] Create distribution folder structure

## 📞 Support

For distribution issues or questions:
1. Check the build logs in `dist` folder
2. Verify all dependencies are installed
3. Test on clean Windows installation
4. Check network permissions and sharing settings
