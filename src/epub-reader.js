/**
 * EPUB Reader Module for BookTheque
 * Handles EPUB file parsing, rendering, and reading experience
 */

class EPUBReader {
    constructor(container, filePath) {
        this.container = container;
        this.filePath = filePath;
        this.book = null;
        this.rendition = null;
        this.currentLocation = 0;
        this.totalLocations = 0;
        this.chapters = [];
        this.currentChapter = 0;
        this.fontSize = 100;
        this.theme = 'default';
        this.bookmarks = [];
        this.notes = [];
        this.annotations = [];
        
        // Reading preferences
        this.preferences = {
            fontSize: 100,
            fontFamily: 'system',
            lineHeight: 1.5,
            margin: 20,
            theme: 'default',
            autoSaveProgress: true
        };
        
        this.init();
    }
    
    async init() {
        try {
            console.log('EPUBReader: Starting initialization...');
            await this.loadEPUB();
            this.setupRendition();
            this.createToolbar();
            this.loadPreferences();
            this.setupEventListeners();
            
            // Try to restore progress, otherwise start from beginning
            if (this.loadProgress() && this.currentLocation) {
                console.log('EPUBReader: Restoring from saved location:', this.currentLocation);
                await this.rendition.display(this.currentLocation);
            } else {
                console.log('EPUBReader: Starting from first chapter');
                this.renderChapter(0);
            }
            
            console.log('EPUBReader: Initialization completed successfully');
        } catch (error) {
            console.error('EPUBReader: Error initializing:', error);
            this.showError('Failed to load EPUB file: ' + error.message);
        }
    }
    
    async loadEPUB() {
        try {
            console.log('EPUBReader: Loading EPUB.js library...');
            // Load EPUB.js library
            if (!window.ePub) {
                await this.loadEPUBLibrary();
            }
            
            // Final check if library is available
            if (!window.ePub) {
                throw new Error('EPUB.js library failed to load from all sources');
            }
            
            console.log('EPUBReader: Creating EPUB book object...');
            console.log('EPUBReader: File path:', this.filePath);
            
            // Read EPUB file as binary data using Electron API
            try {
                console.log('EPUBReader: Reading EPUB file as binary data...');
                const epubData = await window.electronAPI.readFileAsArrayBuffer(this.filePath);
                console.log('EPUBReader: EPUB file read successfully, size:', epubData.byteLength, 'bytes');
                
                // Create EPUB book object from binary data
                this.book = ePub(epubData);
                console.log('EPUBReader: Book object created from binary data:', this.book);
                
                // Check if book object has required properties
                if (!this.book || typeof this.book.ready === 'undefined') {
                    throw new Error('Invalid EPUB book object created from binary data');
                }
            } catch (epubError) {
                console.error('EPUBReader: Error creating EPUB book from binary data:', epubError);
                
                // Check if it's a ZIP corruption issue
                if (epubError.message.includes('ZIP') || epubError.message.includes('corrupt') || 
                    epubError.message.includes('invalid') || epubError.message.includes('format')) {
                    throw new Error(`EPUB file appears to be corrupted or invalid ZIP format: ${epubError.message}`);
                }
                
                throw new Error(`Failed to create EPUB book from binary data: ${epubError.message}`);
            }
            
            console.log('EPUBReader: Waiting for book to be ready...');
            try {
                console.log('EPUBReader: Book ready promise:', this.book.ready);
                console.log('EPUBReader: Book loading state:', this.book.loading);
                
                // Wait for the book to be ready with timeout
                const readyPromise = this.book.ready;
                const timeoutPromise = new Promise((_, reject) => {
                    setTimeout(() => reject(new Error('Book ready timeout after 15 seconds')), 15000);
                });
                
                await Promise.race([readyPromise, timeoutPromise]);
                console.log('EPUBReader: Book is ready');
                
                // Additional debugging
                console.log('EPUBReader: Book spine:', this.book.spine);
                console.log('EPUBReader: Book metadata:', this.book.metadata);
            } catch (readyError) {
                console.error('EPUBReader: Error waiting for book ready:', readyError);
                
                // Try to get more information about the error
                if (this.book && this.book.loading) {
                    console.log('EPUBReader: Book loading state details:', this.book.loading);
                }
                
                throw readyError;
            }
            
            // Try to access book content directly
            console.log('EPUBReader: Attempting to access book content...');
            
            try {
                // Try to get metadata directly
                if (this.book.metadata) {
                    this.metadata = this.book.metadata;
                    console.log('EPUBReader: Got metadata directly:', this.metadata);
                } else {
                    console.log('EPUBReader: No direct metadata, trying loaded.metadata...');
                    this.metadata = await this.book.loaded.metadata;
                }
                
                // Try to get spine directly
                if (this.book.spine) {
                    this.spine = this.book.spine;
                    console.log('EPUBReader: Got spine directly:', this.spine);
                } else {
                    console.log('EPUBReader: No direct spine, trying loaded.spine...');
                    this.spine = await this.book.loaded.spine;
                }
                
                // Set chapters directly from spine items
                console.log('EPUBReader: Getting spine items...');
                if (this.spine && this.spine.spineItems) {
                    this.chapters = this.spine.spineItems;
                    console.log('EPUBReader: Got chapters from spine.spineItems:', this.chapters.length);
                } else if (this.spine && typeof this.spine.get === 'function') {
                    this.chapters = this.spine.get();
                    console.log('EPUBReader: Got chapters from spine.get():', this.chapters.length);
                } else if (this.spine && this.spine.items) {
                    this.chapters = this.spine.items;
                    console.log('EPUBReader: Got chapters from spine.items:', this.chapters.length);
                } else {
                    console.log('EPUBReader: No spine items found, creating empty chapters array');
                    this.chapters = [];
                }
                
                console.log('EPUBReader: Chapters found:', this.chapters.length);
                
                // Try to get TOC
                try {
                    if (this.book.navigation) {
                        this.toc = this.book.navigation;
                    } else {
                        this.toc = await this.book.loaded.navigation;
                    }
                } catch (tocError) {
                    console.warn('EPUBReader: Could not load TOC:', tocError);
                    this.toc = null;
                }
                
                // Try to generate locations if possible
                try {
                    if (this.book.locations && typeof this.book.locations.generate === 'function') {
                        console.log('EPUBReader: Generating locations...');
                        await this.book.locations.generate(1024);
                        this.totalLocations = this.book.locations.total || this.book.locations.length || 0;
                    } else {
                        console.log('EPUBReader: No locations available, using chapter count');
                        this.totalLocations = this.chapters.length;
                    }
                } catch (locationError) {
                    console.warn('EPUBReader: Could not generate locations:', locationError);
                    this.totalLocations = this.chapters.length;
                }
                
            } catch (contentError) {
                console.error('EPUBReader: Error accessing book content:', contentError);
                // Create minimal book structure
                this.metadata = { title: 'Unknown Book' };
                this.spine = { items: [] };
                this.chapters = [];
                this.toc = null;
                this.totalLocations = 0;
            }
            
            console.log('EPUBReader: EPUB loaded successfully');
            
        } catch (error) {
            console.error('EPUBReader: Error loading EPUB:', error);
            throw error;
        }
    }
    
    async loadEPUBLibrary() {
        return new Promise(async (resolve, reject) => {
            if (window.ePub) {
                console.log('EPUBReader: EPUB.js library already loaded');
                resolve();
                return;
            }
            
                         try {
                 // First, load JSZip (required by EPUB.js)
                 console.log('EPUBReader: Loading JSZip library...');
                 await this.loadJSZipLibrary();
                 console.log('EPUBReader: JSZip library loaded successfully');
                 
                 // Then load EPUB.js
                 console.log('EPUBReader: Loading EPUB.js library...');
                 await this.loadEPUBJSLibrary();
                 console.log('EPUBReader: EPUB.js library loaded successfully');
                 
                 // Load OpenDyslexic font for accessibility
                 console.log('EPUBReader: Loading OpenDyslexic font...');
                 await this.loadOpenDyslexicFont();
                 console.log('EPUBReader: OpenDyslexic font loaded successfully');
                 
                 resolve();
             } catch (error) {
                 console.error('EPUBReader: Error loading libraries:', error);
                 reject(error);
             }
        });
    }
    
    async loadJSZipLibrary() {
        return new Promise((resolve, reject) => {
            if (window.JSZip) {
                console.log('EPUBReader: JSZip already loaded');
                resolve();
                return;
            }
            
            // Try multiple CDN sources for JSZip
            const jszipSources = [
                'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js',
                'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
                'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'
            ];
            
            let currentSourceIndex = 0;
            
            const tryNextSource = () => {
                if (currentSourceIndex >= jszipSources.length) {
                    console.error('EPUBReader: All JSZip CDN sources failed');
                    reject(new Error('All JSZip CDN sources failed'));
                    return;
                }
                
                const currentSource = jszipSources[currentSourceIndex];
                console.log(`EPUBReader: Trying JSZip CDN source ${currentSourceIndex + 1}: ${currentSource}`);
                
                const script = document.createElement('script');
                script.src = currentSource;
                
                script.onload = () => {
                    console.log(`EPUBReader: JSZip loaded successfully from ${currentSource}`);
                    setTimeout(() => {
                        if (window.JSZip) {
                            console.log('EPUBReader: JSZip initialized successfully');
                            resolve();
                        } else {
                            console.error(`EPUBReader: JSZip failed to initialize from ${currentSource}`);
                            currentSourceIndex++;
                            tryNextSource();
                        }
                    }, 200);
                };
                
                script.onerror = () => {
                    console.error(`EPUBReader: Failed to load JSZip from ${currentSource}`);
                    currentSourceIndex++;
                    tryNextSource();
                };
                
                document.head.appendChild(script);
            };
            
            tryNextSource();
        });
    }
    
         async loadOpenDyslexicFont() {
         return new Promise((resolve) => {
             // Check if font is already loaded
             if (document.fonts && document.fonts.check('1em OpenDyslexic')) {
                 console.log('EPUBReader: OpenDyslexic font already loaded');
                 resolve();
                 return;
             }
             
             // Load OpenDyslexic font from Google Fonts or CDN
             const link = document.createElement('link');
             link.rel = 'stylesheet';
             link.href = 'https://fonts.googleapis.com/css2?family=OpenDyslexic:ital,wght@0,400;0,700;1,400;1,700&display=swap';
             
             link.onload = () => {
                 console.log('EPUBReader: OpenDyslexic font loaded successfully');
                 resolve();
             };
             
             link.onerror = () => {
                 console.warn('EPUBReader: Failed to load OpenDyslexic font from Google Fonts, trying alternative source');
                 // Try alternative CDN source
                 const altLink = document.createElement('link');
                 altLink.rel = 'stylesheet';
                 altLink.href = 'https://cdn.jsdelivr.net/npm/opendyslexic@1.0.3/opendyslexic.min.css';
                 
                 altLink.onload = () => {
                     console.log('EPUBReader: OpenDyslexic font loaded from alternative source');
                     resolve();
                 };
                 
                 altLink.onerror = () => {
                     console.warn('EPUBReader: Failed to load OpenDyslexic font from all sources');
                     resolve(); // Resolve anyway to not block initialization
                 };
                 
                 document.head.appendChild(altLink);
             };
             
             document.head.appendChild(link);
         });
     }
     
     async loadEPUBJSLibrary() {
         return new Promise((resolve, reject) => {
             // Try multiple CDN sources for EPUB.js
             const cdnSources = [
                 'https://unpkg.com/epubjs/dist/epub.min.js',
                 'https://cdn.jsdelivr.net/npm/epubjs/dist/epub.min.js',
                 'https://cdnjs.cloudflare.com/ajax/libs/epub.js/0.3.93/epub.min.js'
             ];
            
            let currentSourceIndex = 0;
            
            const tryNextSource = () => {
                if (currentSourceIndex >= cdnSources.length) {
                    console.error('EPUBReader: All EPUB.js CDN sources failed');
                    reject(new Error('All EPUB.js CDN sources failed'));
                    return;
                }
                
                const currentSource = cdnSources[currentSourceIndex];
                console.log(`EPUBReader: Trying EPUB.js CDN source ${currentSourceIndex + 1}: ${currentSource}`);
                
                const script = document.createElement('script');
                script.src = currentSource;
                
                script.onload = () => {
                    console.log(`EPUBReader: EPUB.js loaded successfully from ${currentSource}`);
                    setTimeout(() => {
                        if (window.ePub) {
                            console.log('EPUBReader: EPUB.js initialized successfully');
                            resolve();
                        } else {
                            console.error(`EPUBReader: EPUB.js failed to initialize from ${currentSource}`);
                            currentSourceIndex++;
                            tryNextSource();
                        }
                    }, 200);
                };
                
                script.onerror = () => {
                    console.error(`EPUBReader: Failed to load EPUB.js from ${currentSource}`);
                    currentSourceIndex++;
                    tryNextSource();
                };
                
                document.head.appendChild(script);
            };
            
            tryNextSource();
        });
    }
    
    setupRendition() {
        try {
            console.log('EPUBReader: Setting up rendition...');
            
            // Check if we have chapters to render
            if (!this.chapters || this.chapters.length === 0) {
                console.warn('EPUBReader: No chapters available, creating minimal rendition');
                // Create a minimal rendition that just shows the container
                this.rendition = {
                    themes: {
                        default: () => {},
                        override: () => {},
                        fontSize: () => {}
                    },
                    on: () => {},
                    display: () => Promise.resolve(),
                    prev: () => {},
                    next: () => {},
                    destroy: () => {}
                };
                return;
            }
            
            // Create rendition
            this.rendition = this.book.renderTo(this.container, {
                width: '100%',
                height: '100%',
                flow: 'paginated',
                manager: 'continuous'
            });
            
            // Set default styles
            this.rendition.themes.default({
                body: {
                    'font-family': 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                    'font-size': `${this.preferences.fontSize}%`,
                    'line-height': this.preferences.lineHeight,
                    'margin': `${this.preferences.margin}px`,
                    'text-align': 'justify',
                    'color': 'var(--text-primary)',
                    'background-color': 'var(--background-color)'
                },
                'h1, h2, h3, h4, h5, h6': {
                    'font-weight': '600',
                    'margin-top': '1.5em',
                    'margin-bottom': '0.5em',
                    'color': 'var(--text-primary)'
                },
                'p': {
                    'margin-bottom': '1em',
                    'text-indent': '1.5em'
                },
                'blockquote': {
                    'border-left': '4px solid var(--primary-color)',
                    'margin': '1em 0',
                    'padding-left': '1em',
                    'font-style': 'italic',
                    'color': 'var(--text-secondary)'
                },
                'code': {
                    'background-color': 'var(--surface-color)',
                    'padding': '0.2em 0.4em',
                    'border-radius': '3px',
                    'font-family': 'monospace'
                },
                'pre': {
                    'background-color': 'var(--surface-color)',
                    'padding': '1em',
                    'border-radius': '6px',
                    'overflow-x': 'auto'
                },
                'img': {
                    'max-width': '100%',
                    'height': 'auto'
                },
                'table': {
                    'border-collapse': 'collapse',
                    'width': '100%',
                    'margin': '1em 0'
                },
                'th, td': {
                    'border': '1px solid var(--border-color)',
                    'padding': '0.5em',
                    'text-align': 'left'
                },
                'th': {
                    'background-color': 'var(--surface-color)',
                    'font-weight': '600'
                }
            });
            
            // Handle location changes
            this.rendition.on('relocated', (location) => {
                if (location && location.start && location.start.cfi) {
                    this.currentLocation = location.start.cfi;
                    let progress = null;
                    if (this.book.locations && this.book.locations.length > 0) {
                        progress = this.book.locations.percentageFromCfi(location.start.cfi);
                    }
                    this.updateProgress(progress);
                    this.updateChapterInfo();
                    this.saveProgress();
                }
            });
            
            // Handle rendering errors
            this.rendition.on('rendered', (section) => {
                this.currentChapter = this.chapters.findIndex(chapter => chapter.href === section.href);
            });
            
            console.log('EPUBReader: Rendition setup completed');
        } catch (error) {
            console.error('EPUBReader: Error setting up rendition:', error);
            throw error;
        }
    }
    
    createToolbar() {
        try {
            console.log('EPUBReader: Creating toolbar...');
            const toolbar = document.createElement('div');
            toolbar.className = 'epub-toolbar';
            toolbar.innerHTML = `
                <div class="toolbar-group navigation">
                    <button class="btn-icon" id="prevChapter" title="Previous Chapter">
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    <button class="btn-icon" id="prevPage" title="Previous Page">
                        <i class="fas fa-arrow-left"></i>
                    </button>
                    <span class="chapter-info" id="chapterInfo">Chapter 1</span>
                    <button class="btn-icon" id="nextPage" title="Next Page">
                        <i class="fas fa-arrow-right"></i>
                    </button>
                    <button class="btn-icon" id="nextChapter" title="Next Chapter">
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
                
                <div class="toolbar-group progress">
                    <div class="progress-bar">
                        <div class="progress-fill" id="progressFill"></div>
                    </div>
                    <span class="progress-text" id="progressText">0%</span>
                </div>
                
                <div class="toolbar-group view">
                    <button class="btn-icon" id="decreaseFont" title="Decrease Font Size">
                        <i class="fas fa-search-minus"></i>
                    </button>
                    <span class="font-size" id="fontSize">100%</span>
                    <button class="btn-icon" id="increaseFont" title="Increase Font Size">
                        <i class="fas fa-search-plus"></i>
                    </button>
                                         <select class="font-family" id="fontFamily">
                         <option value="system">System</option>
                         <option value="serif">Serif</option>
                         <option value="sans">Sans</option>
                         <option value="mono">Monospace</option>
                         <option value="open-dyslexic">OpenDyslexic</option>
                     </select>
                </div>
                
                <div class="toolbar-group search">
                    <input type="text" id="searchInput" placeholder="Search in book..." class="search-input">
                    <button class="btn-icon" id="searchBtn" title="Search">
                        <i class="fas fa-search"></i>
                    </button>
                    <button class="btn-icon" id="searchResultsBtn" title="Search Results">
                        <i class="fas fa-list"></i>
                    </button>
                </div>
                
                <div class="toolbar-group tools">
                    <button class="btn-icon" id="tocBtn" title="Table of Contents">
                        <i class="fas fa-list"></i>
                    </button>
                    <button class="btn-icon" id="bookmarkBtn" title="Add Bookmark">
                        <i class="fas fa-bookmark"></i>
                    </button>
                    <button class="btn-icon" id="notesBtn" title="Add Note">
                        <i class="fas fa-sticky-note"></i>
                    </button>
                    <button class="btn-icon" id="themeBtn" title="Toggle Theme">
                        <i class="fas fa-moon"></i>
                    </button>
                    <button class="btn-icon" id="fullscreenBtn" title="Toggle Fullscreen">
                        <i class="fas fa-expand"></i>
                    </button>
                </div>
            `;
            
            this.container.insertBefore(toolbar, this.container.firstChild);
            this.toolbar = toolbar;
            console.log('EPUBReader: Toolbar created successfully');
        } catch (error) {
            console.error('EPUBReader: Error creating toolbar:', error);
            throw error;
        }
    }
    
    setupEventListeners() {
        try {
            console.log('EPUBReader: Setting up event listeners...');
            
            // Safety check for toolbar
            if (!this.toolbar) {
                throw new Error('Toolbar not created');
            }
            
            // Navigation
            const prevChapterBtn = this.toolbar.querySelector('#prevChapter');
            const nextChapterBtn = this.toolbar.querySelector('#nextChapter');
            const prevPageBtn = this.toolbar.querySelector('#prevPage');
            const nextPageBtn = this.toolbar.querySelector('#nextPage');
            
            if (prevChapterBtn) prevChapterBtn.addEventListener('click', () => this.previousChapter());
            if (nextChapterBtn) nextChapterBtn.addEventListener('click', () => this.nextChapter());
            if (prevPageBtn) prevPageBtn.addEventListener('click', () => this.previousPage());
            if (nextPageBtn) nextPageBtn.addEventListener('click', () => this.nextPage());
            
            // Font controls
            const decreaseFontBtn = this.toolbar.querySelector('#decreaseFont');
            const increaseFontBtn = this.toolbar.querySelector('#increaseFont');
            const fontFamilySelect = this.toolbar.querySelector('#fontFamily');
            
            if (decreaseFontBtn) decreaseFontBtn.addEventListener('click', () => this.decreaseFontSize());
            if (increaseFontBtn) increaseFontBtn.addEventListener('click', () => this.increaseFontSize());
            if (fontFamilySelect) fontFamilySelect.addEventListener('change', (e) => this.changeFontFamily(e.target.value));
            
            // Search
            const searchBtn = this.toolbar.querySelector('#searchBtn');
            const searchResultsBtn = this.toolbar.querySelector('#searchResultsBtn');
            const searchInput = this.toolbar.querySelector('#searchInput');
            
            if (searchBtn) searchBtn.addEventListener('click', () => this.search());
            if (searchResultsBtn) searchResultsBtn.addEventListener('click', () => this.showSearchResults());
            if (searchInput) searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.search();
            });
            
            // Tools
            const tocBtn = this.toolbar.querySelector('#tocBtn');
            const bookmarkBtn = this.toolbar.querySelector('#bookmarkBtn');
            const notesBtn = this.toolbar.querySelector('#notesBtn');
            const themeBtn = this.toolbar.querySelector('#themeBtn');
            const fullscreenBtn = this.toolbar.querySelector('#fullscreenBtn');
            
            if (tocBtn) tocBtn.addEventListener('click', () => this.showTableOfContents());
            if (bookmarkBtn) bookmarkBtn.addEventListener('click', () => this.addBookmark());
            if (notesBtn) notesBtn.addEventListener('click', () => this.addNote());
            if (themeBtn) themeBtn.addEventListener('click', () => this.toggleTheme());
            if (fullscreenBtn) fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
            
            // Keyboard shortcuts
            this.boundHandleKeyboard = this.handleKeyboard.bind(this);
            document.addEventListener('keydown', this.boundHandleKeyboard);
            
            // Window resize
            this.boundHandleResize = this.handleResize.bind(this);
            window.addEventListener('resize', this.boundHandleResize);
            
            console.log('EPUBReader: Event listeners setup completed');
        } catch (error) {
            console.error('EPUBReader: Error setting up event listeners:', error);
            throw error;
        }
    }
    
    // Navigation methods
    async renderChapter(index) {
        if (index >= 0 && index < this.chapters.length) {
            try {
                console.log(`EPUBReader: Rendering chapter ${index}`);
                const chapter = this.chapters[index];
                
                // Handle both old and new spine structure
                let target;
                if (typeof chapter.href === 'string') {
                    target = chapter.href;
                } else {
                    target = chapter.href || chapter.cfi;
                }
                
                await this.rendition.display(target);
                this.currentChapter = index;
                this.updateChapterInfo();
                console.log(`EPUBReader: Chapter ${index} rendered successfully`);
            } catch (error) {
                console.error('EPUBReader: Error rendering chapter:', error);
            }
        }
    }
    
    previousChapter() {
        if (this.currentChapter > 0) {
            this.renderChapter(this.currentChapter - 1);
        }
    }
    
    nextChapter() {
        if (this.currentChapter < this.chapters.length - 1) {
            this.renderChapter(this.currentChapter + 1);
        }
    }
    
    previousPage() {
        this.rendition.prev();
    }
    
    nextPage() {
        this.rendition.next();
    }
    
    // Font and styling methods
    changeFontSize(size) {
        this.preferences.fontSize = size;
        this.rendition.themes.fontSize(`${size}%`);
        this.updateFontSizeDisplay();
        this.savePreferences();
    }
    
    increaseFontSize() {
        const newSize = Math.min(this.preferences.fontSize + 10, 200);
        this.changeFontSize(newSize);
    }
    
    decreaseFontSize() {
        const newSize = Math.max(this.preferences.fontSize - 10, 50);
        this.changeFontSize(newSize);
    }
    
    changeFontFamily(family) {
        this.preferences.fontFamily = family;
                 const fontMap = {
             'system': 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
             'serif': 'Georgia, "Times New Roman", serif',
             'sans': 'Arial, Helvetica, sans-serif',
             'mono': 'Courier New, monospace',
             'open-dyslexic': '"OpenDyslexic", "OpenDyslexic-Regular", Arial, sans-serif'
         };
        
        this.rendition.themes.override('font-family', fontMap[family]);
        this.savePreferences();
    }
    
    toggleTheme() {
        this.preferences.theme = this.preferences.theme === 'default' ? 'night' : 'default';
        this.applyTheme();
        this.savePreferences();
    }
    
    applyTheme() {
        if (this.preferences.theme === 'night') {
            this.rendition.themes.override('background-color', '#1a1a1a');
            this.rendition.themes.override('color', '#e0e0e0');
            this.toolbar.querySelector('#themeBtn i').className = 'fas fa-sun';
        } else {
            this.rendition.themes.override('background-color', 'var(--background-color)');
            this.rendition.themes.override('color', 'var(--text-primary)');
            this.toolbar.querySelector('#themeBtn i').className = 'fas fa-moon';
        }
    }
    
    // Search functionality
    async search() {
        const query = this.toolbar.querySelector('#searchInput').value.trim();
        if (!query) return;
        
        try {
            console.log('EPUBReader: Searching for:', query);
            const results = await this.searchInBook(query);
            this.displaySearchResults(results, query);
        } catch (error) {
            console.error('EPUBReader: Search error:', error);
            this.showNotification('Search failed: ' + error.message, 'error');
        }
    }
    
    // Manual search implementation since EPUB.js doesn't have native search
    async searchInBook(query) {
        const results = [];
        const searchTerm = query.toLowerCase();
        
        try {
            for (let i = 0; i < this.chapters.length; i++) {
                const chapter = this.chapters[i];
                console.log(`EPUBReader: Searching chapter ${i + 1}/${this.chapters.length}`);
                
                try {
                    // Get chapter content - handle both old and new spine structure
                    let section, document, textContent;
                    
                    if (typeof chapter.href === 'string') {
                        // Old structure
                        section = await this.book.spine.get(chapter.href);
                    } else {
                        // New structure - chapter might be the section itself
                        section = chapter;
                    }
                    
                    document = await section.document();
                    textContent = document.body.textContent || '';
                    
                    // Search in text content
                    if (textContent.toLowerCase().includes(searchTerm)) {
                        // Find context around the match
                        const index = textContent.toLowerCase().indexOf(searchTerm);
                        const start = Math.max(0, index - 50);
                        const end = Math.min(textContent.length, index + searchTerm.length + 50);
                        const excerpt = textContent.substring(start, end);
                        
                        results.push({
                            cfi: section.href || section.cfi,
                            chapter: i + 1,
                            page: i + 1,
                            excerpt: excerpt.trim()
                        });
                    }
                } catch (chapterError) {
                    console.warn(`EPUBReader: Error searching chapter ${i + 1}:`, chapterError);
                    continue;
                }
            }
            
            console.log(`EPUBReader: Search completed, found ${results.length} results`);
            return results;
        } catch (error) {
            console.error('EPUBReader: Search failed:', error);
            throw new Error('Failed to search book content');
        }
    }
    
    displaySearchResults(results, query) {
        if (results.length === 0) {
            this.showNotification('No search results found', 'info');
            return;
        }
        
        const modal = this.createModal('Search Results', `
            <div class="search-results">
                <h3>Found ${results.length} results for "${query}"</h3>
                <div class="results-list">
                    ${results.map((result, index) => `
                        <div class="result-item" data-cfi="${result.cfi}">
                            <div class="result-context">${result.excerpt}</div>
                            <div class="result-location">Chapter ${result.chapter}, Page ${result.page}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `);
        
        // Add click handlers for results
        modal.querySelectorAll('.result-item').forEach(item => {
            item.addEventListener('click', () => {
                const cfi = item.dataset.cfi;
                this.rendition.display(cfi);
                modal.remove();
            });
        });
    }
    
    // Bookmark and notes
    addBookmark() {
        const bookmark = {
            id: Date.now(),
            cfi: this.currentLocation,
            chapter: this.currentChapter + 1,
            title: this.chapters[this.currentChapter].title || `Chapter ${this.currentChapter + 1}`,
            timestamp: new Date().toISOString(),
            note: ''
        };
        
        this.bookmarks.push(bookmark);
        this.saveBookmarks();
        this.showNotification('Bookmark added', 'success');
    }
    
    addNote() {
        const note = prompt('Enter your note:');
        if (note) {
            const noteObj = {
                id: Date.now(),
                cfi: this.currentLocation,
                chapter: this.currentChapter + 1,
                text: note,
                timestamp: new Date().toISOString()
            };
            
            this.notes.push(noteObj);
            this.saveNotes();
            this.showNotification('Note added', 'success');
        }
    }
    
    // Table of contents
    showTableOfContents() {
        if (!this.toc) {
            this.showNotification('Table of contents not available', 'info');
            return;
        }
        
        const tocHTML = this.renderTOC(this.toc.toc);
        const modal = this.createModal('Table of Contents', tocHTML);
        
        // Add click handlers for TOC items
        modal.querySelectorAll('.toc-item').forEach(item => {
            item.addEventListener('click', () => {
                const href = item.dataset.href;
                this.rendition.display(href);
                modal.remove();
            });
        });
    }
    
    renderTOC(toc, level = 0) {
        return `
            <div class="toc-list" style="padding-left: ${level * 20}px">
                ${toc.map(item => `
                    <div class="toc-item" data-href="${item.href}">
                        <div class="toc-title">${item.label}</div>
                        ${item.subitems ? this.renderTOC(item.subitems, level + 1) : ''}
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    // Progress and location
    updateProgress(progress = null) {
        let percentage;
        
        if (progress !== null) {
            // Use provided progress (from CFI percentage)
            percentage = Math.round(progress * 100);
        } else {
            // Fallback to chapter-based progress
            percentage = this.chapters.length > 0 ? Math.round(((this.currentChapter + 1) / this.chapters.length) * 100) : 0;
        }
        
        const progressFill = this.toolbar.querySelector('#progressFill');
        const progressText = this.toolbar.querySelector('#progressText');
        
        if (progressFill) progressFill.style.width = `${percentage}%`;
        if (progressText) progressText.textContent = `${percentage}%`;
    }
    
    updateChapterInfo() {
        const chapterInfo = this.toolbar.querySelector('#chapterInfo');
        if (chapterInfo) {
            const chapter = this.chapters[this.currentChapter];
            let title;
            
            if (chapter) {
                // Handle both old and new spine structure
                if (typeof chapter.title === 'string') {
                    title = chapter.title;
                } else if (chapter.label) {
                    title = chapter.label;
                } else {
                    title = `Chapter ${this.currentChapter + 1}`;
                }
            } else {
                title = `Chapter ${this.currentChapter + 1}`;
            }
            
            chapterInfo.textContent = title;
        }
    }
    
    updateFontSizeDisplay() {
        const fontSizeDisplay = this.toolbar.querySelector('#fontSize');
        if (fontSizeDisplay) {
            fontSizeDisplay.textContent = `${this.preferences.fontSize}%`;
        }
    }
    
    // Utility methods
    createModal(title, content) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${title}</h3>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        return modal;
    }
    
    showNotification(message, type = 'info') {
        // Use existing notification system if available
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            console.log(`EPUBReader: ${type.toUpperCase()}: ${message}`);
        }
    }
    
    showError(message) {
        console.error('EPUBReader: Showing error:', message);
        this.container.innerHTML = `
            <div class="epub-error">
                <i class="fas fa-exclamation-triangle"></i>
                <h3>Error Loading EPUB</h3>
                <p>${message}</p>
                <button onclick="location.reload()" class="btn btn-primary">Retry</button>
            </div>
        `;
    }
    
    // Keyboard shortcuts
    handleKeyboard(event) {
        // Don't handle shortcuts when typing in inputs
        if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;
        
        switch (event.key) {
            case 'ArrowLeft':
                event.preventDefault();
                this.previousPage();
                break;
            case 'ArrowRight':
                event.preventDefault();
                this.nextPage();
                break;
            case 'ArrowUp':
                event.preventDefault();
                this.previousChapter();
                break;
            case 'ArrowDown':
                event.preventDefault();
                this.nextChapter();
                break;
            case 'Home':
                event.preventDefault();
                this.renderChapter(0);
                break;
            case 'End':
                event.preventDefault();
                this.renderChapter(this.chapters.length - 1);
                break;
            case 'f':
                event.preventDefault();
                this.toolbar.querySelector('#searchInput').focus();
                break;
            case 'b':
                event.preventDefault();
                this.addBookmark();
                break;
            case 'n':
                event.preventDefault();
                this.addNote();
                break;
            case 't':
                event.preventDefault();
                this.showTableOfContents();
                break;
            case 'F11':
                event.preventDefault();
                this.toggleFullscreen();
                break;
        }
    }
    
    // Fullscreen
    toggleFullscreen() {
        if (!document.fullscreenElement) {
            this.container.requestFullscreen();
            this.toolbar.querySelector('#fullscreenBtn i').className = 'fas fa-compress';
        } else {
            document.exitFullscreen();
            this.toolbar.querySelector('#fullscreenBtn i').className = 'fas fa-expand';
        }
    }
    
    // Resize handling
    handleResize() {
        if (this.rendition) {
            this.rendition.resize();
        }
    }
    
    // Data persistence
    saveProgress() {
        if (this.preferences.autoSaveProgress) {
            localStorage.setItem(`epub-progress-${this.filePath}`, JSON.stringify({
                cfi: this.currentLocation,
                chapter: this.currentChapter,
                timestamp: Date.now()
            }));
        }
    }
    
    loadProgress() {
        const saved = localStorage.getItem(`epub-progress-${this.filePath}`);
        if (saved) {
            const progress = JSON.parse(saved);
            // Restore progress if it's recent (within 30 days)
            if (Date.now() - progress.timestamp < 30 * 24 * 60 * 60 * 1000) {
                this.currentLocation = progress.cfi;
                this.currentChapter = progress.chapter;
                return true;
            }
        }
        return false;
    }
    
    savePreferences() {
        localStorage.setItem(`epub-preferences-${this.filePath}`, JSON.stringify(this.preferences));
    }
    
    loadPreferences() {
        const saved = localStorage.getItem(`epub-preferences-${this.filePath}`);
        if (saved) {
            this.preferences = { ...this.preferences, ...JSON.parse(saved) };
            this.applyPreferences();
        }
    }
    
    applyPreferences() {
        this.changeFontSize(this.preferences.fontSize);
        this.changeFontFamily(this.preferences.fontFamily);
        this.applyTheme();
    }
    
    saveBookmarks() {
        localStorage.setItem(`epub-bookmarks-${this.filePath}`, JSON.stringify(this.bookmarks));
    }
    
    loadBookmarks() {
        const saved = localStorage.getItem(`epub-bookmarks-${this.filePath}`);
        if (saved) {
            this.bookmarks = JSON.parse(saved);
        }
    }
    
    saveNotes() {
        localStorage.setItem(`epub-notes-${this.filePath}`, JSON.stringify(this.notes));
    }
    
    loadNotes() {
        const saved = localStorage.getItem(`epub-notes-${this.filePath}`);
        if (saved) {
            this.notes = JSON.parse(saved);
        }
    }
    
    // Cleanup
    destroy() {
        if (this.rendition) {
            this.rendition.destroy();
        }
        if (this.book) {
            this.book.destroy();
        }
        // Remove event listeners using stored references
        if (this.boundHandleKeyboard) {
            document.removeEventListener('keydown', this.boundHandleKeyboard);
        }
        if (this.boundHandleResize) {
            window.removeEventListener('resize', this.boundHandleResize);
        }
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = EPUBReader;
} else {
    window.EPUBReader = EPUBReader;
}
