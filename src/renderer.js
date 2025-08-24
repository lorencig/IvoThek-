// Global variables
let currentBooks = [];
let filteredBooks = [];
let currentBook = null;
let currentZoom = 100;

// Cached DOM elements for better performance
let cachedElements = {};

// Debounced filter function for better performance
let filterTimeout;
function debouncedFilterBooks() {
    clearTimeout(filterTimeout);
    
    // Show loading indicator on filter elements
    const formatFilter = getCachedElement('formatFilter');
    const sortBy = getCachedElement('sortBy');
    
    if (formatFilter) formatFilter.classList.add('loading');
    if (sortBy) sortBy.classList.add('loading');
    
    filterTimeout = setTimeout(() => {
        filterBooks();
        
        // Restore normal state after filtering
        if (formatFilter) formatFilter.classList.remove('loading');
        if (sortBy) sortBy.classList.remove('loading');
    }, 150); // 150ms delay for better performance
}

// DOM element caching function
function getCachedElement(id) {
    if (!cachedElements[id]) {
        cachedElements[id] = document.getElementById(id);
    }
    return cachedElements[id];
}

// Clear cache when needed
function clearElementCache() {
    cachedElements = {};
}

// Pagination variables
let currentPage = 1;
let booksPerPage = 100;
let totalBooks = 0;
let isLoadingMore = false;

// Reading progress and favorites
let readingProgress = {};
let favorites = [];
let lastOpened = [];

// Session management
let currentSession = null;
let sessions = [];

// DOM elements - using cached approach
const librarySelection = document.getElementById('librarySelection');
const libraryView = document.getElementById('libraryView');
const bookReader = document.getElementById('bookReader');
const booksGrid = document.getElementById('booksGrid');
const searchInput = document.getElementById('searchInput');
const bookCount = document.getElementById('bookCount');
const bookTitle = document.getElementById('bookTitle');
const readerContent = document.getElementById('readerContent');
const loadingOverlay = document.getElementById('loadingOverlay');
const networkModal = document.getElementById('networkModal');
const networkUrl = document.getElementById('networkUrl');

// Performance monitoring
let performanceMetrics = {
    filterTime: 0,
    renderTime: 0,
    memoryUsage: 0
};

// Performance measurement function
function measurePerformance(operation, callback) {
    const start = performance.now();
    const result = callback();
    const end = performance.now();
    performanceMetrics[operation] = end - start;
    return result;
}

// Memory cleanup function
function cleanupMemory() {
    // Clear element cache when switching views
    clearElementCache();
    
    // Clear any stored timeouts
    if (filterTimeout) {
        clearTimeout(filterTimeout);
        filterTimeout = null;
    }
    
    // Update memory usage metric
    if (performance.memory) {
        performanceMetrics.memoryUsage = performance.memory.usedJSHeapSize / (1024 * 1024);
    }
    
    // Force garbage collection if available
    if (window.gc) {
        window.gc();
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', async () => {
    initializeEventListeners();
    await checkExistingLibrary();
    setupTheme();
    loadUserData();
    loadScanPreferences();
    
    // Start a new session if none exists
    if (!currentSession) {
        startNewSession();
    }
    
    // Add performance monitoring
    addPerformanceDashboardButton();
});

// Event listeners
function initializeEventListeners() {
    // Library selection button (main button on homepage)
    document.getElementById('selectFolderBtnMain').addEventListener('click', selectLibraryFolder);
    
    // Change library button
    const changeLibraryBtn = getCachedElement('changeLibraryBtn');
    if (changeLibraryBtn) {
        changeLibraryBtn.addEventListener('click', changeLibraryLocation);
    }
    
    // Include subfolders toggle
    const includeSubfoldersToggle = getCachedElement('includeSubfoldersToggle');
    if (includeSubfoldersToggle) {
        includeSubfoldersToggle.addEventListener('change', handleSubfoldersToggle);
    }
    
    // Rescan library button
    const rescanLibraryBtn = getCachedElement('rescanLibraryBtn');
    if (rescanLibraryBtn) {
        rescanLibraryBtn.addEventListener('click', rescanLibrary);
    }
    
    // Theme toggle
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    
    // Search and filter
    searchInput.addEventListener('input', debouncedFilterBooks);
    
    const formatFilter = getCachedElement('formatFilter');
    const sortBy = getCachedElement('sortBy');
    
    if (formatFilter) {
        formatFilter.addEventListener('change', (e) => {
            debouncedFilterBooks();
        });
    }
    if (sortBy) {
        sortBy.addEventListener('change', (e) => {
            debouncedFilterBooks();
        });
    }
    
    // Favorites filter
    const favoritesFilter = getCachedElement('favoritesFilter');
    if (favoritesFilter) {
        favoritesFilter.addEventListener('click', toggleFavoritesFilter);
    }
    
    const testNetworkBtn = getCachedElement('testNetworkBtn');
    if (testNetworkBtn) {
        testNetworkBtn.addEventListener('click', testNetworkConnectivity);
    }
    
    // Reader controls
    document.getElementById('backToLibrary').addEventListener('click', backToLibrary);
    document.getElementById('zoomIn').addEventListener('click', zoomIn);
    document.getElementById('zoomOut').addEventListener('click', zoomOut);
    document.getElementById('fullscreen').addEventListener('click', toggleFullscreen);
    
    // Load more button (if exists)
    const loadMoreBtn = getCachedElement('loadMoreBtn');
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', loadMoreBooks);
    }
}

// Check if there's an existing library
async function checkExistingLibrary() {
    try {
        const libraryPath = await window.electronAPI.getLibraryPath();
        if (libraryPath) {
            const books = await window.electronAPI.getBooks();
            if (books.length > 0) {
                totalBooks = books.length;
                currentBooks = books;
                currentPage = 1;
                
                // Load only first batch
                filteredBooks = currentBooks.slice(0, booksPerPage);
                
                showLibraryView();
                updateLibraryInfo();
                
                // Update library path display
                updateLibraryPathDisplay();
                
                // Apply current filters after a short delay to ensure DOM is ready
                setTimeout(() => {
                    filterBooks();
                }, 200);
            }
        }
    } catch (error) {
        console.error('Error checking existing library:', error);
    }
}

// Select library folder
async function selectLibraryFolder() {
    try {
        showLoading();
        const result = await window.electronAPI.selectLibraryFolder();
        
        if (result) {
            totalBooks = result.books.length;
            currentBooks = result.books;
            currentPage = 1;
            
            // Load only first batch
            filteredBooks = currentBooks.slice(0, booksPerPage);
            
            showLibraryView();
            updateLibraryInfo();
            
            // Update library path display
            updateLibraryPathDisplay();
            
            // Apply current filters after a short delay to ensure DOM is ready
            setTimeout(() => {
                filterBooks();
            }, 200);
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error selecting library folder:', error);
        hideLoading();
        alert('Error selecting library folder. Please try again.');
    }
}

// Change library location
async function changeLibraryLocation() {
    try {
        // Show confirmation dialog
        const confirmed = confirm('Are you sure you want to change the library location? This will close the current library and open a new one.');
        
        if (confirmed) {
            showLoading();
            
            // Clear current library data
            currentBooks = [];
            filteredBooks = [];
            totalBooks = 0;
            currentPage = 1;
            
            // Select new library folder
            const result = await window.electronAPI.selectLibraryFolder();
            
            if (result) {
                totalBooks = result.books.length;
                currentBooks = result.books;
                currentPage = 1;
                
                // Load only first batch
                filteredBooks = currentBooks.slice(0, booksPerPage);
                
                // Update the display
                updateLibraryInfo();
                renderBooks();
                updatePaginationInfo();
                
                // Update library path display
                updateLibraryPathDisplay();
                
                // Show success message
                showNotification('Library location changed successfully!', 'success');
            }
            
            hideLoading();
        }
    } catch (error) {
        console.error('Error changing library location:', error);
        hideLoading();
        showNotification('Error changing library location. Please try again.', 'error');
    }
}

// Handle subfolders toggle
function handleSubfoldersToggle() {
    const includeSubfolders = document.getElementById('includeSubfoldersToggle').checked;
    
    // Save preference
    const preferences = {
        includeSubfolders: includeSubfolders
    };
    localStorage.setItem('scanPreferences', JSON.stringify(preferences));
    
    // Show notification about the change
    if (includeSubfolders) {
        showNotification('Subfolders will be included in future scans. Click rescan to apply now.', 'info');
    } else {
        showNotification('Only the main folder will be scanned in future scans. Click rescan to apply now.', 'info');
    }
}

// Rescan library with current settings
async function rescanLibrary() {
    try {
        const currentPath = await window.electronAPI.getLibraryPath();
        if (!currentPath) {
            showNotification('No library selected to rescan.', 'warning');
            return;
        }
        
        showLoading();
        
        // Get current subfolder preference
        const includeSubfolders = document.getElementById('includeSubfoldersToggle').checked;
        
        // Rescan with updated settings
        const result = await window.electronAPI.rescanLibrary(includeSubfolders);
        
        if (result) {
            totalBooks = result.books.length;
            currentBooks = result.books;
            currentPage = 1;
            
                // Update the display
    updateLibraryInfo();
    
    // Apply current filters after a short delay to ensure DOM is ready
    setTimeout(() => {
        filterBooks();
    }, 200);
            
            // Show success message
            showNotification(`Library rescanned successfully! Found ${result.books.length} books.`, 'success');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error rescanning library:', error);
        hideLoading();
        showNotification('Error rescanning library. Please try again.', 'error');
    }
}

// Load scan preferences
function loadScanPreferences() {
    try {
        const savedPreferences = localStorage.getItem('scanPreferences');
        const includeSubfoldersToggle = document.getElementById('includeSubfoldersToggle');
        if (includeSubfoldersToggle) {
            if (savedPreferences) {
                const preferences = JSON.parse(savedPreferences);
                if (preferences.includeSubfolders !== undefined) {
                    includeSubfoldersToggle.checked = preferences.includeSubfolders;
                } else {
                    // Default to false (unchecked) if no preference is saved
                    includeSubfoldersToggle.checked = false;
                }
            } else {
                // Default to false (unchecked) if no preferences exist
                includeSubfoldersToggle.checked = false;
            }
        }
    } catch (error) {
        console.error('Error loading scan preferences:', error);
        // Default to false on error
        const includeSubfoldersToggle = document.getElementById('includeSubfoldersToggle');
        if (includeSubfoldersToggle) {
            includeSubfoldersToggle.checked = false;
        }
    }
}

// Show notification
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => notification.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        color: white;
        font-weight: 500;
        z-index: 10000;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        transform: translateX(100%);
        transition: transform 0.3s ease;
        max-width: 300px;
        word-wrap: break-word;
    `;
    
    // Set background color based on type
    switch (type) {
        case 'success':
            notification.style.background = '#10b981';
            break;
        case 'error':
            notification.style.background = '#ef4444';
            break;
        case 'warning':
            notification.style.background = '#f59e0b';
            break;
        default:
            notification.style.background = '#3b82f6';
    }
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    // Animate in
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 300);
    }, 5000);
    
    // Add click to dismiss
    notification.addEventListener('click', () => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 300);
    });
}

// Show library view
function showLibraryView() {
    librarySelection.classList.add('hidden');
    libraryView.classList.remove('hidden');
    bookReader.classList.add('hidden');
    updateLastOpenedDisplay();
    
    // Clean up memory when switching views
    cleanupMemory();
}

// Show book reader
function showBookReader() {
    libraryView.classList.add('hidden');
    bookReader.classList.remove('hidden');
}

// Back to library
function backToLibrary() {
    bookReader.classList.add('hidden');
    libraryView.classList.remove('hidden');
    currentBook = null;
    currentZoom = 100;
}

// Update library information
function updateLibraryInfo() {
    if (currentBooks.length > 0) {
        bookCount.textContent = currentBooks.length;
        
        // Update library path display
        updateLibraryPathDisplay();
    }
}

// Update library path display
async function updateLibraryPathDisplay() {
    try {
        const libraryPath = await window.electronAPI.getLibraryPath();
        const pathDisplay = document.getElementById('currentLibraryPath');
        
        if (libraryPath && pathDisplay) {
            // Truncate long paths for display
            const displayPath = libraryPath.length > 50 ? 
                '...' + libraryPath.substring(libraryPath.length - 47) : 
                libraryPath;
            
            pathDisplay.textContent = displayPath;
            pathDisplay.title = libraryPath; // Full path on hover
        }
    } catch (error) {
        console.error('Error updating library path display:', error);
    }
}

// Render books grid
function renderBooks() {
    renderBooksOptimized();
}

// Create book card
function createBookCard(book) {
    const card = document.createElement('div');
    card.className = 'book-card';
    
    const icon = getBookIcon(book.extension);
    const title = book.title;
    const meta = `${window.electronAPI.formatFileSize(book.size)} • ${window.electronAPI.formatDate(book.modified)}`;
    
    // Check if book is favorited
    const isFavorited = favorites.includes(book.path);
    const favoriteIcon = isFavorited ? 'fas fa-star' : 'far fa-star';
    
    // Get reading progress
    const progress = readingProgress[book.path]?.progress || 0;
    
    // Create progress ring instead of progress bar
    const progressRing = progress > 0 ? `
        <div class="progress-ring-container">
            <svg class="progress-ring" width="40" height="40">
                <circle class="progress-ring-background" cx="20" cy="20" r="18"></circle>
                <circle class="progress-ring-progress" cx="20" cy="20" r="18" 
                        style="stroke-dasharray: ${2 * Math.PI * 18}; stroke-dashoffset: ${2 * Math.PI * 18 * (1 - progress / 100)}"></circle>
            </svg>
            <span class="progress-percentage">${Math.round(progress)}%</span>
        </div>
    ` : '';
    
    // Add folder information if book is in a subfolder
    const folderInfo = book.folder && book.folder.trim() ? 
        `<div class="book-folder" title="Folder: ${book.folder}">
            <i class="fas fa-folder-open"></i>
            ${book.folder}
        </div>` : '';

    card.innerHTML = `
        <div class="book-card-header">
            <div class="book-thumbnail-container">
                <div class="book-thumbnail" data-book-path="${book.path}" data-book-extension="${book.extension}">
                    <div class="thumbnail-placeholder">
                        ${icon}
                    </div>
                </div>
                ${progressRing}
            </div>
            <button class="favorite-btn ${isFavorited ? 'favorited' : ''}" data-book-path="${book.path}">
                <i class="${favoriteIcon}"></i>
            </button>
        </div>
        <div class="book-title" title="${title}">${title}</div>
        ${folderInfo}
        <div class="book-meta">${meta}</div>
        <div class="book-format">${book.extension.toUpperCase().substring(1)}</div>
    `;
    
    // Generate thumbnail asynchronously
    generateBookThumbnail(book, card.querySelector('.book-thumbnail'));
    
    // Add hover preview functionality
    addHoverPreview(card, book);
    
    // Add click event for opening the book
    card.addEventListener('click', () => openBook(book));
    
    // Add favorite button event listener
    const favoriteBtn = card.querySelector('.favorite-btn');
    favoriteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(book.path);
    });
    
    return card;
}

// Get book icon based on file extension
function getBookIcon(extension) {
    switch (extension.toLowerCase()) {
        case '.pdf':
            return '<i class="fas fa-file-pdf"></i>';
        case '.docx':
            return '<i class="fas fa-file-word"></i>';
        case '.epub':
            return '<i class="fas fa-book-open"></i>';
        default:
            return '<i class="fas fa-file"></i>';
    }
}

// Generate book thumbnail
async function generateBookThumbnail(book, thumbnailElement) {
    try {
        if (book.extension.toLowerCase() === '.pdf') {
            await generatePDFThumbnail(book.path, thumbnailElement);
        } else if (book.extension.toLowerCase() === '.docx') {
            await generateDOCXThumbnail(book.path, thumbnailElement);
        } else if (book.extension.toLowerCase() === '.epub') {
            await generateEPUBThumbnail(book.path, thumbnailElement);
        }
    } catch (error) {
        console.log('Could not generate thumbnail for:', book.title);
        // Keep the default icon placeholder
    }
}

// Generate PDF thumbnail
async function generatePDFThumbnail(pdfPath, thumbnailElement) {
    try {
        const pdfjsLib = await loadPDFJSFromCDN();
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        
        const loadingTask = pdfjsLib.getDocument(pdfPath);
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        // Set small size for thumbnail
        const viewport = page.getViewport({ scale: 0.3 });
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        const renderContext = {
            canvasContext: context,
            viewport: viewport
        };
        
        await page.render(renderContext).promise;
        
        // Replace placeholder with thumbnail
        thumbnailElement.innerHTML = `<img class="thumbnail-image" src="${canvas.toDataURL()}" alt="Book thumbnail">`;
        
    } catch (error) {
        console.log('Failed to generate PDF thumbnail:', error);
    }
}

// Generate DOCX thumbnail (simplified version)
async function generateDOCXThumbnail(docxPath, thumbnailElement) {
    try {
        const mammothLib = await loadMammothFromCDN();
        const arrayBuffer = await readFileAsArrayBuffer(docxPath);
        const result = await mammothLib.convertToHtml({ arrayBuffer });
        
        // Create a mini preview of the text content
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = result.value;
        const textContent = tempDiv.textContent || tempDiv.innerText || '';
        const preview = textContent.substring(0, 200) + '...';
        
        thumbnailElement.innerHTML = `
            <div class="docx-thumbnail">
                <div class="docx-preview-text">${preview}</div>
            </div>
        `;
        
    } catch (error) {
        console.log('Failed to generate DOCX thumbnail:', error);
    }
}

// Generate EPUB thumbnail
async function generateEPUBThumbnail(epubPath, thumbnailElement) {
    try {
        // Create a styled EPUB thumbnail with book icon and format indicator
        thumbnailElement.innerHTML = `
            <div class="epub-thumbnail">
                <i class="fas fa-book-open fa-2x" style="color: var(--primary-color); margin-bottom: 0.5rem;"></i>
                <div style="font-size: 0.6rem; color: var(--text-secondary); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
                    EPUB
                </div>
            </div>
        `;
        
    } catch (error) {
        console.log('Failed to generate EPUB thumbnail:', error);
    }
}

// Add hover preview functionality
function addHoverPreview(card, book) {
    let previewTimeout;
    let previewElement;
    
    card.addEventListener('mouseenter', () => {
        previewTimeout = setTimeout(() => {
            showBookPreview(card, book);
        }, 500); // Show preview after 500ms hover
    });
    
    card.addEventListener('mouseleave', () => {
        clearTimeout(previewTimeout);
        hideBookPreview();
    });
}

// Show book preview on hover
function showBookPreview(card, book) {
    // Remove any existing preview
    hideBookPreview();
    
    const preview = document.createElement('div');
    preview.className = 'book-preview-popup';
    preview.innerHTML = `
        <div class="preview-header">
            <h4>${book.title}</h4>
            <span class="preview-format">${book.extension.toUpperCase().substring(1)}</span>
        </div>
        <div class="preview-content">
            <div class="preview-thumbnail-large">
                <div class="thumbnail-placeholder">
                    ${getBookIcon(book.extension)}
                </div>
            </div>
            <div class="preview-details">
                <p><strong>Size:</strong> ${window.electronAPI.formatFileSize(book.size)}</p>
                <p><strong>Last edit:</strong> ${window.electronAPI.formatDate(book.modified)}</p>
                <p><strong>Type:</strong> ${book.extension.toUpperCase().substring(1)}</p>
                ${readingProgress[book.path]?.progress ? `<p><strong>Progresi:</strong> ${Math.round(readingProgress[book.path].progress)}% read</p>` : ''}
                ${favorites.includes(book.path) ? '<p><strong>⭐ Favorite</strong></p>' : ''}
            </div>
        </div>
        <div class="preview-actions">
            <button class="btn btn-primary btn-sm" onclick="openBook(${JSON.stringify(book).replace(/"/g, '&quot;')})">
                <i class="fas fa-book-open"></i> Open Document
            </button>
        </div>
    `;
    
    // Position the preview
    const rect = card.getBoundingClientRect();
    preview.style.position = 'fixed';
    preview.style.left = rect.right + 10 + 'px';
    preview.style.top = rect.top + 'px';
    preview.style.zIndex = '1000';
    
    // Adjust position if preview goes off screen
    const previewRect = preview.getBoundingClientRect();
    if (previewRect.right > window.innerWidth) {
        preview.style.left = rect.left - 320 + 'px'; // Show on left side
    }
    if (previewRect.bottom > window.innerHeight) {
        preview.style.top = window.innerHeight - previewRect.height - 10 + 'px';
    }
    
    document.body.appendChild(preview);
    
    // Generate thumbnail for preview
    const previewThumbnail = preview.querySelector('.preview-thumbnail-large');
    generateBookThumbnail(book, previewThumbnail);
}

// Hide book preview
function hideBookPreview() {
    const existingPreview = document.querySelector('.book-preview-popup');
    if (existingPreview) {
        existingPreview.remove();
    }
}

// Open book for reading
async function openBook(book) {
    try {
        showLoading();
        currentBook = book;
        bookTitle.textContent = book.title;
        
        // Add to last opened
        addToLastOpened(book.path);
        
        showBookReader();
        
        // Load book content based on format
        await loadBookContent(book);
        
        hideLoading();
    } catch (error) {
        console.error('Error opening book:', error);
        hideLoading();
        alert('Error opening book. Please try again.');
    }
}

// Load book content
async function loadBookContent(book) {
    const extension = book.extension.toLowerCase();
    
    if (extension === '.pdf') {
        await loadPDF(book);
    } else if (extension === '.docx') {
        await loadDOCX(book);
    } else if (extension === '.epub') {
        await loadEPUB(book);
    } else {
        // Show error for unsupported file types
        readerContent.innerHTML = `
                                 <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                         <i class="fas fa-exclamation-triangle fa-2x" style="margin-bottom: 1rem;"></i>
                         <h3>Unsupported Format</h3>
                         <p>This file format (${extension.toUpperCase()}) is not supported.</p>
                         <p>Supported formats: PDF, DOCX, EPUB</p>
                         <button onclick="backToLibrary()" class="btn btn-primary" style="margin-top: 1rem;">
                             <i class="fas fa-arrow-left"></i> Back to Library
                         </button>
                     </div>
        `;
        return;
    }
}

// Load PDF
async function loadPDF(book) {
    // Use PDF.js for controlled PDF viewing without download options
    readerContent.innerHTML = `
        <div class="pdf-container">
            <div id="pdfViewer" style="width: 100%; height: 100%;">
                                                      <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                         <i class="fas fa-spinner fa-spin fa-2x" style="margin-bottom: 1rem;"></i>
                         <p>Loading PDF...</p>
                     </div>
            </div>
        </div>
    `;
    
    // Load PDF.js and render the PDF
    await loadPDFWithPDFJS(book.path);
}

// Load PDF using PDF.js
async function loadPDFWithPDFJS(pdfPath) {
    try {
        // Load PDF.js from CDN
        const pdfjsLib = await loadPDFJSFromCDN();
        
        // Set worker path
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        
        // Load the PDF document
        const loadingTask = pdfjsLib.getDocument(pdfPath);
        const pdf = await loadingTask.promise;
        
        // Get the first page
        const page = await pdf.getPage(1);
        
        const pdfViewer = document.getElementById('pdfViewer');
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        // Set canvas dimensions
        const viewport = page.getViewport({ scale: 1.5 });
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        // Render the page
        const renderContext = {
            canvasContext: context,
            viewport: viewport
        };
        
        await page.render(renderContext).promise;
        
        // Clear previous content and add the canvas
        pdfViewer.innerHTML = '';
        pdfViewer.appendChild(canvas);
        
        // Add page navigation controls
        addPDFNavigationControls(pdf, pdfViewer);
        
    } catch (error) {
        console.error('Error loading PDF:', error);
        document.getElementById('pdfViewer').innerHTML = `
            <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                <i class="fas fa-exclamation-triangle fa-2x" style="margin-bottom: 1rem;"></i>
                                 <p>Error loading PDF. Please try again.</p>
                 <p><small>${error.message}</small></p>
                 <div style="margin-top: 1rem;">
                     <button onclick="loadPDFWithPDFJS('${pdfPath}')" class="btn btn-primary">
                         <i class="fas fa-redo"></i> Try Again
                     </button>
                     <button onclick="loadPDFFallback('${pdfPath}')" class="btn btn-secondary" style="margin-left: 0.5rem;">
                         <i class="fas fa-file-pdf"></i> Open in Default App
                     </button>
                 </div>
            </div>
        `;
    }
}

// Load EPUB
async function loadEPUB(book) {
    // Show loading state
    readerContent.innerHTML = `
        <div class="epub-container">
            <div id="epubViewer" style="width: 100%; height: 100%;">
                <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                    <i class="fas fa-spinner fa-spin fa-2x" style="margin-bottom: 1rem;"></i>
                    <p>Loading EPUB...</p>
                </div>
            </div>
        </div>
    `;
    
    // Add timeout to prevent infinite loading
    const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => {
            reject(new Error('EPUB loading timed out after 30 seconds'));
        }, 30000); // 30 second timeout
    });
    
    try {
        // Race between loading and timeout
        await Promise.race([
            loadEPUBWithCustomReader(book.path),
            timeoutPromise
        ]);
    } catch (error) {
        console.error('EPUB loading failed:', error);
        const epubViewer = document.getElementById('epubViewer');
        if (epubViewer) {
            epubViewer.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                    <i class="fas fa-exclamation-triangle fa-2x" style="margin-bottom: 1rem;"></i>
                    <p>Failed to load EPUB</p>
                    <p><small>${error.message}</small></p>
                    <div style="margin-top: 1rem;">
                        <button onclick="loadEPUB(${JSON.stringify(book)})" class="btn btn-primary">
                            <i class="fas fa-redo"></i> Try Again
                        </button>
                    </div>
                </div>
            `;
        }
    }
}

// Load EPUB using custom EPUB reader
async function loadEPUBWithCustomReader(epubPath) {
    try {
        console.log('Starting EPUB loading process...');
        
        // Check if EPUB reader is available
        if (typeof EPUBReader === 'undefined') {
            console.log('EPUBReader not found, loading script...');
            // Load the EPUB reader script
            await loadEPUBReaderScript();
            console.log('EPUB reader script loaded');
        }
        
        const epubViewer = document.getElementById('epubViewer');
        if (!epubViewer) {
            throw new Error('EPUB viewer element not found');
        }
        
        console.log('Creating EPUB reader instance...');
        console.log('EPUB path being passed:', epubPath);
        console.log('EPUB path type:', typeof epubPath);
        
        // Create EPUB reader instance
        const epubReader = new EPUBReader(epubViewer, epubPath);
        
        // Store reference for cleanup
        window.currentEPUBReader = epubReader;
        
        console.log('EPUB reader instance created successfully');
        
    } catch (error) {
        console.error('Error loading EPUB:', error);
        const epubViewer = document.getElementById('epubViewer');
        if (epubViewer) {
            epubViewer.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                    <i class="fas fa-exclamation-triangle fa-2x" style="margin-bottom: 1rem;"></i>
                    <p>Error loading EPUB. Please try again.</p>
                    <p><small>${error.message}</small></p>
                    <div style="margin-top: 1rem;">
                        <button onclick="loadEPUBWithCustomReader('${epubPath}')" class="btn btn-primary">
                            <i class="fas fa-redo"></i> Try Again
                        </button>
                    </div>
                </div>
            `;
        }
    }
}

// Load EPUB reader script
async function loadEPUBReaderScript() {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'epub-reader.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

// Load PDF.js from CDN
async function loadPDFJSFromCDN() {
    return new Promise((resolve, reject) => {
        // Check if PDF.js is already loaded
        if (window.pdfjsLib) {
            resolve(window.pdfjsLib);
            return;
        }
        
        // Load PDF.js script
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
        script.onload = () => {
            // Wait a bit for PDF.js to initialize
            setTimeout(() => {
                if (window.pdfjsLib) {
                    resolve(window.pdfjsLib);
                } else {
                    reject(new Error('PDF.js failed to initialize'));
                }
            }, 100);
        };
        script.onerror = () => reject(new Error('Failed to load PDF.js from CDN'));
        
        document.head.appendChild(script);
    });
}

// Fallback PDF loading - open in default system app
async function loadPDFFallback(pdfPath) {
    try {
        // Try to open the PDF in the default system application
        const link = document.createElement('a');
        link.href = `file://${pdfPath}`;
        link.target = '_blank';
        link.click();
        
        // Show a message
        document.getElementById('pdfViewer').innerHTML = `
            <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                <i class="fas fa-external-link-alt fa-2x" style="margin-bottom: 1rem;"></i>
                                 <p>PDF opened in default application</p>
                 <p><small>Note: This may show download controls in the external viewer</small></p>
                 <button onclick="loadPDFWithPDFJS('${pdfPath}')" class="btn btn-primary" style="margin-top: 1rem;">
                     <i class="fas fa-arrow-left"></i> Try PDF.js Again
                 </button>
            </div>
        `;
    } catch (error) {
        console.error('Error opening PDF in default app:', error);
        document.getElementById('pdfViewer').innerHTML = `
            <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                <i class="fas fa-exclamation-triangle fa-2x" style="margin-bottom: 1rem;"></i>
                                 <p>Unable to open PDF</p>
                 <p><small>${error.message}</small></p>
                 <button onclick="loadPDFWithPDFJS('${pdfPath}')" class="btn btn-primary" style="margin-top: 1rem;">
                     <i class="fas fa-redo"></i> Try Again
                 </button>
            </div>
        `;
    }
}

// Add PDF navigation controls
function addPDFNavigationControls(pdf, container) {
  const navContainer = document.createElement('div');
  navContainer.className = 'pdf-navigation';
  navContainer.style.cssText = `
    position: sticky;
    top: 0;
    background: var(--surface-color);
    padding: 0.75rem;
    border-bottom: 1px solid var(--border-color);
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 0.75rem;
    z-index: 10;
    flex-wrap: wrap;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  `;
  
  // Navigation Group
  const navGroup = document.createElement('div');
  navGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
  
  // Previous/Next buttons
  const prevBtn = document.createElement('button');
  prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
  prevBtn.className = 'btn btn-icon';
  prevBtn.title = 'Previous Page';
  prevBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const nextBtn = document.createElement('button');
  nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
  nextBtn.className = 'btn btn-icon';
  nextBtn.title = 'Next Page';
  nextBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  // Page info and input
  const pageInfo = document.createElement('span');
  pageInfo.style.cssText = 'font-size: 0.875rem; color: var(--text-secondary); font-weight: 500; min-width: 80px; text-align: center;';
  
  const pageInput = document.createElement('input');
  pageInput.type = 'number';
  pageInput.min = '1';
  pageInput.max = pdf.numPages;
  pageInput.style.cssText = 'width: 70px; padding: 0.5rem; text-align: center; border-radius: 6px; border: 1px solid var(--border-color); background: var(--background-color); font-size: 0.875rem;';
  pageInput.placeholder = 'Page';
  
  // Zoom Group
  const zoomGroup = document.createElement('div');
  zoomGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
  
  // Zoom controls
  const zoomOutBtn = document.createElement('button');
  zoomOutBtn.innerHTML = '<i class="fas fa-search-minus"></i>';
  zoomOutBtn.className = 'btn btn-icon';
  zoomOutBtn.title = 'Zoom Out';
  zoomOutBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const zoomInBtn = document.createElement('button');
  zoomInBtn.innerHTML = '<i class="fas fa-search-plus"></i>';
  zoomInBtn.className = 'btn btn-icon';
  zoomInBtn.title = 'Zoom In';
  zoomInBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const zoomInfo = document.createElement('span');
  zoomInfo.style.cssText = 'font-size: 0.875rem; color: var(--text-secondary); font-weight: 500; min-width: 60px; text-align: center;';
  
  // Fit to width/height buttons
  const fitWidthBtn = document.createElement('button');
  fitWidthBtn.innerHTML = '<i class="fas fa-arrows-alt-h"></i>';
  fitWidthBtn.className = 'btn btn-icon';
  fitWidthBtn.title = 'Fit to Width';
  fitWidthBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const fitHeightBtn = document.createElement('button');
  fitHeightBtn.innerHTML = '<i class="fas fa-arrows-alt-v"></i>';
  fitHeightBtn.className = 'btn btn-icon';
  fitHeightBtn.title = 'Fit to Height';
  fitHeightBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const fitPageBtn = document.createElement('button');
  fitPageBtn.innerHTML = '<i class="fas fa-expand-arrows-alt"></i>';
  fitPageBtn.className = 'btn btn-icon';
  fitPageBtn.title = 'Fit to Page';
  fitPageBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  // Search Group
  const searchGroup = document.createElement('div');
  searchGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
  
  // Search controls
  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.placeholder = 'Search in PDF...';
  searchInput.style.cssText = 'padding: 0.5rem 0.75rem; border-radius: 6px; border: 1px solid var(--border-color); min-width: 180px; background: var(--background-color); font-size: 0.875rem;';
  
  const searchBtn = document.createElement('button');
  searchBtn.innerHTML = '<i class="fas fa-search"></i>';
  searchBtn.className = 'btn btn-icon';
  searchBtn.title = 'Search';
  searchBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const searchResultsBtn = document.createElement('button');
  searchResultsBtn.innerHTML = '<i class="fas fa-list"></i>';
  searchResultsBtn.className = 'btn btn-icon';
  searchResultsBtn.title = 'Search Results';
  searchResultsBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  // View options
  const viewGroup = document.createElement('div');
  viewGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
  
  const rotateLeftBtn = document.createElement('button');
  rotateLeftBtn.innerHTML = '<i class="fas fa-undo"></i>';
  rotateLeftBtn.className = 'btn btn-icon';
  rotateLeftBtn.title = 'Rotate Left';
  rotateLeftBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const rotateRightBtn = document.createElement('button');
  rotateRightBtn.innerHTML = '<i class="fas fa-redo"></i>';
  rotateRightBtn.className = 'btn btn-icon';
  rotateRightBtn.title = 'Rotate Right';
  rotateRightBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const presentationBtn = document.createElement('button');
  presentationBtn.innerHTML = '<i class="fas fa-tv"></i>';
  presentationBtn.className = 'btn btn-icon';
  presentationBtn.title = 'Presentation Mode';
  presentationBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  // New enhanced features
  const bookmarkBtn = document.createElement('button');
  bookmarkBtn.innerHTML = '<i class="fas fa-bookmark"></i>';
  bookmarkBtn.className = 'btn btn-icon';
  bookmarkBtn.title = 'Add Bookmark';
  bookmarkBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const notesBtn = document.createElement('button');
  notesBtn.innerHTML = '<i class="fas fa-sticky-note"></i>';
  notesBtn.className = 'btn btn-icon';
  notesBtn.title = 'Add Note';
  notesBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const tocBtn = document.createElement('button');
  tocBtn.innerHTML = '<i class="fas fa-list"></i>';
  tocBtn.className = 'btn btn-icon';
  tocBtn.title = 'Table of Contents';
  tocBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const printBtn = document.createElement('button');
  printBtn.innerHTML = '<i class="fas fa-print"></i>';
  printBtn.className = 'btn btn-icon';
  printBtn.title = 'Print';
  printBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const exportBtn = document.createElement('button');
  exportBtn.innerHTML = '<i class="fas fa-download"></i>';
  exportBtn.className = 'btn btn-icon';
  exportBtn.title = 'Export';
  exportBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const readingModeBtn = document.createElement('button');
  readingModeBtn.innerHTML = '<i class="fas fa-moon"></i>';
  readingModeBtn.className = 'btn btn-icon';
  readingModeBtn.title = 'Toggle Reading Mode';
  readingModeBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  const thumbnailsBtn = document.createElement('button');
  thumbnailsBtn.innerHTML = '<i class="fas fa-th-large"></i>';
  thumbnailsBtn.className = 'btn btn-icon';
  thumbnailsBtn.title = 'Show Thumbnails';
  thumbnailsBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
  
  // Reading progress
  const progressGroup = document.createElement('div');
  progressGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
  
  const progressBar = document.createElement('div');
  progressBar.style.cssText = 'width: 120px; height: 6px; background: var(--border-color); border-radius: 3px; overflow: hidden;';
  
  const progressFill = document.createElement('div');
  progressFill.style.cssText = 'height: 100%; background: var(--primary-color); border-radius: 3px; transition: width 0.3s ease;';
  progressBar.appendChild(progressFill);
  
  const progressText = document.createElement('span');
  progressText.style.cssText = 'font-size: 0.75rem; color: var(--text-secondary); font-weight: 500; min-width: 50px; text-align: center;';
  
  let currentPage = 1;
  let currentZoom = 1.5;
  let currentRotation = 0;
  const totalPages = pdf.numPages;
  
  function updatePageInfo() {
    pageInfo.textContent = `${currentPage} / ${totalPages}`;
    pageInput.value = currentPage;
  }
  
  function updateZoomInfo() {
    zoomInfo.textContent = `${Math.round(currentZoom * 100)}%`;
  }
  
  function updateProgress() {
    const progress = (currentPage / totalPages) * 100;
    progressFill.style.width = `${progress}%`;
    progressText.textContent = `${Math.round(progress)}%`;
    updateReadingProgress(currentBook.path, progress);
  }
  
  function renderPage(pageNum, zoom = currentZoom, rotation = currentRotation) {
    currentPage = pageNum;
    currentZoom = zoom;
    currentRotation = rotation;
    updatePageInfo();
    updateZoomInfo();
    updateProgress();
    
    pdf.getPage(pageNum).then(page => {
      const canvas = document.querySelector('#pdfViewer canvas');
      const context = canvas.getContext('2d');
      
      const viewport = page.getViewport({ scale: zoom, rotation: rotation });
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      
      const renderContext = {
        canvasContext: context,
        viewport: viewport
      };
      
      page.render(renderContext).promise.then(() => {
        container.scrollTop = 0;
      });
    });
  }
  
  // Event listeners
  prevBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      renderPage(currentPage - 1);
    }
  });
  
  nextBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
      renderPage(currentPage + 1);
    }
  });
  
  pageInput.addEventListener('change', () => {
    const pageNum = parseInt(pageInput.value);
    if (pageNum >= 1 && pageNum <= totalPages) {
      renderPage(pageNum);
    }
  });
  
  // Zoom controls
  zoomOutBtn.addEventListener('click', () => {
    currentZoom = Math.max(0.25, currentZoom - 0.25);
    renderPage(currentPage, currentZoom);
  });
  
  zoomInBtn.addEventListener('click', () => {
    currentZoom = Math.min(5.0, currentZoom + 0.25);
    renderPage(currentPage, currentZoom);
  });
  
  // Fit controls
  fitWidthBtn.addEventListener('click', () => {
    // Calculate zoom to fit width
    const containerWidth = container.clientWidth - 40; // Account for padding
    pdf.getPage(currentPage).then(page => {
      const viewport = page.getViewport({ scale: 1 });
      currentZoom = containerWidth / viewport.width;
      renderPage(currentPage, currentZoom);
    });
  });
  
  fitHeightBtn.addEventListener('click', () => {
    // Calculate zoom to fit height
    const containerHeight = container.clientHeight - 100; // Account for toolbar
    pdf.getPage(currentPage).then(page => {
      const viewport = page.getViewport({ scale: 1 });
      currentZoom = containerHeight / viewport.height;
      renderPage(currentPage, currentZoom);
    });
  });
  
  fitPageBtn.addEventListener('click', () => {
    // Calculate zoom to fit entire page
    const containerWidth = container.clientWidth - 40;
    const containerHeight = container.clientHeight - 100;
    pdf.getPage(currentPage).then(page => {
      const viewport = page.getViewport({ scale: 1 });
      const scaleX = containerWidth / viewport.width;
      const scaleY = containerHeight / viewport.height;
      currentZoom = Math.min(scaleX, scaleY);
      renderPage(currentPage, currentZoom);
    });
  });
  
  // Rotation controls
  rotateLeftBtn.addEventListener('click', () => {
    currentRotation = (currentRotation - 90) % 360;
    renderPage(currentPage, currentZoom, currentRotation);
  });
  
  rotateRightBtn.addEventListener('click', () => {
    currentRotation = (currentRotation + 90) % 360;
    renderPage(currentPage, currentZoom, currentRotation);
  });
  
  // Search functionality
  searchBtn.addEventListener('click', () => {
    const searchTerm = searchInput.value.trim();
    if (searchTerm) {
      searchInPDF(pdf, searchTerm, currentPage);
    }
  });
  
  searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      searchBtn.click();
    }
  });
  
  searchResultsBtn.addEventListener('click', () => {
    const searchTerm = searchInput.value.trim();
    if (searchTerm) {
      searchInPDF(pdf, searchTerm, 1, true); // Show all results
    }
  });
  
  // Presentation mode
  presentationBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      container.requestFullscreen();
      presentationBtn.innerHTML = '<i class="fas fa-compress"></i>';
      presentationBtn.title = 'Exit Presentation Mode';
    } else {
      document.exitFullscreen();
      presentationBtn.innerHTML = '<i class="fas fa-tv"></i>';
      presentationBtn.title = 'Presentation Mode';
    }
  });
  
  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target === searchInput) return; // Don't interfere with search input
    
    switch(e.key) {
      case 'ArrowLeft':
        if (currentPage > 1) renderPage(currentPage - 1);
        break;
      case 'ArrowRight':
        if (currentPage < totalPages) renderPage(currentPage + 1);
        break;
      case '+':
      case '=':
        e.preventDefault();
        currentZoom = Math.min(5.0, currentZoom + 0.25);
        renderPage(currentPage, currentZoom);
        break;
      case '-':
        e.preventDefault();
        currentZoom = Math.max(0.25, currentZoom - 0.25);
        renderPage(currentPage, currentZoom);
        break;
      case '0':
        e.preventDefault();
        currentZoom = 1.0;
        renderPage(currentPage, currentZoom);
        break;
      case 'f':
        e.preventDefault();
        fitPageBtn.click();
        break;
      case 'w':
        e.preventDefault();
        fitWidthBtn.click();
        break;
      case 'h':
        e.preventDefault();
        fitHeightBtn.click();
        break;
    }
  });
  
  // Disable buttons when at limits
  function updateButtonStates() {
    prevBtn.disabled = currentPage <= 1;
    nextBtn.disabled = currentPage >= totalPages;
    zoomOutBtn.disabled = currentZoom <= 0.25;
    zoomInBtn.disabled = currentZoom >= 5.0;
  }
  
  // Add all controls to their groups
  navGroup.appendChild(prevBtn);
  navGroup.appendChild(pageInput);
  navGroup.appendChild(pageInfo);
  navGroup.appendChild(nextBtn);
  
  zoomGroup.appendChild(zoomOutBtn);
  zoomGroup.appendChild(zoomInfo);
  zoomGroup.appendChild(zoomInBtn);
  zoomGroup.appendChild(fitWidthBtn);
  zoomGroup.appendChild(fitHeightBtn);
  zoomGroup.appendChild(fitPageBtn);
  
  searchGroup.appendChild(searchInput);
  searchGroup.appendChild(searchBtn);
  searchGroup.appendChild(searchResultsBtn);
  
  viewGroup.appendChild(rotateLeftBtn);
  viewGroup.appendChild(rotateRightBtn);
  viewGroup.appendChild(presentationBtn);
  
  progressGroup.appendChild(progressBar);
  progressGroup.appendChild(progressText);
  
  // Add all groups to navigation
  navContainer.appendChild(navGroup);
  navContainer.appendChild(zoomGroup);
  navContainer.appendChild(searchGroup);
  navContainer.appendChild(viewGroup);
  navContainer.appendChild(progressGroup);
  
  // Add new enhanced features group
  const enhancedGroup = document.createElement('div');
  enhancedGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
  
  enhancedGroup.appendChild(bookmarkBtn);
  enhancedGroup.appendChild(notesBtn);
  enhancedGroup.appendChild(tocBtn);
  enhancedGroup.appendChild(printBtn);
  enhancedGroup.appendChild(exportBtn);
  enhancedGroup.appendChild(readingModeBtn);
  enhancedGroup.appendChild(thumbnailsBtn);
  
  navContainer.appendChild(enhancedGroup);
  
  // Insert navigation at the top
  container.insertBefore(navContainer, container.firstChild);
  
  // Initialize
  updatePageInfo();
  updateZoomInfo();
  updateProgress();
  updateButtonStates();
  
  // Enhanced features event listeners
  bookmarkBtn.addEventListener('click', () => {
    addBookmark(currentPage, pdf);
  });
  
  notesBtn.addEventListener('click', () => {
    addNote(currentPage, pdf);
  });
  
  tocBtn.addEventListener('click', () => {
    showTableOfContents(pdf);
  });
  
  printBtn.addEventListener('click', () => {
    printPDF(pdf);
  });
  
  exportBtn.addEventListener('click', () => {
    exportPDF(pdf);
  });
  
  readingModeBtn.addEventListener('click', () => {
    toggleReadingMode();
  });
  
  thumbnailsBtn.addEventListener('click', () => {
    showThumbnails(pdf);
  });
}

// Enhanced search within PDF
async function searchInPDF(pdf, searchTerm, startPage = 1, showAllResults = false) {
    try {
        const results = [];
        
        // Show loading indicator
        const loadingModal = showSearchLoading(searchTerm);
        
        // Search through all pages
        for (let pageNum = startPage; pageNum <= pdf.numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => item.str).join(' ');
            
            if (pageText.toLowerCase().includes(searchTerm.toLowerCase())) {
                results.push({
                    page: pageNum,
                    text: pageText.substring(
                        Math.max(0, pageText.toLowerCase().indexOf(searchTerm.toLowerCase()) - 50),
                        Math.min(pageText.length, pageText.toLowerCase().indexOf(searchTerm.toLowerCase()) + searchTerm.length + 50)
                    ),
                    highlight: searchTerm
                });
            }
        }
        
        // Hide loading indicator
        if (loadingModal) {
            loadingModal.remove();
        }
        
        if (showAllResults) {
            showSearchResults(results, searchTerm);
        } else if (results.length > 0) {
            // Navigate to first result
            const firstResult = results[0];
            renderPage(firstResult.page);
            highlightSearchResult(firstResult);
        } else {
            showNotification('No search results found', 'info');
        }
        
    } catch (error) {
        console.error('Error searching PDF:', error);
        showNotification('Error searching PDF', 'error');
    }
}

// Show search loading modal
function showSearchLoading(searchTerm) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Searching PDF...</h3>
            </div>
            <div class="modal-body">
                <div style="text-align: center; padding: 2rem;">
                    <i class="fas fa-search fa-spin fa-2x" style="margin-bottom: 1rem; color: var(--primary-color);"></i>
                    <p>Searching for: <strong>"${searchTerm}"</strong></p>
                    <p>Please wait while we search through all pages...</p>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    return modal;
}

// Show search results
function showSearchResults(results, searchTerm) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 800px; max-height: 80vh;">
            <div class="modal-header">
                <h3>Search Results for "${searchTerm}"</h3>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <div style="margin-bottom: 1rem;">
                    <p>Found <strong>${results.length}</strong> results across ${new Set(results.map(r => r.page)).size} pages</p>
                </div>
                <div style="max-height: 400px; overflow-y: auto;">
                    ${results.map((result, index) => `
                        <div class="search-result-item" style="padding: 0.75rem; border: 1px solid var(--border-color); border-radius: 6px; margin-bottom: 0.5rem; cursor: pointer;" onclick="navigateToPage(${result.page})">
                            <div style="font-weight: 600; color: var(--primary-color); margin-bottom: 0.25rem;">
                                Page ${result.page}
                            </div>
                            <div style="font-size: 0.875rem; color: var(--text-secondary);">
                                ...${result.text}...
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

// Highlight search result
function highlightSearchResult(result) {
    showNotification(`Navigated to page ${result.page}`, 'success');
}

// Navigate to specific page
function navigateToPage(pageNum) {
    if (window.currentPDF && window.currentPDFViewer) {
        // Find and call the renderPage function from the current PDF viewer
        const pdfViewer = document.querySelector('#pdfViewer');
        if (pdfViewer && pdfViewer._renderPage) {
            pdfViewer._renderPage(pageNum);
        }
    }
}

// Enhanced PDF features
function addBookmark(pageNum, pdf) {
    const bookmark = {
        page: pageNum,
        timestamp: new Date().toISOString(),
        title: `Page ${pageNum}`,
        description: `Bookmark added on ${new Date().toLocaleString()}`
    };
    
    // Store bookmark in localStorage
    const bookmarks = JSON.parse(localStorage.getItem('pdfBookmarks') || '{}');
    const pdfId = pdf.fingerprints[0] || 'unknown';
    if (!bookmarks[pdfId]) bookmarks[pdfId] = [];
    bookmarks[pdfId].push(bookmark);
    localStorage.setItem('pdfBookmarks', JSON.stringify(bookmarks));
    
    showNotification(`Bookmark added for page ${pageNum}`, 'success');
}

function addNote(pageNum, pdf) {
    const noteText = prompt('Enter your note for this page:');
    if (noteText) {
        const note = {
            page: pageNum,
            text: noteText,
            timestamp: new Date().toISOString()
        };
        
        // Store note in localStorage
        const notes = JSON.parse(localStorage.getItem('pdfNotes') || '{}');
        const pdfId = pdf.fingerprints[0] || 'unknown';
        if (!notes[pdfId]) notes[pdfId] = [];
        notes[pdfId].push(note);
        localStorage.setItem('pdfNotes', JSON.stringify(notes));
        
        showNotification(`Note added for page ${pageNum}`, 'success');
    }
}

function showTableOfContents(pdf) {
    // Try to extract outline from PDF
    pdf.getOutline().then(outline => {
        if (outline && outline.length > 0) {
            showOutlineModal(outline);
        } else {
            showNotification('No table of contents available for this PDF', 'info');
        }
    }).catch(() => {
        showNotification('No table of contents available for this PDF', 'info');
    });
}

function showOutlineModal(outline) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 600px; max-height: 80vh;">
            <div class="modal-header">
                <h3>Table of Contents</h3>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <div style="max-height: 400px; overflow-y: auto;">
                    ${renderOutline(outline)}
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function renderOutline(outline, level = 0) {
    return outline.map(item => `
        <div style="padding-left: ${level * 20}px; margin-bottom: 0.5rem;">
            <div style="cursor: pointer; padding: 0.5rem; border-radius: 4px; transition: background 0.2s ease;" 
                 onmouseenter="this.style.background='var(--background-color)'" 
                 onmouseleave="this.style.background='transparent'"
                 onclick="navigateToPage(${item.dest[0]})">
                <i class="fas fa-file-text" style="margin-right: 0.5rem; color: var(--primary-color);"></i>
                ${item.title}
            </div>
            ${item.items ? renderOutline(item.items, level + 1) : ''}
        </div>
    `).join('');
}

function printPDF(pdf) {
    // Create a print-friendly version
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
            <head>
                <title>Print PDF</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .print-header { text-align: center; margin-bottom: 20px; }
                    .print-info { margin-bottom: 20px; }
                </style>
            </head>
            <body>
                <div class="print-header">
                    <h2>PDF Document</h2>
                </div>
                <div class="print-info">
                    <p><strong>Total Pages:</strong> ${pdf.numPages}</p>
                    <p><strong>Print Date:</strong> ${new Date().toLocaleString()}</p>
                </div>
                <p>This document contains ${pdf.numPages} pages. Please use your PDF viewer's print function to print the actual content.</p>
            </body>
        </html>
    `);
    printWindow.document.close();
    printWindow.print();
}

function exportPDF(pdf) {
    showNotification('Export functionality requires PDF.js extensions. Opening in default viewer...', 'info');
    // Fallback to opening in default viewer
    const link = document.createElement('a');
    link.href = `file://${currentBook.path}`;
    link.target = '_blank';
    link.click();
}

function toggleReadingMode() {
    const container = document.querySelector('.pdf-container');
    if (container) {
        container.classList.toggle('reading-mode');
        const isReadingMode = container.classList.contains('reading-mode');
        
        if (isReadingMode) {
            container.style.background = '#f8f9fa';
            container.style.color = '#2c3e50';
        } else {
            container.style.background = '';
            container.style.color = '';
        }
        
        showNotification(`Reading mode ${isReadingMode ? 'enabled' : 'disabled'}`, 'success');
    }
}

function showThumbnails(pdf) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 90vw; max-height: 90vh;">
            <div class="modal-header">
                <h3>Page Thumbnails</h3>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 1rem; max-height: 60vh; overflow-y: auto;">
                    ${generateThumbnailsGrid(pdf)}
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function generateThumbnailsGrid(pdf) {
    let thumbnailsHTML = '';
    const totalPages = Math.min(pdf.numPages, 50); // Limit to first 50 pages for performance
    
    for (let i = 1; i <= totalPages; i++) {
        thumbnailsHTML += `
            <div style="text-align: center; cursor: pointer; padding: 0.5rem; border: 1px solid var(--border-color); border-radius: 6px; transition: all 0.2s ease;" 
                 onmouseenter="this.style.borderColor='var(--primary-color)'" 
                 onmouseleave="this.style.borderColor='var(--border-color)'"
                 onclick="navigateToPage(${i}); this.closest('.modal').remove();">
                <div style="width: 120px; height: 160px; background: var(--background-color); border-radius: 4px; display: flex; align-items: center; justify-content: center; margin-bottom: 0.5rem;">
                    <i class="fas fa-file-pdf" style="font-size: 2rem; color: var(--primary-color);"></i>
                </div>
                <div style="font-size: 0.75rem; color: var(--text-secondary);">Page ${i}</div>
            </div>
        `;
    }
    
    if (pdf.numPages > 50) {
        thumbnailsHTML += `
            <div style="text-align: center; padding: 0.5rem; color: var(--text-secondary);">
                <i class="fas fa-ellipsis-h"></i><br>
                And ${pdf.numPages - 50} more pages...
            </div>
        `;
    }
    
    return thumbnailsHTML;
}

// Show enhanced search results
function showSearchResults(results, searchTerm) {
    const resultsDiv = document.createElement('div');
    resultsDiv.className = 'pdf-search-results';
    resultsDiv.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: var(--surface-color);
        border: 1px solid var(--border-color);
        border-radius: 12px;
        padding: 1.5rem;
        max-width: 700px;
        width: 90%;
        max-height: 80vh;
        overflow-y: auto;
        z-index: 1000;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    `;
    
    const header = document.createElement('div');
    header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; border-bottom: 1px solid var(--border-color); padding-bottom: 1rem;';
    
    const title = document.createElement('h3');
    title.textContent = `Search Results for "${searchTerm}"`;
    title.style.cssText = 'margin: 0; color: var(--text-primary); font-size: 1.25rem;';
    
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '<i class="fas fa-times"></i>';
    closeBtn.className = 'btn btn-icon';
    closeBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    closeBtn.onclick = () => resultsDiv.remove();
    
    header.appendChild(title);
    header.appendChild(closeBtn);
    
    const summary = document.createElement('div');
    summary.style.cssText = 'margin-bottom: 1.5rem; padding: 1rem; background: var(--background-color); border-radius: 8px; border-left: 4px solid var(--primary-color);';
    
    const resultsCount = document.createElement('p');
    resultsCount.innerHTML = `<strong>${results.length}</strong> result${results.length > 1 ? 's' : ''} found across <strong>${new Set(results.map(r => r.page)).size}</strong> page${new Set(results.map(r => r.page)).size > 1 ? 's' : ''}`;
    resultsCount.style.cssText = 'margin: 0; color: var(--text-secondary); font-size: 0.875rem;';
    
    summary.appendChild(resultsCount);
    
    const resultsList = document.createElement('div');
    resultsList.className = 'search-results-list';
    resultsList.style.cssText = 'margin-bottom: 1.5rem;';
    
    results.forEach((result, index) => {
        const resultItem = document.createElement('div');
        resultItem.className = 'search-result-item';
        resultItem.style.cssText = `
            padding: 1rem;
            border: 1px solid var(--border-color);
            border-radius: 8px;
            margin-bottom: 0.75rem;
            background: var(--background-color);
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        
        resultItem.onmouseenter = () => {
            resultItem.style.background = 'var(--primary-color)';
            resultItem.style.color = 'white';
            resultItem.style.transform = 'translateY(-2px)';
            resultItem.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
        };
        
        resultItem.onmouseleave = () => {
            resultItem.style.background = 'var(--background-color)';
            resultItem.style.color = 'var(--text-primary)';
            resultItem.style.transform = 'translateY(0)';
            resultItem.style.boxShadow = 'none';
        };
        
        const pageInfo = document.createElement('div');
        pageInfo.style.cssText = 'font-weight: 600; margin-bottom: 0.5rem; color: var(--primary-color); display: flex; align-items: center; gap: 0.5rem;';
        pageInfo.innerHTML = `<i class="fas fa-file-alt"></i> Page ${result.page}`;
        
        const textPreview = document.createElement('div');
        textPreview.style.cssText = 'font-size: 0.875rem; line-height: 1.5; color: var(--text-secondary);';
        
        // Highlight the search term in the preview
        let previewText = result.text;
        if (result.matchIndex !== undefined) {
            const before = previewText.substring(0, result.matchIndex);
            const match = previewText.substring(result.matchIndex, result.matchIndex + searchTerm.length);
            const after = previewText.substring(result.matchIndex + searchTerm.length);
            previewText = `${before}<mark style="background: var(--primary-color); color: white; padding: 0 2px; border-radius: 2px;">${match}</mark>${after}`;
        }
        
        textPreview.innerHTML = `...${previewText}...`;
        
        resultItem.appendChild(pageInfo);
        resultItem.appendChild(textPreview);
        
        resultItem.onclick = () => {
            // Navigate to the page
            goToPage(result.page);
            resultsDiv.remove();
        };
        
        resultsList.appendChild(resultItem);
    });
    
    const actions = document.createElement('div');
    actions.style.cssText = 'display: flex; gap: 1rem; justify-content: flex-end;';
    
    const exportBtn = document.createElement('button');
    exportBtn.innerHTML = '<i class="fas fa-download"></i> Export Results';
    exportBtn.className = 'btn btn-secondary';
    exportBtn.onclick = () => exportSearchResults(results, searchTerm);
    
    const closeButton = document.createElement('button');
    closeButton.innerHTML = '<i class="fas fa-times"></i> Close';
    closeButton.className = 'btn btn-primary';
    closeButton.onclick = () => resultsDiv.remove();
    
    actions.appendChild(exportBtn);
    actions.appendChild(closeButton);
    
    resultsDiv.appendChild(header);
    resultsDiv.appendChild(summary);
    resultsDiv.appendChild(resultsList);
    resultsDiv.appendChild(actions);
    
    document.body.appendChild(resultsDiv);
}

// Go to specific page (for search results)
function goToPage(pageNum) {
    const pageInput = document.querySelector('.pdf-navigation input[type="number"]');
    if (pageInput) {
        pageInput.value = pageNum;
        pageInput.dispatchEvent(new Event('change'));
    }
    
    // Remove search results
    const resultsDiv = document.querySelector('.pdf-search-results');
    if (resultsDiv) {
        resultsDiv.remove();
    }
}

// Show search loading modal
function showSearchLoading(searchTerm) {
    const loadingModal = document.createElement('div');
    loadingModal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 1000;
        display: flex;
        justify-content: center;
        align-items: center;
    `;
    
    const loadingContent = document.createElement('div');
    loadingContent.style.cssText = `
        background: var(--surface-color);
        border-radius: 12px;
        padding: 2rem;
        text-align: center;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    `;
    
    const spinner = document.createElement('div');
    spinner.innerHTML = '<i class="fas fa-spinner fa-spin fa-2x" style="color: var(--primary-color); margin-bottom: 1rem;"></i>';
    
    const loadingText = document.createElement('p');
    loadingText.textContent = `Searching for "${searchTerm}"...`;
    loadingText.style.cssText = 'color: var(--text-secondary); margin: 0;';
    
    loadingContent.appendChild(spinner);
    loadingContent.appendChild(loadingText);
    loadingModal.appendChild(loadingContent);
    document.body.appendChild(loadingModal);
    
    return loadingModal;
}

// Show no search results
function showNoSearchResults(searchTerm) {
    const noResultsModal = document.createElement('div');
    noResultsModal.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: var(--surface-color);
        border-radius: 12px;
        padding: 2rem;
        text-align: center;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        z-index: 1000;
    `;
    
    const icon = document.createElement('div');
    icon.innerHTML = '<i class="fas fa-search fa-2x" style="color: var(--text-secondary); margin-bottom: 1rem;"></i>';
    
    const title = document.createElement('h3');
    title.textContent = 'No Results Found';
    title.style.cssText = 'margin: 0 0 0.5rem 0; color: var(--text-secondary);';
    
    const message = document.createElement('p');
    message.textContent = `No results found for "${searchTerm}". Try different keywords or check spelling.`;
    message.style.cssText = 'color: var(--text-secondary); margin: 0 0 1.5rem 0;';
    
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '<i class="fas fa-times"></i> Close';
    closeBtn.className = 'btn btn-primary';
    closeBtn.onclick = () => noResultsModal.remove();
    
    noResultsModal.appendChild(icon);
    noResultsModal.appendChild(title);
    noResultsModal.appendChild(message);
    noResultsModal.appendChild(closeBtn);
    document.body.appendChild(noResultsModal);
    
    // Auto-close after 5 seconds
    setTimeout(() => {
        if (noResultsModal.parentNode) {
            noResultsModal.remove();
        }
    }, 5000);
}

// Show search error
function showSearchError(error) {
    const errorModal = document.createElement('div');
    errorModal.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: var(--surface-color);
        border-radius: 12px;
        padding: 2rem;
        text-align: center;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        z-index: 1000;
    `;
    
    const icon = document.createElement('div');
    icon.innerHTML = '<i class="fas fa-exclamation-triangle fa-2x" style="color: #e74c3c; margin-bottom: 1rem;"></i>';
    
    const title = document.createElement('h3');
    title.textContent = 'Search Error';
    title.style.cssText = 'margin: 0 0 0.5rem 0; color: var(--text-primary);';
    
    const message = document.createElement('p');
    message.textContent = 'An error occurred while searching. Please try again.';
    message.style.cssText = 'color: var(--text-secondary); margin: 0 0 1rem 0;';
    
    const errorDetails = document.createElement('details');
    errorDetails.style.cssText = 'text-align: left; margin-bottom: 1.5rem;';
    
    const summary = document.createElement('summary');
    summary.textContent = 'Error Details';
    summary.style.cssText = 'cursor: pointer; color: var(--text-secondary); font-size: 0.875rem;';
    
    const errorText = document.createElement('p');
    errorText.textContent = error.message || 'Unknown error';
    errorText.style.cssText = 'color: var(--text-secondary); font-size: 0.875rem; margin: 0.5rem 0 0 0; font-family: monospace; background: var(--background-color); padding: 0.5rem; border-radius: 4px;';
    
    errorDetails.appendChild(summary);
    errorDetails.appendChild(errorText);
    
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '<i class="fas fa-times"></i> Close';
    closeBtn.className = 'btn btn-primary';
    closeBtn.onclick = () => errorModal.remove();
    
    errorModal.appendChild(icon);
    errorModal.appendChild(title);
    errorModal.appendChild(message);
    errorModal.appendChild(errorDetails);
    errorModal.appendChild(closeBtn);
    document.body.appendChild(errorModal);
}

// Export search results
function exportSearchResults(results, searchTerm) {
    const data = {
        searchTerm: searchTerm,
        timestamp: new Date().toISOString(),
        totalResults: results.length,
        results: results.map(r => ({
            page: r.page,
            text: r.text,
            matchIndex: r.matchIndex
        }))
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `search-results-${searchTerm}-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}













// Load DOCX
async function loadDOCX(book) {
    // Show loading state
    readerContent.innerHTML = `
        <div class="docx-container">
            <div id="docxViewer" style="width: 100%; height: 100%;">
                                 <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                     <i class="fas fa-spinner fa-spin fa-2x" style="margin-bottom: 1rem;"></i>
                     <p>Loading the DOCX...</p>
                 </div>
            </div>
        </div>
    `;
    
    // Load DOCX with mammoth.js (no download capability)
    await loadDOCXWithMammoth(book.path);
}

// Load DOCX using mammoth.js
async function loadDOCXWithMammoth(docxPath) {
    try {
        // Load mammoth.js from CDN
        const mammothLib = await loadMammothFromCDN();
        
        // Read the DOCX file
        const arrayBuffer = await readFileAsArrayBuffer(docxPath);
        
        // Convert DOCX to HTML
        const result = await mammothLib.convertToHtml({ arrayBuffer });
        
        // Display the converted HTML
        const docxViewer = document.getElementById('docxViewer');
        docxViewer.innerHTML = `
            <div class="docx-content">
                <div class="docx-text">
                    ${result.value}
                </div>
            </div>
        `;
        
        // Add DOCX-specific styles
        addDOCXStyles();
        
        // Add comprehensive DOCX toolbar
        addDOCXToolbar(docxViewer, result.value);
        
    } catch (error) {
        console.error('Error loading DOCX:', error);
        document.getElementById('docxViewer').innerHTML = `
            <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                <i class="fas fa-exclamation-triangle fa-2x" style="margin-bottom: 1rem;"></i>
                <p>Error while loading the DOCX. Please try again.</p>
                <p><small>${error.message}</small></p>
                <div style="margin-top: 1rem;">
                    <button onclick="loadDOCXWithMammoth('${docxPath}')" class="btn btn-primary">
                        <i class="fas fa-redo"></i> Try Again
                    </button>
                </div>
            </div>
        `;
    }
}

// Load mammoth.js from CDN
async function loadMammothFromCDN() {
    return new Promise((resolve, reject) => {
        // Check if mammoth.js is already loaded
        if (window.mammoth) {
            resolve(window.mammoth);
            return;
        }
        
        // Load mammoth.js script
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
        script.onload = () => {
            // Wait for mammoth.js to initialize
            setTimeout(() => {
                if (window.mammoth) {
                    resolve(window.mammoth);
                } else {
                    reject(new Error('Mammoth.js failed to initialize'));
                }
            }, 100);
        };
        script.onerror = () => reject(new Error('Failed to load mammoth.js from CDN'));
        
        document.head.appendChild(script);
    });
}

// Read file as ArrayBuffer (for mammoth.js)
async function readFileAsArrayBuffer(filePath) {
    try {
        // Use Electron's IPC to read the file from main process
        const arrayBuffer = await window.electronAPI.readFileAsArrayBuffer(filePath);
        return arrayBuffer;
    } catch (error) {
        throw new Error(`Failed to read file: ${error.message}`);
    }
}

// Add DOCX-specific styles
function addDOCXStyles() {
    const style = document.createElement('style');
    style.textContent = `
        .docx-content {
            padding: 2rem;
            max-width: 800px;
            margin: 0 auto;
        }
        
        .docx-text {
            line-height: 1.8;
            font-size: 1.1rem;
        }
        
        .docx-text h1, .docx-text h2, .docx-text h3 {
            margin: 2rem 0 1rem 0;
            color: var(--text-primary);
        }
        
        .docx-text p {
            margin-bottom: 1rem;
            text-align: justify;
        }
        
        .docx-text table {
            border-collapse: collapse;
            width: 100%;
            margin: 1rem 0;
        }
        
        .docx-text th, .docx-text td {
            border: 1px solid var(--border-color);
            padding: 0.5rem;
            text-align: left;
        }
        
        .docx-text th {
            background: var(--surface-color);
            font-weight: 600;
        }
        
        .docx-text ul, .docx-text ol {
            margin: 1rem 0;
            padding-left: 2rem;
        }
        
        .docx-text li {
            margin-bottom: 0.5rem;
        }
        
        .docx-text blockquote {
            border-left: 4px solid var(--primary-color);
            margin: 1rem 0;
            padding-left: 1rem;
            font-style: italic;
            color: var(--text-secondary);
        }
        
        /* DOCX Toolbar Styles */
        .docx-toolbar {
            position: sticky;
            top: 0;
            background: var(--surface-color);
            border-bottom: 1px solid var(--border-color);
            padding: 0.75rem;
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 0.75rem;
            flex-wrap: wrap;
            z-index: 10;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .docx-toolbar > div {
            background: var(--background-color);
            border-radius: 8px;
            padding: 0.5rem;
            border: 1px solid var(--border-color);
            transition: all 0.2s ease;
        }
        
        .docx-toolbar > div:hover {
            border-color: var(--primary-color);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }
        
        .docx-toolbar button {
            transition: all 0.2s ease;
        }
        
        .docx-toolbar button:hover:not(:disabled) {
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }
        
        .docx-toolbar input {
            transition: all 0.2s ease;
        }
        
        .docx-toolbar input:focus {
            border-color: var(--primary-color);
            box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
            outline: none;
        }
        
        .docx-toolbar button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        
        .docx-toolbar button:disabled:hover {
            background-color: transparent;
        }
        
        /* Reading mode styles */
        .docx-content.reading-mode {
            background: #f8f9fa;
            color: #2c3e50;
        }
        
        .docx-content.reading-mode .docx-text {
            font-family: 'Georgia', serif;
            line-height: 2;
        }
    `;
    document.head.appendChild(style);
}

// Add comprehensive DOCX toolbar
function addDOCXToolbar(container, content) {
    const toolbar = document.createElement('div');
    toolbar.className = 'docx-toolbar';
    
    // Navigation Group
    const navGroup = document.createElement('div');
    navGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
    
    const scrollTopBtn = document.createElement('button');
    scrollTopBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
    scrollTopBtn.className = 'btn btn-icon';
    scrollTopBtn.title = 'Scroll to Top';
    scrollTopBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    const scrollBottomBtn = document.createElement('button');
    scrollBottomBtn.innerHTML = '<i class="fas fa-arrow-down"></i>';
    scrollBottomBtn.className = 'btn btn-icon';
    scrollBottomBtn.title = 'Scroll to Bottom';
    scrollBottomBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    // Zoom Group
    const zoomGroup = document.createElement('div');
    zoomGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
    
    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.innerHTML = '<i class="fas fa-search-minus"></i>';
    zoomOutBtn.className = 'btn btn-icon';
    zoomOutBtn.title = 'Zoom Out';
    zoomOutBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    const zoomInBtn = document.createElement('button');
    zoomInBtn.innerHTML = '<i class="fas fa-search-plus"></i>';
    zoomInBtn.className = 'btn btn-icon';
    zoomInBtn.title = 'Zoom In';
    zoomInBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    const zoomInfo = document.createElement('span');
    zoomInfo.style.cssText = 'font-size: 0.875rem; color: var(--text-secondary); font-weight: 500; min-width: 60px; text-align: center;';
    
    // Font Group
    const fontGroup = document.createElement('div');
    fontGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
    
    const fontSizeLabel = document.createElement('span');
    fontSizeLabel.textContent = 'Size:';
    fontSizeLabel.style.cssText = 'font-size: 0.875rem; color: var(--text-secondary); font-weight: 500;';
    
    const fontSizeSelect = document.createElement('select');
    fontSizeSelect.style.cssText = 'padding: 0.25rem 0.5rem; border-radius: 4px; border: 1px solid var(--border-color); background: var(--background-color); font-size: 0.875rem;';
    fontSizeSelect.innerHTML = `
        <option value="0.875">Small</option>
        <option value="1.1" selected>Normal</option>
        <option value="1.3">Large</option>
        <option value="1.5">Extra Large</option>
    `;
    
    const fontFamilyLabel = document.createElement('span');
    fontFamilyLabel.textContent = 'Family:';
    fontFamilyLabel.style.cssText = 'font-size: 0.875rem; color: var(--text-secondary); font-weight: 500; margin-left: 0.5rem;';
    
    const fontFamilySelect = document.createElement('select');
    fontFamilySelect.style.cssText = 'padding: 0.25rem 0.5rem; border-radius: 4px; border: 1px solid var(--border-color); background: var(--background-color); font-size: 0.875rem;';
    fontFamilySelect.innerHTML = `
        <option value="system">System Default</option>
        <option value="serif">Serif</option>
        <option value="sans-serif">Sans Serif</option>
        <option value="monospace">Monospace</option>
        <option value="open-dyslexic">Open Dyslexic</option>
    `;
    
    // Search Group
    const searchGroup = document.createElement('div');
    searchGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
    
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = 'Search in document...';
    searchInput.style.cssText = 'padding: 0.5rem 0.75rem; border-radius: 6px; border: 1px solid var(--border-color); min-width: 180px; background: var(--background-color); font-size: 0.875rem;';
    
    const searchBtn = document.createElement('button');
    searchBtn.innerHTML = '<i class="fas fa-search"></i>';
    searchBtn.className = 'btn btn-icon';
    searchBtn.title = 'Search';
    searchBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    const searchResultsBtn = document.createElement('button');
    searchResultsBtn.innerHTML = '<i class="fas fa-list"></i>';
    searchResultsBtn.className = 'btn btn-icon';
    searchResultsBtn.title = 'Search Results';
    searchResultsBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    // View Options Group
    const viewGroup = document.createElement('div');
    viewGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
    
    const fullscreenBtn = document.createElement('button');
    fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i>';
    fullscreenBtn.className = 'btn btn-icon';
    fullscreenBtn.title = 'Toggle Fullscreen';
    fullscreenBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    // Tools Group
    const toolsGroup = document.createElement('div');
    toolsGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
    
    const printBtn = document.createElement('button');
    printBtn.innerHTML = '<i class="fas fa-print"></i>';
    printBtn.className = 'btn btn-icon';
    printBtn.title = 'Print';
    printBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    const exportBtn = document.createElement('button');
    exportBtn.innerHTML = '<i class="fas fa-download"></i>';
    exportBtn.className = 'btn btn-icon';
    exportBtn.title = 'Export';
    exportBtn.style.cssText = 'width: 36px; height: 36px; border-radius: 6px;';
    
    // Progress Group
    const progressGroup = document.createElement('div');
    progressGroup.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem; border-radius: 6px; background: var(--background-color);';
    
    const progressBar = document.createElement('div');
    progressBar.style.cssText = 'width: 120px; height: 6px; background: var(--border-color); border-radius: 3px; overflow: hidden;';
    
    const progressFill = document.createElement('div');
    progressFill.style.cssText = 'height: 100%; background: var(--primary-color); border-radius: 3px; transition: width 0.3s ease;';
    progressBar.appendChild(progressFill);
    
    const progressText = document.createElement('span');
    progressText.style.cssText = 'font-size: 0.75rem; color: var(--text-secondary); font-weight: 500; min-width: 50px; text-align: center;';
    
    // Variables
    let currentZoom = 1.1;
    let currentFontSize = 1.1;
    let currentFontFamily = 'system';
    let isFullscreen = false;
    
    // Functions
    function updateZoomInfo() {
        zoomInfo.textContent = `${Math.round(currentZoom * 100)}%`;
    }
    
    function updateProgress() {
        const scrollTop = container.scrollTop;
        const scrollHeight = container.scrollHeight - container.clientHeight;
        const progress = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
        progressFill.style.width = `${progress}%`;
        progressText.textContent = `${Math.round(progress)}%`;
    }
    
    function updateFont() {
        const docxText = container.querySelector('.docx-text');
        if (docxText) {
            docxText.style.fontSize = `${currentFontSize}rem`;
            
            // Apply font family
            switch (currentFontFamily) {
                case 'serif':
                    docxText.style.fontFamily = 'Georgia, "Times New Roman", serif';
                    break;
                case 'sans-serif':
                    docxText.style.fontFamily = 'Arial, Helvetica, sans-serif';
                    break;
                case 'monospace':
                    docxText.style.fontFamily = '"Courier New", Courier, monospace';
                    break;
                case 'open-dyslexic':
                    docxText.style.fontFamily = '"Open Dyslexic", Arial, sans-serif';
                    break;
                default:
                    docxText.style.fontFamily = 'inherit';
            }
        }
    }
    
    // Event Listeners
    scrollTopBtn.addEventListener('click', () => {
        container.scrollTo({ top: 0, behavior: 'smooth' });
    });
    
    scrollBottomBtn.addEventListener('click', () => {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    });
    
    zoomOutBtn.addEventListener('click', () => {
        currentZoom = Math.max(0.5, currentZoom - 0.1);
        updateZoomInfo();
        updateFont();
    });
    
    zoomInBtn.addEventListener('click', () => {
        currentZoom = Math.min(3.0, currentZoom + 0.1);
        updateZoomInfo();
        updateFont();
    });
    
    fontSizeSelect.addEventListener('change', () => {
        currentFontSize = parseFloat(fontSizeSelect.value);
        updateFont();
    });
    
    fontFamilySelect.addEventListener('change', () => {
        currentFontFamily = fontFamilySelect.value;
        updateFont();
    });
    
    searchBtn.addEventListener('click', () => {
        const searchTerm = searchInput.value.trim();
        if (searchTerm) {
            searchInDOCX(content, searchTerm);
        }
    });
    
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            searchBtn.click();
        }
    });
    
    searchResultsBtn.addEventListener('click', () => {
        const searchTerm = searchInput.value.trim();
        if (searchTerm) {
            searchInDOCX(content, searchTerm, true);
        }
    });
    
    fullscreenBtn.addEventListener('click', () => {
        if (!document.fullscreenElement) {
            container.requestFullscreen();
            fullscreenBtn.innerHTML = '<i class="fas fa-compress"></i>';
            fullscreenBtn.title = 'Exit Fullscreen';
            isFullscreen = true;
        } else {
            document.exitFullscreen();
            fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i>';
            fullscreenBtn.title = 'Toggle Fullscreen';
            isFullscreen = false;
        }
    });
    
    printBtn.addEventListener('click', () => {
        printDOCX();
    });
    
    exportBtn.addEventListener('click', () => {
        exportDOCX();
    });
    
    // Scroll progress tracking
    container.addEventListener('scroll', updateProgress);
    
    // Add all controls to their groups
    navGroup.appendChild(scrollTopBtn);
    navGroup.appendChild(scrollBottomBtn);
    
    zoomGroup.appendChild(zoomOutBtn);
    zoomGroup.appendChild(zoomInfo);
    zoomGroup.appendChild(zoomInBtn);
    
    fontGroup.appendChild(fontSizeLabel);
    fontGroup.appendChild(fontSizeSelect);
    fontGroup.appendChild(fontFamilyLabel);
    fontGroup.appendChild(fontFamilySelect);
    
    searchGroup.appendChild(searchInput);
    searchGroup.appendChild(searchBtn);
    searchGroup.appendChild(searchResultsBtn);
    
    viewGroup.appendChild(fullscreenBtn);
    
    toolsGroup.appendChild(printBtn);
    toolsGroup.appendChild(exportBtn);
    
    progressGroup.appendChild(progressBar);
    progressGroup.appendChild(progressText);
    
    // Add all groups to toolbar
    toolbar.appendChild(navGroup);
    toolbar.appendChild(zoomGroup);
    toolbar.appendChild(fontGroup);
    toolbar.appendChild(searchGroup);
    toolbar.appendChild(viewGroup);
    toolbar.appendChild(toolsGroup);
    toolbar.appendChild(progressGroup);
    
    // Insert toolbar at the top
    container.insertBefore(toolbar, container.firstChild);
    
    // Initialize
    updateZoomInfo();
    updateProgress();
    updateFont();
}

// DOCX-specific helper functions
function searchInDOCX(content, searchTerm, showAllResults = false) {
    try {
        const results = [];
        const searchRegex = new RegExp(searchTerm, 'gi');
        const matches = content.match(searchRegex);
        
        if (matches) {
            // Find context around matches
            const words = content.split(' ');
            let currentWordIndex = 0;
            
            for (let i = 0; i < words.length; i++) {
                if (words[i].toLowerCase().includes(searchTerm.toLowerCase())) {
                    const contextStart = Math.max(0, i - 5);
                    const contextEnd = Math.min(words.length, i + 6);
                    const context = words.slice(contextStart, contextEnd).join(' ');
                    
                    results.push({
                        index: i,
                        context: context,
                        match: words[i]
                    });
                }
            }
        }
        
        if (results.length > 0) {
            if (showAllResults) {
                showDOCXSearchResults(results, searchTerm);
            } else {
                // Navigate to first result
                const firstResult = results[0];
                highlightDOCXSearchResult(firstResult);
            }
        } else {
            showNotification('No search results found', 'info');
        }
        
    } catch (error) {
        console.error('Error searching DOCX:', error);
        showNotification('Error searching document', 'error');
    }
}

function showDOCXSearchResults(results, searchTerm) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 800px; max-height: 80vh;">
            <div class="modal-header">
                <h3>Search Results for "${searchTerm}"</h3>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <div style="margin-bottom: 1rem;">
                    <p>Found <strong>${results.length}</strong> results</p>
                </div>
                <div style="max-height: 400px; overflow-y: auto;">
                    ${results.map((result, index) => `
                        <div class="search-result-item" style="padding: 0.75rem; border: 1px solid var(--border-color); border-radius: 6px; margin-bottom: 0.5rem; cursor: pointer;" onclick="highlightDOCXSearchResult(${JSON.stringify(result)})">
                            <div style="font-weight: 600; color: var(--primary-color); margin-bottom: 0.25rem;">
                                Result ${index + 1}
                            </div>
                            <div style="font-size: 0.875rem; color: var(--text-secondary);">
                                ...${result.context}...
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function highlightDOCXSearchResult(result) {
    showNotification(`Found match: "${result.match}"`, 'success');
    // In a real implementation, you would scroll to and highlight the text
}

function addDOCXBookmark() {
    const bookmarkName = prompt('Enter bookmark name:');
    if (bookmarkName) {
        const bookmark = {
            name: bookmarkName,
            timestamp: new Date().toISOString(),
            description: `Bookmark added on ${new Date().toLocaleString()}`
        };
        
        // Store bookmark in localStorage
        const bookmarks = JSON.parse(localStorage.getItem('docxBookmarks') || '[]');
        bookmarks.push(bookmark);
        localStorage.setItem('docxBookmarks', JSON.stringify(bookmarks));
        
        showNotification(`Bookmark "${bookmarkName}" added`, 'success');
    }
}

function addDOCXNote() {
    const noteText = prompt('Enter your note:');
    if (noteText) {
        const note = {
            text: noteText,
            timestamp: new Date().toISOString()
        };
        
        // Store note in localStorage
        const notes = JSON.parse(localStorage.getItem('docxNotes') || '[]');
        notes.push(note);
        localStorage.setItem('docxNotes', JSON.stringify(notes));
        
        showNotification('Note added successfully', 'success');
    }
}

function printDOCX() {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
            <head>
                <title>Print Document</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .print-header { text-align: center; margin-bottom: 20px; }
                    .print-info { margin-bottom: 20px; }
                </style>
            </head>
            <body>
                <div class="print-header">
                    <h2>Document</h2>
                </div>
                <div class="print-info">
                    <p><strong>Print Date:</strong> ${new Date().toLocaleString()}</p>
                </div>
                <p>This document is ready for printing. Please use your browser's print function to print the actual content.</p>
            </body>
        </html>
    `);
    printWindow.document.close();
    printWindow.print();
}

function exportDOCX() {
    showNotification('Export functionality requires additional libraries. Opening in default application...', 'info');
    // Fallback to opening in default application
    const link = document.createElement('a');
    link.href = `file://${currentBook.path}`;
    link.target = '_blank';
    link.click();
}

// Add tooltip system for enhanced user experience
function addTooltips() {
    const tooltipElements = document.querySelectorAll('[title]');
    
    tooltipElements.forEach(element => {
        element.addEventListener('mouseenter', showTooltip);
        element.addEventListener('mouseleave', hideTooltip);
    });
}

function showTooltip(event) {
    const element = event.target;
    const tooltipText = element.getAttribute('title');
    
    if (!tooltipText) return;
    
    const tooltip = document.createElement('div');
    tooltip.className = 'tooltip';
    tooltip.textContent = tooltipText;
    tooltip.style.cssText = `
        position: absolute;
        background: var(--surface-color);
        color: var(--text-primary);
        padding: 0.5rem 0.75rem;
        border-radius: 6px;
        font-size: 0.875rem;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        border: 1px solid var(--border-color);
        z-index: 10000;
        pointer-events: none;
        white-space: nowrap;
        opacity: 0;
        transform: translateY(10px);
        transition: all 0.2s ease;
    `;
    
    document.body.appendChild(tooltip);
    
    // Position tooltip
    const rect = element.getBoundingClientRect();
    tooltip.style.left = `${rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2)}px`;
    tooltip.style.top = `${rect.top - tooltip.offsetHeight - 10}px`;
    
    // Animate in
    setTimeout(() => {
        tooltip.style.opacity = '1';
        tooltip.style.transform = 'translateY(0)';
    }, 10);
    
    // Store reference for cleanup
    element._tooltip = tooltip;
}

function hideTooltip(event) {
    const element = event.target;
    if (element._tooltip) {
        element._tooltip.remove();
        element._tooltip = null;
    }
}

// Initialize tooltips when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    // Add tooltips after a short delay to ensure all elements are rendered
    setTimeout(addTooltips, 1000);
});



// Filter and sort books
function filterBooks() {
    return measurePerformance('filterTime', () => {
        const searchTerm = searchInput.value.toLowerCase();
    const formatFilter = getCachedElement('formatFilter');
    const sortBy = getCachedElement('sortBy');
    
    const formatFilterValue = formatFilter ? formatFilter.value : '';
    const sortByValue = sortBy ? sortBy.value : 'lastOpened';
    
    // Early return if no books to filter
    if (!currentBooks || currentBooks.length === 0) {
        return;
    }
    
    // Reset pagination when filtering
    currentPage = 1;
    
    // Apply filters to all books
    const allFilteredBooks = currentBooks.filter(book => {
        const matchesSearch = book.title.toLowerCase().includes(searchTerm);
        const matchesFormat = !formatFilterValue || book.extension === formatFilterValue;
        return matchesSearch && matchesFormat;
    });
    
    // Optimized sorting based on dataset size
    if (allFilteredBooks.length > 1000) {
        // For large datasets, only sort the first page worth of books
        const firstPageBooks = allFilteredBooks.slice(0, booksPerPage);
        firstPageBooks.sort((a, b) => {
            switch (sortByValue) {
                case 'title':
                    return a.title.localeCompare(b.title);
                case 'modified':
                    return new Date(b.modified) - new Date(a.modified);
                case 'size':
                    return b.size - a.size;
                case 'lastOpened':
                    const aIndex = lastOpened.indexOf(a.path);
                    const bIndex = lastOpened.indexOf(b.path);
                    if (aIndex !== -1 && bIndex !== -1) {
                        return aIndex - bIndex;
                    }
                    if (aIndex !== -1 && bIndex === -1) {
                        return -1;
                    }
                    if (aIndex === -1 && bIndex !== -1) {
                        return 1;
                    }
                    return a.title.localeCompare(b.title);
                default:
                    return 0;
            }
        });
        
        // For remaining books, just append them without sorting for performance
        const remainingBooks = allFilteredBooks.slice(booksPerPage);
        allFilteredBooks.splice(0, allFilteredBooks.length, ...firstPageBooks, ...remainingBooks);
    } else {
        // For smaller datasets, sort everything normally
        allFilteredBooks.sort((a, b) => {
            switch (sortByValue) {
                case 'title':
                    return a.title.localeCompare(b.title);
                case 'modified':
                    return new Date(b.modified) - new Date(a.modified);
                case 'size':
                    return b.size - a.size;
                case 'lastOpened':
                    const aIndex = lastOpened.indexOf(a.path);
                    const bIndex = lastOpened.indexOf(b.path);
                    if (aIndex !== -1 && bIndex !== -1) {
                        return aIndex - bIndex;
                    }
                    if (aIndex !== -1 && bIndex === -1) {
                        return -1;
                    }
                    if (aIndex === -1 && bIndex !== -1) {
                        return 1;
                    }
                    return a.title.localeCompare(b.title);
                default:
                    return 0;
            }
        });
    }
    
    // Update total count and reset to first page
    totalBooks = allFilteredBooks.length;
    filteredBooks = allFilteredBooks.slice(0, booksPerPage);
    
    // Update filter status display
    updateFilterStatus();
    
        renderBooks();
        updatePaginationInfo();
    });
}



// Toggle favorites filter
let showingFavorites = false;
function toggleFavoritesFilter() {
    const favoritesFilter = getCachedElement('favoritesFilter');
    
    if (showingFavorites) {
        // Show all books
        filteredBooks = [...currentBooks];
        favoritesFilter.innerHTML = '<i class="fas fa-star"></i> Favorites';
        favoritesFilter.classList.remove('btn-primary');
        favoritesFilter.classList.add('btn-secondary');
    } else {
        // Show only favorites
        filteredBooks = currentBooks.filter(book => favorites.includes(book.path));
        favoritesFilter.innerHTML = '<i class="fas fa-star"></i> Show All';
        favoritesFilter.classList.remove('btn-secondary');
        favoritesFilter.classList.add('btn-primary');
    }
    
    showingFavorites = !showingFavorites;
    renderBooks();
}

// Test network connectivity
async function testNetworkConnectivity() {
    try {
        const testNetworkBtn = document.getElementById('testNetworkBtn');
        testNetworkBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Testing...';
        testNetworkBtn.disabled = true;
        
        const results = await window.electronAPI.testNetworkConnectivity();
        
        let message = 'Network Connectivity Test Results:\n\n';
        results.forEach(result => {
            const status = result.accessible ? '✅ ACCESSIBLE' : '❌ NOT ACCESSIBLE';
            message += `${result.path}: ${status}\n`;
        });
        
        message += '\nIf all paths show as NOT ACCESSIBLE, please check:\n';
        message += '1. Server is running and accessible\n';
        message += '2. Network sharing is enabled\n';
        message += '3. User has proper permissions\n';
        message += '4. Firewall allows file sharing\n';
        message += '5. Network discovery is enabled';
        
        alert(message);
        
    } catch (error) {
        alert(`Error testing network connectivity: ${error.message}`);
    } finally {
        const testNetworkBtn = document.getElementById('testNetworkBtn');
        testNetworkBtn.innerHTML = '<i class="fas fa-network-wired"></i> Test Network';
        testNetworkBtn.disabled = false;
    }
}

// Show network modal
async function showNetworkModal() {
    try {
        const networkUrl = await window.electronAPI.getNetworkUrl();
        networkUrl.textContent = networkUrl;
        networkModal.classList.remove('hidden');
    } catch (error) {
        console.error('Error getting network URL:', error);
    }
}

// Hide network modal
function hideNetworkModal() {
    networkModal.classList.add('hidden');
}

// Copy network URL
async function copyNetworkUrl() {
    try {
        await navigator.clipboard.writeText(networkUrl.textContent);
        const copyBtn = document.getElementById('copyUrl');
        const originalText = copyBtn.innerHTML;
        copyBtn.innerHTML = '<i class="fas fa-check"></i>';
        setTimeout(() => {
            copyBtn.innerHTML = originalText;
        }, 2000);
    } catch (error) {
        console.error('Error copying URL:', error);
    }
}

// Theme management
function setupTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const themeIcon = document.querySelector('#themeToggle i');
    if (theme === 'dark') {
        themeIcon.className = 'fas fa-sun';
        themeIcon.title = 'Switch to Light Theme';
    } else {
        themeIcon.className = 'fas fa-moon';
        themeIcon.title = 'Switch to Dark Theme';
    }
}

// Reader controls
function zoomIn() {
    currentZoom = Math.min(currentZoom + 25, 200);
    applyZoom();
}

function zoomOut() {
    currentZoom = Math.max(currentZoom - 25, 50);
    applyZoom();
}

function applyZoom() {
    if (readerContent) {
        readerContent.style.transform = `scale(${currentZoom / 100})`;
        readerContent.style.transformOrigin = 'top left';
    }
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
    } else {
        document.exitFullscreen();
    }
}

// Loading overlay
function showLoading() {
    loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
    loadingOverlay.classList.add('hidden');
}

// User data management
function loadUserData() {
    try {
        readingProgress = JSON.parse(localStorage.getItem('readingProgress') || '{}');
        favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
        lastOpened = JSON.parse(localStorage.getItem('lastOpened') || '[]');
        sessions = JSON.parse(localStorage.getItem('sessions') || '[]');
        currentSession = JSON.parse(localStorage.getItem('currentSession') || 'null');
    } catch (error) {
        console.error('Error loading user data:', error);
        readingProgress = {};
        favorites = [];
        lastOpened = [];
        sessions = [];
        currentSession = null;
    }
}

function saveUserData() {
    try {
        localStorage.setItem('readingProgress', JSON.stringify(readingProgress));
        localStorage.setItem('favorites', JSON.stringify(favorites));
        localStorage.setItem('lastOpened', JSON.stringify(lastOpened));
        localStorage.setItem('sessions', JSON.stringify(sessions));
        localStorage.setItem('currentSession', JSON.stringify(currentSession));
    } catch (error) {
        console.error('Error saving user data:', error);
    }
}

// Update reading progress
function updateReadingProgress(bookId, progress) {
    readingProgress[bookId] = {
        ...readingProgress[bookId],
        progress: progress,
        lastUpdated: new Date().toISOString()
    };
    saveUserData();
}

// Toggle favorite
function toggleFavorite(bookId) {
    console.log('Toggling favorite for:', bookId);
    const index = favorites.indexOf(bookId);
    if (index > -1) {
        favorites.splice(index, 1);
        console.log('Removed from favorites');
    } else {
        favorites.push(bookId);
        console.log('Added to favorites');
    }
    console.log('Current favorites:', favorites);
    saveUserData();
    renderBooks(); // Refresh the display
}

// Session management
function startNewSession() {
    const sessionId = Date.now().toString();
    const session = {
        id: sessionId,
        startTime: new Date().toISOString(),
        endTime: null,
        books: [],
        name: `Session ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`
    };
    
    // End previous session if exists
    if (currentSession) {
        endCurrentSession();
    }
    
    currentSession = session;
    sessions.unshift(session);
    
    // Keep only last 20 sessions
    sessions = sessions.slice(0, 20);
    
    saveUserData();
    return session;
}

function endCurrentSession() {
    if (currentSession) {
        currentSession.endTime = new Date().toISOString();
        currentSession = null;
        saveUserData();
    }
}

function addBookToSession(bookId) {
    // Start new session if none exists
    if (!currentSession) {
        startNewSession();
    }
    
    // Add book to current session
    if (currentSession && !currentSession.books.includes(bookId)) {
        currentSession.books.unshift(bookId);
        // Keep only last 50 books per session
        currentSession.books = currentSession.books.slice(0, 50);
        saveUserData();
    }
}



// Add to last opened
function addToLastOpened(bookId) {
    // Remove if already exists
    lastOpened = lastOpened.filter(id => id !== bookId);
    // Add to beginning
    lastOpened.unshift(bookId);
    // Keep only last 10
    lastOpened = lastOpened.slice(0, 10);
    
    // Add to current session
    addBookToSession(bookId);
    
    saveUserData();
    updateLastOpenedDisplay();
}

// Display last opened books with sessions
function updateLastOpenedDisplay() {
    const lastOpenedSection = document.getElementById('lastOpenedSection');
    const lastOpenedBooks = document.getElementById('lastOpenedBooks');
    
    if (!lastOpenedSection || !lastOpenedBooks) return;
    
    // Show sessions if available, otherwise show last opened
    if (sessions.length > 0) {
        lastOpenedSection.classList.remove('hidden');
        displaySessions();
    } else if (lastOpened.length > 0) {
        lastOpenedSection.classList.remove('hidden');
        displayLastOpened();
    } else {
        lastOpenedSection.classList.add('hidden');
    }
}

function displaySessions() {
    const lastOpenedSection = document.getElementById('lastOpenedSection');
    const lastOpenedBooks = document.getElementById('lastOpenedBooks');
    
    // Update section title
    const sectionTitle = lastOpenedSection.querySelector('h3');
    if (sectionTitle) {
        sectionTitle.textContent = 'Reading Sessions';
    }
    
    // Display sessions
    const recentSessions = sessions.slice(0, 3); // Show last 3 sessions
    
    lastOpenedBooks.innerHTML = recentSessions.map(session => {
        const sessionBooks = session.books
            .map(path => currentBooks.find(book => book.path === path))
            .filter(book => book)
            .slice(0, 3); // Show only first 3 books per session
        
        if (sessionBooks.length === 0) return '';
        
        const sessionDate = new Date(session.startTime).toLocaleDateString('sq-AL', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        const isCurrentSession = session.id === currentSession?.id;
        const sessionStatus = isCurrentSession ? ' (Active)' : '';
        
        return `
            <div class="session-group">
                <div class="session-header">
                    <h4>${session.name}${sessionStatus}</h4>
                    <span class="session-date">${sessionDate}</span>
                </div>
                <div class="session-books">
                    ${sessionBooks.map(book => `
                        <div class="last-opened-book" onclick="openBook(${JSON.stringify(book).replace(/"/g, '&quot;')})">
                            <div class="book-icon-small">${getBookIcon(book.extension)}</div>
                            <div class="book-info">
                                <div class="book-title-small">${book.title}</div>
                                <div class="book-progress-small">
                                    ${readingProgress[book.path]?.progress ? `${Math.round(readingProgress[book.path].progress)}% read` : 'New'}
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
}

function displayLastOpened() {
    const lastOpenedSection = document.getElementById('lastOpenedSection');
    const lastOpenedBooks = document.getElementById('lastOpenedBooks');
    
    // Update section title
    const sectionTitle = lastOpenedSection.querySelector('h3');
    if (sectionTitle) {
        sectionTitle.textContent = 'Recently Opened';
    }
    
    // Get book details for last opened
    const lastOpenedBookDetails = lastOpened
        .map(path => currentBooks.find(book => book.path === path))
        .filter(book => book) // Remove undefined books
        .slice(0, 5); // Show only last 5
    
    lastOpenedBooks.innerHTML = lastOpenedBookDetails.map(book => `
        <div class="last-opened-book" onclick="openBook(${JSON.stringify(book).replace(/"/g, '&quot;')})">
            <div class="book-icon-small">${getBookIcon(book.extension)}</div>
            <div class="book-info">
                <div class="book-title-small">${book.title}</div>
                <div class="book-progress-small">
                    ${readingProgress[book.path]?.progress ? `${Math.round(readingProgress[book.path].progress)}% lexuar` : 'New'}
                </div>
            </div>
        </div>
    `).join('');
}

// Load more books
async function loadMoreBooks() {
    if (isLoadingMore) return;
    
    isLoadingMore = true;
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    if (loadMoreBtn) {
        loadMoreBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
        loadMoreBtn.disabled = true;
    }
    
    // Simulate loading delay for better UX
    await new Promise(resolve => setTimeout(resolve, 300));
    
    const nextPage = currentPage + 1;
    const startIndex = (nextPage - 1) * booksPerPage;
    const endIndex = startIndex + booksPerPage;
    
    // Add next batch to filtered books (use currentBooks instead of allFilteredBooks for simpler logic)
    const nextBatch = currentBooks.slice(startIndex, endIndex);
    filteredBooks = [...filteredBooks, ...nextBatch];
    
    currentPage = nextPage;
    
    // Render only the new books (for performance)
    renderNewBooks(nextBatch);
    updatePaginationInfo();
    
    isLoadingMore = false;
    
    if (loadMoreBtn) {
        loadMoreBtn.innerHTML = '<i class="fas fa-plus"></i> Load More Books';
        loadMoreBtn.disabled = false;
    }
    
    // Hide load more button if all books are loaded
    if (filteredBooks.length >= currentBooks.length) {
        if (loadMoreBtn) {
            loadMoreBtn.style.display = 'none';
        }
    }
}

// Render only new books (performance optimization)
function renderNewBooks(newBooks) {
    newBooks.forEach(book => {
        const bookCard = createBookCard(book);
        booksGrid.appendChild(bookCard);
    });
}

// Update filter status display
function updateFilterStatus() {
    const filterStatus = getCachedElement('filterStatus');
    const activeFilters = getCachedElement('activeFilters');
    
    if (!filterStatus || !activeFilters) return;
    
    const searchTerm = searchInput.value.trim();
    const formatFilter = getCachedElement('formatFilter');
    const sortBy = getCachedElement('sortBy');
    
    const formatFilterValue = formatFilter ? formatFilter.value : '';
    const sortByValue = sortBy ? sortBy.value : 'lastOpened';
    
    const activeFiltersList = [];
    
    if (searchTerm) {
        activeFiltersList.push(`Search: "${searchTerm}"`);
    }
    
    if (formatFilterValue) {
        activeFiltersList.push(`Format: ${formatFilterValue.toUpperCase().substring(1)}`);
    }
    
    if (sortByValue && sortByValue !== 'lastOpened') {
        const sortLabels = {
            'title': 'Title',
            'modified': 'Date',
            'size': 'Size'
        };
        activeFiltersList.push(`Sort: ${sortLabels[sortByValue] || sortByValue}`);
    }
    
    if (showingFavorites) {
        activeFiltersList.push('Favorites only');
    }
    
    if (activeFiltersList.length > 0) {
        filterStatus.style.display = 'block';
        activeFilters.textContent = activeFiltersList.join(' • ');
    } else {
        filterStatus.style.display = 'none';
    }
}

// Update pagination information
function updatePaginationInfo() {
    const paginationInfo = getCachedElement('paginationInfo');
    const loadMoreBtn = getCachedElement('loadMoreBtn');
    
    if (paginationInfo) {
        const loadedCount = Math.min(filteredBooks.length, currentBooks.length);
        paginationInfo.innerHTML = `
            <span class="books-loaded">Showing ${loadedCount} out of ${currentBooks.length} docs</span>
            ${filteredBooks.length < currentBooks.length ? 
                `<span class="books-remaining">(${currentBooks.length - filteredBooks.length} others available)</span>` : 
                '<span class="all-books-loaded">All docs are loaded</span>'
            }
        `;
    }
    
    // Show/hide load more button
    if (loadMoreBtn) {
        if (filteredBooks.length < currentBooks.length) {
            loadMoreBtn.style.display = 'block';
        } else {
            loadMoreBtn.style.display = 'none';
        }
    }
}

// Utility functions
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Optimized render function with performance monitoring
function renderBooksOptimized() {
    return measurePerformance('renderTime', () => {
        booksGrid.innerHTML = '';
        
        // Use DocumentFragment for better performance
        const fragment = document.createDocumentFragment();
        
        filteredBooks.forEach(book => {
            const bookCard = createBookCard(book);
            fragment.appendChild(bookCard);
        });
        
        booksGrid.appendChild(fragment);
    });
}

// Performance monitoring dashboard
function showPerformanceDashboard() {
    const dashboard = document.createElement('div');
    dashboard.className = 'performance-dashboard';
    dashboard.innerHTML = `
        <div class="dashboard-header">
            <h3>Performance Metrics</h3>
            <button class="close-btn" onclick="this.parentElement.parentElement.remove()">×</button>
        </div>
        <div class="dashboard-content">
            <div class="metric">
                <span class="metric-label">Filter Time:</span>
                <span class="metric-value">${performanceMetrics.filterTime.toFixed(2)}ms</span>
            </div>
            <div class="metric">
                <span class="metric-label">Render Time:</span>
                <span class="metric-value">${performanceMetrics.renderTime.toFixed(2)}ms</span>
            </div>
            <div class="metric">
                <span class="metric-label">Memory Usage:</span>
                <span class="metric-value">${performanceMetrics.memoryUsage.toFixed(2)}MB</span>
            </div>
            <div class="metric">
                <span class="metric-label">Total Books:</span>
                <span class="metric-value">${currentBooks.length}</span>
            </div>
            <div class="metric">
                <span class="metric-label">Filtered Books:</span>
                <span class="metric-value">${filteredBooks.length}</span>
            </div>
        </div>
        <div class="dashboard-actions">
            <button onclick="cleanupMemory()">Clean Memory</button>
            <button onclick="clearElementCache()">Clear Cache</button>
        </div>
    `;
    
    document.body.appendChild(dashboard);
    
    // Auto-remove after 10 seconds
    setTimeout(() => {
        if (dashboard.parentElement) {
            dashboard.remove();
        }
    }, 10000);
}

// Add performance dashboard to header actions
function addPerformanceDashboardButton() {
    const headerActions = document.querySelector('.header-actions');
    if (headerActions) {
        const perfBtn = document.createElement('button');
        perfBtn.className = 'btn btn-secondary btn-sm';
        perfBtn.innerHTML = '<i class="fas fa-tachometer-alt"></i> Performance';
        perfBtn.onclick = showPerformanceDashboard;
        headerActions.appendChild(perfBtn);
    }
}

     
