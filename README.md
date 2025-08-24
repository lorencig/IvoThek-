# BookTheque 📚

A modern, cross-platform digital library for the desktop era

Managing digital books today often means juggling different apps, one for PDFs, another for EPUBs, and yet another for DOCX files, each with inconsistent reading experiences, limited customization, and poor accessibility options. BookTheque solves this problem by bringing all your digital books into a single, professional-grade desktop application.

With support for multiple formats, advanced customization, accessibility-first design, and seamless library organization (including network-mounted directories), BookTheque provides a unified, distraction-free, and highly customizable reading environment. Unlike fragmented commercial solutions, it is open-source, cross-platform, and privacy-friendly—your library and data stay local, secure, and fully under your control.

This project was developed as part of the Digitalization Project at Ivodent Academy (Albania) and is being released as open-source software on GitHub.

## ✨ Complete Feature Set

### 📖 Multi-Format Book Support
- **EPUB Reader**: Full-featured reader powered by EPUB.js
- **PDF Viewer**: Smooth navigation and search with PDF.js
- **DOCX Reader**: Microsoft Word support via Mammoth.js
- **Binary File Handling**: Detect and handle corrupted files
- **Network File Support**: Access books on network-mounted libraries

### 🎨 Advanced Reading Experience
- **Typography & Layout**: Multiple font families, adjustable size (50–200%), line height, and margins
- **Accessibility**: Includes OpenDyslexic font and screen reader support
- **Themes**: Light/dark mode with customizable color schemes (CSS variable-based)
- **Reading Progress**: Auto-save progress with visual progress bars and percentages
- **Bookmarks & Notes**: Personal annotations for deeper study

### 🧭 Navigation & Controls
- Hierarchical Table of Contents with clickable navigation
- Chapter & Page Controls with CFI-based location tracking
- **Keyboard Shortcuts**:
  - Arrows: Page navigation
  - Home/End: Chapter navigation
  - F: Search focus
  - B: Bookmarks | N: Notes | T: TOC | F11: Fullscreen

### 🔍 Search & Discovery
- Full-text search across entire book content
- Context-aware results with excerpts
- Library-wide search by title, format, or metadata
- Smart filters (type, size, date)
- Search history for quick access

### 📚 Library Management
- **Automated Scanning**: Detects supported formats in chosen folders
- **Metadata Extraction**: Title, author, format, and size detection
- **Network Support**: Handles network-mounted directories
- **Recursive Scanning**: Subfolder support and auto-rescanning

### 🛡 Security & Privacy
- **Local-first**: All data stays on your device
- **Offline Ready**: Works fully without internet
- **No Telemetry**: No tracking or data collection

### 🌐 Network & Connectivity
- Automatic network path testing
- Support for multiple path formats
- Fallback mechanisms for unstable connections
- Local IP detection for smooth access

### 📱 Accessibility & UI
- OpenDyslexic font for dyslexic readers
- High-contrast themes for reduced eye strain
- Keyboard navigation and large font scaling (up to 200%)
- Responsive, modern interface with clear progress visualization

## 🚀 Getting Started

### Prerequisites
- Node.js 16+
- npm or yarn package manager

### Quick Start
```bash
# Clone the repository
git clone https://github.com/yourusername/BookTheque.git
cd BookTheque

# Install dependencies
npm install

# Start the application
npm start
```

### Build for Distribution
```bash
npm run build:portable   # Portable Windows build
npm run build:installer  # Windows installer
npm run build:all        # Cross-platform build
```

## 📂 Project Structure
```
BookTheque/
├── src/
│   ├── main.js           # Electron main process
│   ├── renderer.js       # UI and logic
│   ├── epub-reader.js    # EPUB reader module
│   ├── preload.js        # Preload scripts
│   ├── styles.css        # UI styling
│   └── assets/           # Images and icons
├── package.json          # Dependencies and scripts
├── README.md             # Documentation
└── Start-BookTheque.bat  # Windows startup script
```

## 🎯 How to Use

1. **Launch BookTheque**
2. **Select your library folder**
3. **The app automatically scans and organizes your books**
4. **Start reading with bookmarks, notes, and custom preferences**

### Supported Formats:
- **EPUB** → Full-featured reader with theming, progress, and annotations
- **PDF** → Searchable, navigable, zoom-ready PDF.js viewer
- **DOCX** → Formatting-preserved Word documents

## 🛠 Development Notes

### Technology Stack
- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Desktop Framework**: Electron (28+)
- **File Processing**: EPUB.js, PDF.js, Mammoth.js
- **Build Tools**: Webpack, Electron Builder

### Example Components

#### EPUB Reader (epub-reader.js)
- Customizable rendering with themes
- Progress tracking and bookmarks
- Binary file reading with CDN fallbacks

#### Main Process (main.js)
- File system and network operations
- Electron window and IPC management

#### Renderer (renderer.js)
- Library scanning and organization
- Format detection and error handling

## 🐛 Troubleshooting

### Common Issues
- **EPUB not loading** → Check for file corruption (app auto-detects ZIP errors)
- **Network path not working** → Verify sharing permissions; test with built-in connectivity tool
- **Font not displaying** → OpenDyslexic loads automatically with fallback

### Debug Mode
Run with enhanced logging:
```bash
npm run dev
```

## 🤝 Contributing

Contributions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-feature`)
3. Commit and push changes
4. Open a Pull Request

### Guidelines:
- Follow existing style and structure
- Add robust error handling
- Test across platforms and formats

## 📜 License

Licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **EPUB.js** – EPUB rendering
- **PDF.js** – PDF integration
- **Mammoth.js** – DOCX support
- **Electron** – Cross-platform desktop framework
- **OpenDyslexic** – Accessibility font

---

**BookTheque** – One library, every format, your rules. 📚✨
