(function(){
  let currentPanel = 'uploadPanel';
  
  function showPanel(id){
    document.querySelectorAll('.panel').forEach(p=>p.classList.add('d-none'));
    document.querySelectorAll('.sidebar .nav-link').forEach(link=>link.classList.remove('active'));
    document.getElementById(id).classList.remove('d-none');
    const activeLink = document.querySelector(`[data-panel="${id}"]`);
    if (activeLink) activeLink.classList.add('active');
    currentPanel = id;
  }

  // Initialize with upload panel
  showPanel('uploadPanel');

  document.querySelectorAll('.sidebar .nav-link').forEach(link=>{
    link.addEventListener('click', function(e){
      e.preventDefault();
      const panel = this.getAttribute('data-panel');
      if (panel) showPanel(panel);
    });
  });

  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const progress = document.getElementById('uploadProgress');

  function uploadFile(file){
    const fd = new FormData();
    fd.append('file', file);
    const progressDiv = document.createElement('div');
    progressDiv.className = 'upload-item';
    progressDiv.innerHTML = `
      <div class="d-flex justify-content-between align-items-center">
        <div>
          <span class="fw-bold">${file.name}</span>
          <small class="text-muted d-block">${(file.size / 1024 / 1024).toFixed(2)} MB</small>
        </div>
        <div class="d-flex align-items-center">
          <div class="spinner-border spinner-border-sm me-2" role="status"></div>
          <span class="text-primary">Uploading...</span>
        </div>
      </div>
    `;
    progress.appendChild(progressDiv);
    
    const startTime = Date.now();
    
    fetch('/api/upload', { 
      method: 'POST', 
      body: fd,
      // Add timeout for large files
      signal: AbortSignal.timeout(30000) // 30 second timeout
    })
      .then(r=>r.json())
      .then(res=>{
        const uploadTime = ((Date.now() - startTime) / 1000).toFixed(1);
        if (res.error) throw new Error(res.error);
        progressDiv.innerHTML = `
          <div class="d-flex justify-content-between align-items-center">
            <div>
              <span class="fw-bold">${file.name}</span>
              <small class="text-muted d-block">${(file.size / 1024 / 1024).toFixed(2)} MB • ${uploadTime}s</small>
            </div>
            <span class="text-success">
              <i class="fa fa-check-circle"></i> Uploaded
            </span>
          </div>
        `;
        progressDiv.classList.add('upload-success');
        setTimeout(() => progressDiv.remove(), 5000);
      })
      .catch(err=>{
        const uploadTime = ((Date.now() - startTime) / 1000).toFixed(1);
        progressDiv.innerHTML = `
          <div class="d-flex justify-content-between align-items-center">
            <div>
              <span class="fw-bold">${file.name}</span>
              <small class="text-muted d-block">${(file.size / 1024 / 1024).toFixed(2)} MB • ${uploadTime}s</small>
            </div>
            <span class="text-danger">
              <i class="fa fa-times-circle"></i> Failed
            </span>
          </div>
        `;
        progressDiv.classList.add('upload-error');
        Swal.fire({
          title: 'Upload Failed',
          text: err.message,
          icon: 'error',
          confirmButtonColor: '#667eea'
        });
      });
  }

  if (dropzone){
    // Add click handler to trigger file input
    dropzone.addEventListener('click', ()=>fileInput.click());
    
    // Enhanced drag and drop with visual feedback
    let dragCounter = 0;
    
    ['dragenter','dragover','dragleave','drop'].forEach(eventName=>{
      dropzone.addEventListener(eventName, e=>{ 
        e.preventDefault(); 
        e.stopPropagation(); 
      });
    });
    
    dropzone.addEventListener('dragenter', (e) => {
      dragCounter++;
      dropzone.classList.add('drag-over');
      dropzone.innerHTML = `
        <i class="fa fa-cloud-upload-alt fa-4x mb-3 text-primary"></i>
        <h5 class="text-primary">Drop files here to upload</h5>
        <p class="text-muted">Release to start uploading</p>
      `;
    });
    
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      // Keep the drag-over state
    });
    
    dropzone.addEventListener('dragleave', (e) => {
      dragCounter--;
      if (dragCounter === 0) {
        dropzone.classList.remove('drag-over');
        dropzone.innerHTML = `
          <i class="fa fa-cloud-upload-alt fa-3x mb-3 text-muted"></i>
          <h5>Drag and drop files here</h5>
          <p class="text-muted">or click to browse</p>
        `;
      }
    });
    
    dropzone.addEventListener('drop', (e) => {
      dragCounter = 0;
      dropzone.classList.remove('drag-over');
      dropzone.innerHTML = `
        <i class="fa fa-cloud-upload-alt fa-3x mb-3 text-muted"></i>
        <h5>Drag and drop files here</h5>
        <p class="text-muted">or click to browse</p>
      `;
      
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        // Show upload progress
        const progressDiv = document.getElementById('uploadProgress');
        progressDiv.innerHTML = `
          <div class="alert alert-info">
            <i class="fa fa-spinner fa-spin me-2"></i>
            Processing ${files.length} file(s)...
          </div>
        `;
        
        // Upload files with minimal delay for better performance
        [...files].forEach((file, index) => {
          setTimeout(() => uploadFile(file), index * 50); // Reduced stagger time
        });
      }
    });
  }
  if (fileInput){
    fileInput.addEventListener('change', e=>{
      const files = e.target.files;
      [...files].forEach(uploadFile);
    });
  }

  // Rebuild Search Index Button
  const rebuildIndexBtn = document.getElementById('rebuildIndexBtn');
  if (rebuildIndexBtn) {
    rebuildIndexBtn.addEventListener('click', () => {
      rebuildIndexBtn.disabled = true;
      rebuildIndexBtn.innerHTML = '<i class="fa fa-spinner fa-spin me-1"></i>Rebuilding...';
      
      fetch('/api/rebuild_index', { method: 'POST' })
        .then(r => r.json())
        .then(result => {
          if (result.status === 'success') {
            Swal.fire({
              title: 'Success!',
              text: 'Search index has been rebuilt successfully',
              icon: 'success',
              timer: 2000,
              showConfirmButton: false
            });
          } else {
            throw new Error(result.message);
          }
        })
        .catch(err => {
          Swal.fire({
            title: 'Error',
            text: 'Failed to rebuild search index: ' + err.message,
            icon: 'error'
          });
        })
        .finally(() => {
          rebuildIndexBtn.disabled = false;
          rebuildIndexBtn.innerHTML = '<i class="fa fa-refresh me-1"></i>Rebuild Search Index';
        });
    });
  }

  // Enhanced Search with real-time results
  const searchBtn = document.getElementById('searchBtn');
  const searchInput = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');
  
  function performSearch(query) {
    if (!query.trim()) {
      results.innerHTML = '<div class="col-12"><div class="alert alert-info"><i class="fa fa-info-circle me-2"></i>Enter a search term to find files</div></div>';
      return;
    }
    
    // Show search panel when performing search
    const searchPanel = document.getElementById('searchPanel');
    if (searchPanel) {
      searchPanel.classList.remove('d-none');
      // Hide other panels
      document.querySelectorAll('.panel').forEach(panel => {
        if (panel.id !== 'searchPanel') {
          panel.classList.add('d-none');
        }
      });
    }
    
    searchBtn.disabled = true;
    searchBtn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Searching...';
    
    // Show search progress
    results.innerHTML = `
      <div class="col-12">
        <div class="alert alert-info">
          <i class="fa fa-spinner fa-spin me-2"></i>
          Searching for "${query}" with fuzzy matching...
        </div>
      </div>
    `;
    
    fetch('/api/search?q=' + encodeURIComponent(query) + '&fuzzy=true')
      .then(r => {
        if (!r.ok) {
          throw new Error(`HTTP ${r.status}: ${r.statusText}`);
        }
        const contentType = r.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Server returned non-JSON response');
        }
        return r.json();
      })
      .then(items=>{
        results.innerHTML = '';
        if (items.length === 0) {
          results.innerHTML = `
            <div class="col-12">
              <div class="alert alert-warning">
                <i class="fa fa-search me-2"></i>
                No files found matching "${query}". Try different keywords or check spelling.
              </div>
            </div>
          `;
        } else {
          // Show search results count
          const resultsHeader = document.createElement('div');
          resultsHeader.className = 'col-12 mb-3';
          resultsHeader.innerHTML = `
            <div class="alert alert-success">
              <i class="fa fa-check-circle me-2"></i>
              Found ${items.length} file(s) matching "${query}"
            </div>
          `;
          results.appendChild(resultsHeader);
          
          items.forEach((item, index) => {
            const col = document.createElement('div');
            col.className = 'col-md-6 col-lg-4 mb-3';
            
            // Highlight search terms in filename
            const highlightedFilename = highlightSearchTerms(item.filename, query);
            
            // Get file icon based on extension
            const fileIcon = getFileIcon(item.filename);
            
            // Show relevance score if available
            const scoreBadge = item.score ? 
              `<span class="badge bg-primary ms-2">${Math.round(item.score * 100)}% match</span>` : '';
            
            col.innerHTML = `
              <div class="card h-100 shadow-sm search-result-card" style="animation-delay: ${index * 0.1}s">
                <div class="card-body">
                  <div class="d-flex justify-content-between align-items-start mb-2">
                    <h6 class="card-title mb-0">
                      <i class="${fileIcon} me-2"></i>
                      ${highlightedFilename}
                      ${scoreBadge}
                    </h6>
                    <div class="form-check">
                      <input class="form-check-input file-checkbox" type="checkbox" value="${item.id}" id="file-${item.id}">
                    </div>
                  </div>
                  <p class="card-text small text-muted">
                    ${highlightSearchTerms((item.content||'').slice(0,150), query)}
                    ${(item.content||'').length > 150 ? '...' : ''}
                  </p>
                </div>
                <div class="card-footer bg-transparent">
                  <div class="d-flex gap-1 flex-wrap">
                    <a class="btn btn-primary btn-sm" href="/api/download/${item.id}" title="Download">
                      <i class="fa fa-download"></i>
                    </a>
                    <button class="btn btn-outline-info btn-sm file-preview-btn" data-file-id="${item.id}" title="Preview">
                      <i class="fa fa-eye"></i>
                    </button>
                    <button class="btn btn-outline-success btn-sm file-view-btn" data-file-id="${item.id}" title="View">
                      <i class="fa fa-external-link-alt"></i>
                    </button>
                    <button class="btn btn-outline-warning btn-sm file-edit-btn" data-file-id="${item.id}" title="Edit">
                      <i class="fa fa-edit"></i>
                    </button>
                    <button class="btn btn-outline-secondary btn-sm file-share-btn" data-file-id="${item.id}" title="Share">
                      <i class="fa fa-share"></i>
                    </button>
                    <button class="btn btn-outline-dark btn-sm file-copy-btn" data-file-id="${item.id}" title="Copy Link">
                      <i class="fa fa-link"></i>
                    </button>
                  </div>
                </div>
              </div>`;
            
            // Ensure animation completes and card becomes visible
            const card = col.querySelector('.search-result-card');
            setTimeout(() => {
              card.classList.add('animation-complete');
            }, (index * 100) + 500); // After animation completes
            results.appendChild(col);
          });
          
          // Add event listeners for checkboxes
          results.querySelectorAll('.file-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', function() {
              if (this.checked) {
                addSelectedFile(this.value);
              } else {
                removeSelectedFile(this.value);
              }
            });
          });
          
          // Add event listeners for file operation buttons
          results.querySelectorAll('.file-preview-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
              e.preventDefault();
              e.stopPropagation();
              const fileId = this.getAttribute('data-file-id');
              console.log('Preview button clicked for file ID:', fileId);
              previewFile(fileId);
            });
          });
          
          results.querySelectorAll('.file-view-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
              e.preventDefault();
              e.stopPropagation();
              const fileId = this.getAttribute('data-file-id');
              console.log('View button clicked for file ID:', fileId);
              viewFile(fileId);
            });
          });
          
          results.querySelectorAll('.file-edit-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
              e.preventDefault();
              e.stopPropagation();
              const fileId = this.getAttribute('data-file-id');
              console.log('Edit button clicked for file ID:', fileId);
              editFile(fileId);
            });
          });
          
          results.querySelectorAll('.file-share-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
              e.preventDefault();
              e.stopPropagation();
              const fileId = this.getAttribute('data-file-id');
              console.log('Share button clicked for file ID:', fileId);
              shareFile(fileId);
            });
          });
          
          results.querySelectorAll('.file-copy-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
              e.preventDefault();
              e.stopPropagation();
              const fileId = this.getAttribute('data-file-id');
              console.log('Copy button clicked for file ID:', fileId);
              copyFileLink(fileId);
            });
          });
        }
      })
      .catch(err=>{
        results.innerHTML = '<div class="col-12"><div class="alert alert-danger"><i class="fa fa-exclamation-triangle me-2"></i>Search failed: ' + err.message + '</div></div>';
      })
      .finally(()=>{
        searchBtn.disabled = false;
        searchBtn.innerHTML = '<i class="fa fa-search"></i> Search';
      });
  }

  function highlightSearchTerms(text, query) {
    if (!query) return text;
    const terms = query.split(' ').filter(term => term.length > 0);
    let highlighted = text;
    terms.forEach(term => {
      const regex = new RegExp(`(${term})`, 'gi');
      highlighted = highlighted.replace(regex, '<mark class="bg-warning">$1</mark>');
    });
    return highlighted;
  }

  function getFileIcon(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const iconMap = {
      'pdf': 'fa fa-file-pdf text-danger',
      'doc': 'fa fa-file-word text-primary',
      'docx': 'fa fa-file-word text-primary',
      'xls': 'fa fa-file-excel text-success',
      'xlsx': 'fa fa-file-excel text-success',
      'ppt': 'fa fa-file-powerpoint text-warning',
      'pptx': 'fa fa-file-powerpoint text-warning',
      'txt': 'fa fa-file-text text-secondary',
      'jpg': 'fa fa-file-image text-info',
      'jpeg': 'fa fa-file-image text-info',
      'png': 'fa fa-file-image text-info',
      'gif': 'fa fa-file-image text-info',
      'mp4': 'fa fa-file-video text-danger',
      'avi': 'fa fa-file-video text-danger',
      'mp3': 'fa fa-file-audio text-success',
      'zip': 'fa fa-file-archive text-warning',
      'rar': 'fa fa-file-archive text-warning'
    };
    return iconMap[ext] || 'fa fa-file text-muted';
  }

  function previewFile(fileId) {
    console.log('Preview file called with ID:', fileId);
    
    // Show loading
    Swal.fire({
      title: 'Loading...',
      text: 'Please wait while we load the file preview',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });
    
    fetch(`/api/preview/${fileId}`)
      .then(r => {
        if (!r.ok) {
          throw new Error(`HTTP ${r.status}: ${r.statusText}`);
        }
        return r.json();
      })
      .then(data => {
        if (data.error) {
          Swal.fire('Error', data.error, 'error');
          return;
        }
        
        // Show file preview in modal
        Swal.fire({
          title: `Preview: ${data.filename}`,
          html: `
            <div class="text-start">
              <p><strong>Size:</strong> ${(data.size / 1024).toFixed(2)} KB</p>
              <p><strong>Type:</strong> ${data.mime_type || 'Unknown'}</p>
              <hr>
              <div style="max-height: 400px; overflow-y: auto; background: #f8f9fa; padding: 1rem; border-radius: 8px;">
                <pre style="white-space: pre-wrap; margin: 0;">${data.content || 'No preview available'}</pre>
              </div>
            </div>
          `,
          width: '80%',
          showCancelButton: true,
          confirmButtonText: 'Download',
          cancelButtonText: 'Close'
        }).then((result) => {
          if (result.isConfirmed) {
            window.open(`/api/download/${fileId}`, '_blank');
          }
        });
      })
      .catch(err => {
        console.error('Preview error:', err);
        Swal.fire('Error', 'Failed to preview file: ' + err.message, 'error');
      });
  }

  function viewFile(fileId) {
    console.log('View file called with ID:', fileId);
    try {
      // Open file in new tab for viewing
      const viewUrl = `/api/view/${fileId}`;
      window.open(viewUrl, '_blank');
    } catch (err) {
      console.error('View file error:', err);
      Swal.fire('Error', 'Failed to open file for viewing: ' + err.message, 'error');
    }
  }

  function editFile(fileId) {
    console.log('Edit file called with ID:', fileId);
    
    // Show loading
    Swal.fire({
      title: 'Loading...',
      text: 'Please wait while we load the file for editing',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });
    
    fetch(`/api/preview/${fileId}`)
      .then(r => {
        if (!r.ok) {
          throw new Error(`HTTP ${r.status}: ${r.statusText}`);
        }
        return r.json();
      })
      .then(data => {
        if (data.error) {
          Swal.fire('Error', data.error, 'error');
          return;
        }
        
        // Check if file is editable
        const editableExtensions = ['.txt', '.md', '.csv', '.json', '.xml', '.html', '.css', '.js', '.py', '.java', '.cpp', '.c', '.h'];
        const isEditable = editableExtensions.some(ext => data.filename.toLowerCase().endsWith(ext));
        
        if (!isEditable) {
          Swal.fire('Error', 'This file type cannot be edited. Only text files (.txt, .md, .csv, .json, .html, .css, .js, .py, etc.) can be edited.', 'error');
          return;
        }
        
        // Show edit modal
        Swal.fire({
          title: `Edit: ${data.filename}`,
          html: `
            <div class="text-start">
              <textarea id="fileContent" style="width: 100%; height: 400px; font-family: monospace; border: 1px solid #ddd; border-radius: 4px; padding: 10px;">${data.content || ''}</textarea>
            </div>
          `,
          width: '90%',
          showCancelButton: true,
          confirmButtonText: 'Save',
          cancelButtonText: 'Cancel',
          preConfirm: () => {
            const content = document.getElementById('fileContent').value;
            return { content: content };
          }
        }).then((result) => {
          if (result.isConfirmed) {
            // Show saving indicator
            Swal.fire({
              title: 'Saving...',
              text: 'Please wait while we save your changes',
              allowOutsideClick: false,
              didOpen: () => {
                Swal.showLoading();
              }
            });
            
            // Save file
            fetch(`/api/edit/${fileId}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ content: result.value.content })
            })
            .then(r => {
              if (!r.ok) {
                throw new Error(`HTTP ${r.status}: ${r.statusText}`);
              }
              return r.json();
            })
            .then(response => {
              if (response.status === 'success') {
                Swal.fire('Success', 'File updated successfully', 'success');
                // Refresh search results
                const searchInput = document.getElementById('searchInput');
                if (searchInput && searchInput.value.trim()) {
                  performSearch(searchInput.value.trim());
                }
              } else {
                Swal.fire('Error', response.error || 'Failed to save file', 'error');
              }
            })
            .catch(err => {
              console.error('Save error:', err);
              Swal.fire('Error', 'Failed to save file: ' + err.message, 'error');
            });
          }
        });
      })
      .catch(err => {
        console.error('Edit error:', err);
        Swal.fire('Error', 'Failed to load file for editing: ' + err.message, 'error');
      });
  }

  function shareFile(fileId) {
    console.log('Share file called with ID:', fileId);
    
    // Show loading
    Swal.fire({
      title: 'Generating Share Link...',
      text: 'Please wait while we create a shareable link',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });
    
    fetch(`/api/share/${fileId}`)
      .then(r => {
        if (!r.ok) {
          throw new Error(`HTTP ${r.status}: ${r.statusText}`);
        }
        return r.json();
      })
      .then(data => {
        if (data.error) {
          Swal.fire('Error', data.error, 'error');
          return;
        }
        
        // Show share options
        Swal.fire({
          title: `Share: ${data.filename}`,
          html: `
            <div class="text-start">
              <p><strong>Share Link:</strong></p>
              <div class="input-group mb-3">
                <input type="text" id="shareUrl" class="form-control" value="${data.share_url}" readonly>
                <button class="btn btn-outline-secondary" onclick="copyToClipboard('shareUrl')">
                  <i class="fa fa-copy"></i>
                </button>
              </div>
              <p class="text-muted small">Link expires in: ${data.expires_in}</p>
              <hr>
              <div class="d-flex gap-2 justify-content-center flex-wrap">
                <button class="btn btn-primary btn-sm" onclick="shareToSocial('${data.share_url}', '${data.filename}', 'facebook')">
                  <i class="fab fa-facebook"></i> Facebook
                </button>
                <button class="btn btn-info btn-sm" onclick="shareToSocial('${data.share_url}', '${data.filename}', 'twitter')">
                  <i class="fab fa-twitter"></i> Twitter
                </button>
                <button class="btn btn-success btn-sm" onclick="shareToSocial('${data.share_url}', '${data.filename}', 'whatsapp')">
                  <i class="fab fa-whatsapp"></i> WhatsApp
                </button>
                <button class="btn btn-danger btn-sm" onclick="shareToSocial('${data.share_url}', '${data.filename}', 'email')">
                  <i class="fa fa-envelope"></i> Email
                </button>
              </div>
            </div>
          `,
          width: '600px',
          showCancelButton: true,
          confirmButtonText: 'Close',
          cancelButtonText: 'Cancel'
        });
      })
      .catch(err => {
        console.error('Share error:', err);
        Swal.fire('Error', 'Failed to generate share link: ' + err.message, 'error');
      });
  }

  function copyFileLink(fileId) {
    console.log('Copy file link called with ID:', fileId);
    try {
      const fileUrl = `${window.location.origin}/api/download/${fileId}`;
      copyToClipboard('', fileUrl);
      Swal.fire({
        title: 'Link Copied!',
        text: 'File download link copied to clipboard',
        icon: 'success',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (err) {
      console.error('Copy link error:', err);
      Swal.fire('Error', 'Failed to copy link: ' + err.message, 'error');
    }
  }

  function copyToClipboard(elementId, text) {
    try {
      if (elementId) {
        const element = document.getElementById(elementId);
        if (element) {
          element.select();
          document.execCommand('copy');
        }
      } else if (text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text);
        } else {
          // Fallback for older browsers
          const textArea = document.createElement('textarea');
          textArea.value = text;
          textArea.style.position = 'fixed';
          textArea.style.left = '-999999px';
          textArea.style.top = '-999999px';
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          document.execCommand('copy');
          document.body.removeChild(textArea);
        }
      }
    } catch (err) {
      console.error('Copy to clipboard error:', err);
      throw err;
    }
  }

  function shareToSocial(url, filename, platform) {
    console.log('Share to social called:', { url, filename, platform });
    try {
      const text = `Check out this file: ${filename}`;
      let shareUrl = '';
      
      switch (platform) {
        case 'facebook':
          shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
          break;
        case 'twitter':
          shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
          break;
        case 'whatsapp':
          shareUrl = `https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`;
          break;
        case 'email':
          shareUrl = `mailto:?subject=${encodeURIComponent(filename)}&body=${encodeURIComponent(text + '\\n' + url)}`;
          break;
        default:
          console.error('Unknown platform:', platform);
          return;
      }
      
      if (shareUrl) {
        window.open(shareUrl, '_blank', 'width=600,height=400');
      }
    } catch (err) {
      console.error('Share to social error:', err);
      Swal.fire('Error', 'Failed to share to social media: ' + err.message, 'error');
    }
  }

  if (searchBtn && searchInput) {
    searchBtn.addEventListener('click', ()=>performSearch(searchInput.value.trim()));
    searchInput.addEventListener('keypress', e=>{
      if (e.key === 'Enter') performSearch(searchInput.value.trim());
    });
    
    // Real-time search with debouncing
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.trim();
      
      // Clear previous timeout
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
      
      // Set new timeout for search
      if (query.length > 2) {
        searchTimeout = setTimeout(() => {
          performSearch(query);
        }, 300); // 300ms delay
      } else if (query.length === 0) {
        // Clear results when search is empty
        const results = document.getElementById('searchResults');
        if (results) {
          results.innerHTML = '<div class="col-12"><div class="alert alert-info"><i class="fa fa-info-circle me-2"></i>Enter a search term to find files</div></div>';
        }
      }
    });
  }

  // Enhanced Duplicates Panel with AI Detection
  const dupsTableEl = document.getElementById('dupsTable');
  if (dupsTableEl){
    loadDuplicates();
  }
  
  function loadDuplicates() {
    fetch('/api/duplicates')
      .then(r => r.json())
      .then(duplicates => {
        const tbody = dupsTableEl.querySelector('tbody');
        tbody.innerHTML = '';
        
        if (duplicates.length === 0) {
          tbody.innerHTML = `
            <tr>
              <td colspan="2" class="text-center text-muted">
                <i class="fa fa-check-circle me-2"></i>
                No duplicate files found! Your files are well organized.
              </td>
            </tr>
          `;
          return;
        }
        
        duplicates.forEach((group, index) => {
          const row = document.createElement('tr');
          row.innerHTML = `
            <td>
              <div class="d-flex align-items-center">
                <span class="badge ${getDuplicateBadgeClass(group.type)} me-2">
                  ${group.confidence}%
                </span>
                <div>
                  <strong>${group.files.length} files</strong><br>
                  <small class="text-muted">${group.reason}</small>
                </div>
              </div>
            </td>
            <td>
              <div class="duplicate-files">
                ${group.files.map(file => `
                  <div class="duplicate-file-item d-flex align-items-center justify-content-between mb-2 p-2 border rounded">
                    <div class="d-flex align-items-center">
                      <i class="fa ${getFileIcon(file.name)} me-2"></i>
                      <div>
                        <div class="fw-bold">${file.name}</div>
                        <small class="text-muted">${(file.size / 1024).toFixed(1)} KB</small>
                      </div>
                    </div>
                    <div class="duplicate-actions">
                      <button class="btn btn-sm btn-outline-primary me-1" onclick="previewFile(${file.id})" title="Preview">
                        <i class="fa fa-eye"></i>
                      </button>
                      <button class="btn btn-sm btn-outline-danger" onclick="deleteDuplicateFile(${file.id}, ${index})" title="Delete">
                        <i class="fa fa-trash"></i>
                      </button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </td>
          `;
          tbody.appendChild(row);
        });
      })
      .catch(err => {
        console.error('Failed to load duplicates:', err);
        const tbody = dupsTableEl.querySelector('tbody');
        tbody.innerHTML = `
          <tr>
            <td colspan="2" class="text-center text-danger">
              <i class="fa fa-exclamation-triangle me-2"></i>
              Failed to load duplicates: ${err.message}
            </td>
          </tr>
        `;
      });
  }
  
  function getDuplicateBadgeClass(type) {
    switch(type) {
      case 'exact': return 'bg-danger';
      case 'similar_name': return 'bg-warning';
      case 'same_size': return 'bg-info';
      default: return 'bg-secondary';
    }
  }
  
  function deleteDuplicateFile(fileId, groupIndex) {
    Swal.fire({
      title: 'Delete Duplicate File?',
      text: 'This action cannot be undone!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#d33'
    }).then((result) => {
      if (result.isConfirmed) {
        fetch(`/api/delete/${fileId}`, { method: 'DELETE' })
          .then(r => r.json())
          .then(data => {
            if (data.status === 'success') {
              Swal.fire('Deleted!', 'The duplicate file has been deleted.', 'success');
              loadDuplicates(); // Refresh the list
            } else {
              Swal.fire('Error', data.error || 'Failed to delete file', 'error');
            }
          })
          .catch(err => {
            Swal.fire('Error', 'Failed to delete file: ' + err.message, 'error');
          });
      }
    });
  }

  // Smart suggestions
  const smartCards = document.getElementById('smartCards');
  if (smartCards) {
    fetch('/api/smart_suggestions')
      .then(r=>r.json())
      .then(suggestions=>{
        if (suggestions.length === 0) {
          smartCards.innerHTML = '<div class="col-12"><div class="alert alert-info">Upload some images to get smart folder suggestions</div></div>';
        } else {
          suggestions.forEach(suggestion=>{
            const col = document.createElement('div');
            col.className = 'col-md-6 col-lg-4 mb-3';
            col.innerHTML = `
              <div class="card h-100">
                <div class="card-body">
                  <h6 class="card-title"><i class="fa fa-image me-2"></i>${suggestion.file}</h6>
                  <p class="card-text"><span class="badge bg-primary">${suggestion.label}</span></p>
                  <small class="text-muted">${suggestion.hint}</small>
                </div>
              </div>`;
            smartCards.appendChild(col);
          });
        }
      });
  }

  // File tree
  const fileTree = document.getElementById('fileTree');
  if (fileTree) {
    fetch('/api/tree')
      .then(r=>r.json())
      .then(treeData=>{
        function renderTree(node, level = 0) {
          let html = `<div class="tree-node" style="margin-left: ${level * 20}px">`;
          if (node.is_dir) {
            html += `<i class="fa fa-folder me-2"></i><strong>${node.name}</strong>`;
            if (node.children.length > 0) {
              html += '<div class="tree-children">';
              node.children.forEach(child => html += renderTree(child, level + 1));
              html += '</div>';
            }
          } else {
            html += `<i class="fa fa-file me-2"></i>${node.name}`;
          }
          html += '</div>';
          return html;
        }
        fileTree.innerHTML = renderTree(treeData);
      });
  }

  // File Tree Refresh Button
  const treeRefreshBtn = document.querySelector('#treePanel .btn-outline-primary');
  if (treeRefreshBtn) {
    treeRefreshBtn.addEventListener('click', () => {
      const fileTree = document.getElementById('fileTree');
      if (fileTree) {
        fileTree.innerHTML = '<div class="text-center"><div class="spinner-border" role="status"></div><p class="mt-2">Loading file tree...</p></div>';
        fetch('/api/tree')
          .then(r => r.json())
          .then(treeData => {
            function renderTree(node, level = 0) {
              let html = `<div class="tree-node" style="margin-left: ${level * 20}px">`;
              if (node.is_dir) {
                html += `<i class="fa fa-folder me-2"></i><strong>${node.name}</strong>`;
                if (node.children.length > 0) {
                  html += '<div class="tree-children">';
                  node.children.forEach(child => html += renderTree(child, level + 1));
                  html += '</div>';
                }
                if (node.files && node.files.length > 0) {
                  node.files.forEach(file => {
                    html += `<div class="tree-node" style="margin-left: ${(level + 1) * 20}px">
                      <i class="fa fa-file me-2"></i>${file.name}
                    </div>`;
                  });
                }
              } else {
                html += `<i class="fa fa-file me-2"></i>${node.name}`;
              }
              html += '</div>';
              return html;
            }
            fileTree.innerHTML = renderTree(treeData);
          })
          .catch(err => {
            fileTree.innerHTML = '<div class="alert alert-danger">Error loading file tree: ' + err.message + '</div>';
          });
      }
    });
  }

  // Auto Categorize Button
  const autoCategorizeBtn = document.querySelector('#searchPanel .btn-outline-success');
  if (autoCategorizeBtn) {
    autoCategorizeBtn.addEventListener('click', () => {
      const results = document.getElementById('searchResults');
      if (results) {
        results.innerHTML = '<div class="col-12"><div class="alert alert-info"><i class="fa fa-spinner fa-spin me-2"></i>Analyzing files for categorization...</div></div>';
        
        // Get all files and categorize them
        fetch('/api/search?q=')
          .then(r => r.json())
          .then(files => {
            if (files.length === 0) {
              results.innerHTML = '<div class="col-12"><div class="alert alert-warning">No files found to categorize</div></div>';
              return;
            }
            
            const categorizedFiles = [];
            let processed = 0;
            
            files.forEach(file => {
              fetch('/api/categorize', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: file.content || file.filename })
              })
              .then(r => r.json())
              .then(data => {
                categorizedFiles.push({
                  ...file,
                  categories: data.categories
                });
                processed++;
                
                if (processed === files.length) {
                  displayCategorizedResults(categorizedFiles);
                }
              })
              .catch(err => {
                console.error('Categorization error:', err);
                processed++;
                if (processed === files.length) {
                  displayCategorizedResults(categorizedFiles);
                }
              });
            });
          })
          .catch(err => {
            results.innerHTML = '<div class="col-12"><div class="alert alert-danger">Error loading files: ' + err.message + '</div></div>';
          });
      }
    });
  }

  function displayCategorizedResults(files) {
    const results = document.getElementById('searchResults');
    if (!results) return;
    
    results.innerHTML = '';
    
    if (files.length === 0) {
      results.innerHTML = '<div class="col-12"><div class="alert alert-warning">No files could be categorized</div></div>';
      return;
    }
    
    files.forEach(file => {
      const col = document.createElement('div');
      col.className = 'col-md-6 col-lg-4 mb-3';
      col.innerHTML = `
        <div class="card h-100 shadow-sm">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <h6 class="card-title mb-0"><i class="fa fa-file me-2"></i>${file.filename}</h6>
              <div class="form-check">
                <input class="form-check-input file-checkbox" type="checkbox" value="${file.id}" id="file-${file.id}">
              </div>
            </div>
            <div class="mb-2">
              ${(file.categories || []).map(cat => `<span class="badge bg-primary me-1">${cat}</span>`).join('')}
            </div>
            <p class="card-text small text-muted">${(file.content||'').slice(0,100)}${(file.content||'').length > 100 ? '...' : ''}</p>
          </div>
          <div class="card-footer bg-transparent">
            <a class="btn btn-primary btn-sm" href="/api/download/${file.id}">
              <i class="fa fa-download me-1"></i>Download
            </a>
          </div>
        </div>`;
      results.appendChild(col);
    });
    
    // Add event listeners for checkboxes
    results.querySelectorAll('.file-checkbox').forEach(checkbox => {
      checkbox.addEventListener('change', function() {
        if (this.checked) {
          addSelectedFile(this.value);
        } else {
          removeSelectedFile(this.value);
        }
      });
    });
  }

  // Clean Duplicates Button
  const cleanDuplicatesBtn = document.querySelector('#duplicatesPanel .btn-outline-warning');
  if (cleanDuplicatesBtn) {
    cleanDuplicatesBtn.addEventListener('click', () => {
      Swal.fire({
        title: 'Clean Duplicates',
        text: 'This will delete duplicate files, keeping only one copy of each. Are you sure?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Yes, clean them!'
      }).then((result) => {
        if (result.isConfirmed) {
          fetch('/api/duplicates')
            .then(r => r.json())
            .then(groups => {
              const duplicateIds = [];
              groups.forEach(group => {
                // Keep the first file, mark others for deletion
                for (let i = 1; i < group.length; i++) {
                  duplicateIds.push(group[i].id);
                }
              });
              
              if (duplicateIds.length === 0) {
                Swal.fire('No Duplicates', 'No duplicate files found to clean.', 'info');
                return;
              }
              
              return fetch('/api/batch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'delete', file_ids: duplicateIds })
              });
            })
            .then(r => r ? r.json() : null)
            .then(results => {
              if (results) {
                const deleted = results.filter(r => r.status === 'deleted').length;
                Swal.fire('Success!', `${deleted} duplicate files have been removed.`, 'success');
                // Refresh duplicates table
                location.reload();
              }
            })
            .catch(err => {
              Swal.fire('Error', 'Failed to clean duplicates: ' + err.message, 'error');
            });
        }
      });
    });
  }

  // Analyze Images Button
  const analyzeImagesBtn = document.querySelector('#smartPanel .btn-outline-primary');
  if (analyzeImagesBtn) {
    analyzeImagesBtn.addEventListener('click', () => {
      const smartCards = document.getElementById('smartCards');
      if (smartCards) {
        smartCards.innerHTML = '<div class="col-12"><div class="alert alert-info"><i class="fa fa-spinner fa-spin me-2"></i>Analyzing images...</div></div>';
        
        fetch('/api/smart_suggestions')
          .then(r => {
            if (!r.ok) {
              throw new Error(`HTTP ${r.status}: ${r.statusText}`);
            }
            const contentType = r.headers.get('content-type');
            if (!contentType || !contentType.includes('application/json')) {
              throw new Error('Server returned non-JSON response');
            }
            return r.json();
          })
          .then(suggestions => {
            if (suggestions.length === 0) {
              smartCards.innerHTML = '<div class="col-12"><div class="alert alert-info">No images found to analyze</div></div>';
            } else {
              smartCards.innerHTML = '';
              suggestions.forEach(suggestion => {
                const col = document.createElement('div');
                col.className = 'col-md-6 col-lg-4 mb-3';
                col.innerHTML = `
                  <div class="card h-100">
                    <div class="card-body">
                      <h6 class="card-title"><i class="fa fa-image me-2"></i>${suggestion.file}</h6>
                      <p class="card-text"><span class="badge bg-primary">${suggestion.label}</span></p>
                      <small class="text-muted">${suggestion.hint}</small>
                    </div>
                  </div>`;
                smartCards.appendChild(col);
              });
            }
          })
          .catch(err => {
            console.error('Image analysis error:', err);
            smartCards.innerHTML = '<div class="col-12"><div class="alert alert-danger">Error analyzing images: ' + err.message + '</div></div>';
          });
      }
    });
  }

  // Enhanced File Conversion Functionality
  const convertBtn = document.getElementById('convertBtn');
  const convertInput = document.getElementById('convertInput');
  const convertFormat = document.getElementById('convertFormat');
  const convertOutput = document.getElementById('convertOutput');

  if (convertBtn && convertInput && convertFormat && convertOutput) {
    // File input change handler
    convertInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        // Show file info
        const fileInfo = document.createElement('div');
        fileInfo.className = 'alert alert-info';
        fileInfo.innerHTML = `
          <div class="d-flex align-items-center">
            <i class="fa fa-file me-2"></i>
            <div>
              <strong>Selected:</strong> ${file.name}<br>
              <small>Size: ${(file.size / 1024 / 1024).toFixed(2)} MB | Type: ${file.type || 'Unknown'}</small>
            </div>
          </div>
        `;
        convertOutput.innerHTML = '';
        convertOutput.appendChild(fileInfo);
        
        // Auto-suggest format based on file type
        const currentExt = file.name.split('.').pop().toLowerCase();
        const formatMap = {
          'txt': 'pdf',
          'doc': 'pdf',
          'docx': 'pdf',
          'xls': 'pdf',
          'xlsx': 'pdf',
          'ppt': 'pdf',
          'pptx': 'pdf',
          'jpg': 'pdf',
          'jpeg': 'pdf',
          'png': 'pdf'
        };
        
        if (formatMap[currentExt]) {
          convertFormat.value = formatMap[currentExt];
        }
      }
    });

    convertBtn.addEventListener('click', () => {
      const file = convertInput.files[0];
      const format = convertFormat.value;
      
      if (!file) {
        Swal.fire({
          title: 'No File Selected',
          text: 'Please select a file to convert.',
          icon: 'warning',
          confirmButtonColor: '#667eea'
        });
        return;
      }
      
      // Validate file size (200MB limit)
      if (file.size > 200 * 1024 * 1024) {
        Swal.fire({
          title: 'File Too Large',
          text: 'File size must be less than 200MB.',
          icon: 'error',
          confirmButtonColor: '#667eea'
        });
        return;
      }
      
      // Show conversion options
      Swal.fire({
        title: 'Convert File',
        html: `
          <div class="text-start">
            <p><strong>File:</strong> ${file.name}</p>
            <p><strong>Size:</strong> ${(file.size / 1024 / 1024).toFixed(2)} MB</p>
            <p><strong>Convert to:</strong> ${format.toUpperCase()}</p>
          </div>
        `,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Convert',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#667eea',
        cancelButtonColor: '#6c757d'
      }).then((result) => {
        if (result.isConfirmed) {
          performConversion(file, format);
        }
      });
    });
  }

  function performConversion(file, format) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('format', format);
    
    convertBtn.disabled = true;
    convertBtn.innerHTML = '<i class="fa fa-spinner fa-spin me-1"></i>Converting...';
    
    // Show detailed progress
    convertOutput.innerHTML = `
      <div class="alert alert-info">
        <div class="d-flex align-items-center">
          <i class="fa fa-spinner fa-spin me-2"></i>
          <div>
            <strong>Converting ${file.name} to ${format.toUpperCase()}...</strong><br>
            <small>This may take a few moments depending on file size</small>
          </div>
        </div>
        <div class="progress mt-2" style="height: 6px;">
          <div class="progress-bar progress-bar-striped progress-bar-animated" 
               role="progressbar" style="width: 100%"></div>
        </div>
      </div>
    `;
    
    fetch('/api/convert', {
      method: 'POST',
      body: formData
    })
    .then(response => {
      if (!response.ok) {
        return response.json().then(err => {
          throw new Error(err.error || 'Conversion failed');
        });
      }
      return response.json();
    })
    .then(data => {
      if (data.status === 'success') {
        // Show success message with options
        convertOutput.innerHTML = `
          <div class="alert alert-success">
            <div class="d-flex align-items-center">
              <i class="fa fa-check-circle me-2"></i>
              <div>
                <strong>Conversion Successful!</strong><br>
                <small>${data.original_filename} → ${data.converted_filename}</small>
              </div>
            </div>
          </div>
        `;
        
        // Show success modal with options
        Swal.fire({
          title: 'Conversion Complete!',
          html: `
            <div class="text-start">
              <div class="conversion-result mb-3">
                <div class="d-flex align-items-center mb-2">
                  <i class="fa fa-file me-2 text-muted"></i>
                  <span><strong>Original:</strong> ${data.original_filename}</span>
                </div>
                <div class="d-flex align-items-center mb-2">
                  <i class="fa fa-arrow-down me-2 text-success"></i>
                  <span><strong>Converted:</strong> ${data.converted_filename}</span>
                </div>
              </div>
              <hr>
              <div class="d-flex gap-2 justify-content-center">
                <button class="btn btn-primary btn-sm" onclick="downloadConvertedFile('${data.download_url}')">
                  <i class="fa fa-download me-1"></i>Download
                </button>
                <button class="btn btn-success btn-sm" onclick="loadConversionHistory()">
                  <i class="fa fa-history me-1"></i>View History
                </button>
              </div>
            </div>
          `,
          icon: 'success',
          showCancelButton: true,
          confirmButtonText: 'Close',
          cancelButtonText: 'Convert Another',
          confirmButtonColor: '#667eea'
        }).then((result) => {
          if (result.dismiss === Swal.DismissReason.cancel) {
            // Clear form for next conversion
            convertInput.value = '';
            convertOutput.innerHTML = '';
          }
          // Refresh conversion history
          loadConversionHistory();
        });
      } else {
        throw new Error(data.error || 'Conversion failed');
      }
    })
    .catch(err => {
      convertOutput.innerHTML = `
        <div class="alert alert-danger">
          <div class="d-flex align-items-center">
            <i class="fa fa-exclamation-triangle me-2"></i>
            <div>
              <strong>Conversion Failed</strong><br>
              <small>${err.message}</small>
            </div>
          </div>
        </div>
      `;
      
      Swal.fire({
        title: 'Conversion Failed',
        text: err.message,
        icon: 'error',
        confirmButtonColor: '#667eea'
      });
    })
    .finally(() => {
      convertBtn.disabled = false;
      convertBtn.innerHTML = '<i class="fa fa-magic me-1"></i>Convert';
    });
  }

  // Conversion History Functions
  function loadConversionHistory() {
    const historyContainer = document.getElementById('conversionHistory');
    if (!historyContainer) return;
    
    fetch('/api/conversion_history')
      .then(r => r.json())
      .then(history => {
        if (history.length === 0) {
          historyContainer.innerHTML = `
            <div class="col-12">
              <div class="alert alert-info">
                <i class="fa fa-info-circle me-2"></i>
                No conversions yet. Upload a file and convert it to see your history here.
              </div>
            </div>
          `;
          return;
        }
        
        historyContainer.innerHTML = '';
        history.forEach(conv => {
          const col = document.createElement('div');
          col.className = 'col-md-6 col-lg-4';
          col.innerHTML = `
            <div class="card conversion-card h-100">
              <div class="card-body">
                <div class="d-flex align-items-start mb-3">
                  <div class="conversion-icon me-3">
                    <i class="fa fa-file-export text-primary"></i>
                  </div>
                  <div class="flex-grow-1">
                    <h6 class="card-title mb-1">${conv.original_filename}</h6>
                    <p class="card-text small text-muted mb-2">
                      <i class="fa fa-arrow-right me-1"></i>
                      ${conv.converted_filename}
                    </p>
                    <div class="conversion-meta">
                      <span class="badge bg-secondary me-1">${conv.original_format.toUpperCase()}</span>
                      <span class="badge bg-success me-1">${conv.target_format.toUpperCase()}</span>
                      <span class="badge bg-info">${(conv.file_size / 1024).toFixed(1)} KB</span>
                    </div>
                  </div>
                </div>
                <div class="conversion-actions">
                  <div class="d-flex gap-1 flex-wrap">
                    <a class="btn btn-primary btn-sm" href="${conv.download_url}" title="Download">
                      <i class="fa fa-download"></i>
                    </a>
                    <button class="btn btn-outline-info btn-sm converted-preview-btn" data-conversion-id="${conv.id}" title="Preview">
                      <i class="fa fa-eye"></i>
                    </button>
                    <button class="btn btn-outline-success btn-sm converted-view-btn" data-conversion-id="${conv.id}" title="View">
                      <i class="fa fa-external-link-alt"></i>
                    </button>
                    <button class="btn btn-outline-warning btn-sm converted-edit-btn" data-conversion-id="${conv.id}" title="Edit">
                      <i class="fa fa-edit"></i>
                    </button>
                    <button class="btn btn-outline-secondary btn-sm converted-share-btn" data-conversion-id="${conv.id}" title="Share">
                      <i class="fa fa-share"></i>
                    </button>
                    <button class="btn btn-outline-dark btn-sm converted-copy-btn" data-conversion-id="${conv.id}" title="Copy Link">
                      <i class="fa fa-link"></i>
                    </button>
                  </div>
                </div>
              </div>
              <div class="card-footer bg-transparent">
                <small class="text-muted">
                  <i class="fa fa-clock me-1"></i>
                  ${new Date(conv.created_at).toLocaleString()}
                </small>
              </div>
            </div>
          `;
          historyContainer.appendChild(col);
        });
        
        // Add event listeners for conversion history buttons
        addConversionHistoryEventListeners();
      })
      .catch(err => {
        console.error('Failed to load conversion history:', err);
        historyContainer.innerHTML = `
          <div class="col-12">
            <div class="alert alert-danger">
              <i class="fa fa-exclamation-triangle me-2"></i>
              Failed to load conversion history: ${err.message}
            </div>
          </div>
        `;
      });
  }
  
  function addConversionHistoryEventListeners() {
    // Preview buttons
    document.querySelectorAll('.converted-preview-btn').forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const conversionId = this.getAttribute('data-conversion-id');
        previewConvertedFile(conversionId);
      });
    });
    
    // View buttons
    document.querySelectorAll('.converted-view-btn').forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const conversionId = this.getAttribute('data-conversion-id');
        viewConvertedFile(conversionId);
      });
    });
    
    // Edit buttons
    document.querySelectorAll('.converted-edit-btn').forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const conversionId = this.getAttribute('data-conversion-id');
        editConvertedFile(conversionId);
      });
    });
    
    // Share buttons
    document.querySelectorAll('.converted-share-btn').forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const conversionId = this.getAttribute('data-conversion-id');
        shareConvertedFile(conversionId);
      });
    });
    
    // Copy buttons
    document.querySelectorAll('.converted-copy-btn').forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const conversionId = this.getAttribute('data-conversion-id');
        copyConvertedFileLink(conversionId);
      });
    });
  }
  
  function downloadConvertedFile(downloadUrl) {
    window.open(downloadUrl, '_blank');
  }
  
  function previewConvertedFile(conversionId) {
    // For now, we'll use the same preview logic as regular files
    // In a full implementation, you'd create a specific endpoint for converted files
    Swal.fire('Info', 'Preview functionality for converted files will be implemented', 'info');
  }
  
  function viewConvertedFile(conversionId) {
    const viewUrl = `/api/download_conversion/${conversionId}`;
    window.open(viewUrl, '_blank');
  }
  
  function editConvertedFile(conversionId) {
    // For now, we'll show a message
    Swal.fire('Info', 'Edit functionality for converted files will be implemented', 'info');
  }
  
  function shareConvertedFile(conversionId) {
    const shareUrl = `${window.location.origin}/api/download_conversion/${conversionId}`;
    const filename = `converted_file_${conversionId}`;
    
    Swal.fire({
      title: 'Share Converted File',
      html: `
        <div class="text-start">
          <p><strong>Share Link:</strong></p>
          <div class="input-group mb-3">
            <input type="text" id="convertedShareUrl" class="form-control" value="${shareUrl}" readonly>
            <button class="btn btn-outline-secondary" onclick="copyToClipboard('convertedShareUrl')">
              <i class="fa fa-copy"></i>
            </button>
          </div>
          <hr>
          <div class="d-flex gap-2 justify-content-center flex-wrap">
            <button class="btn btn-primary btn-sm" onclick="shareToSocial('${shareUrl}', '${filename}', 'facebook')">
              <i class="fab fa-facebook"></i> Facebook
            </button>
            <button class="btn btn-info btn-sm" onclick="shareToSocial('${shareUrl}', '${filename}', 'twitter')">
              <i class="fab fa-twitter"></i> Twitter
            </button>
            <button class="btn btn-success btn-sm" onclick="shareToSocial('${shareUrl}', '${filename}', 'whatsapp')">
              <i class="fab fa-whatsapp"></i> WhatsApp
            </button>
            <button class="btn btn-danger btn-sm" onclick="shareToSocial('${shareUrl}', '${filename}', 'email')">
              <i class="fa fa-envelope"></i> Email
            </button>
          </div>
        </div>
      `,
      width: '600px',
      showCancelButton: true,
      confirmButtonText: 'Close',
      cancelButtonText: 'Cancel'
    });
  }
  
  function copyConvertedFileLink(conversionId) {
    const fileUrl = `${window.location.origin}/api/download_conversion/${conversionId}`;
    copyToClipboard('', fileUrl);
    Swal.fire({
      title: 'Link Copied!',
      text: 'Converted file download link copied to clipboard',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false
    });
  }

  // Refresh conversions button
  const refreshConversionsBtn = document.getElementById('refreshConversionsBtn');
  if (refreshConversionsBtn) {
    refreshConversionsBtn.addEventListener('click', () => {
      loadConversionHistory();
    });
  }
  
  // Load conversion history when conversions panel is shown
  const convertPanel = document.getElementById('convertPanel');
  if (convertPanel) {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
          if (!convertPanel.classList.contains('d-none')) {
            loadConversionHistory();
          }
        }
      });
    });
    observer.observe(convertPanel, { attributes: true });
  }

  // Auto Categorize Function
  function autoCategorize() {
    Swal.fire({
      title: 'Auto Categorize Files',
      text: 'This will automatically categorize your files based on their content and type.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes, categorize!',
      cancelButtonText: 'Cancel'
    }).then((result) => {
      if (result.isConfirmed) {
        // Show loading
        Swal.fire({
          title: 'Categorizing...',
          text: 'Please wait while we analyze your files',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });
        
        fetch('/api/categorize', { method: 'POST' })
          .then(r => r.json())
          .then(data => {
            Swal.fire('Success!', 'Files have been automatically categorized.', 'success');
          })
          .catch(err => {
            Swal.fire('Error', 'Failed to categorize files: ' + err.message, 'error');
          });
      }
    });
  }

  // Analyze Images Function
  function analyzeImages() {
    Swal.fire({
      title: 'Analyze Images',
      text: 'This will analyze your images using AI to suggest smart folders.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes, analyze!',
      cancelButtonText: 'Cancel'
    }).then((result) => {
      if (result.isConfirmed) {
        // Show loading
        Swal.fire({
          title: 'Analyzing Images...',
          text: 'Please wait while we analyze your images with AI',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });
        
        fetch('/api/smart_suggestions', { method: 'GET' })
          .then(r => r.json())
          .then(data => {
            if (data.error) {
              Swal.fire('Error', data.error, 'error');
            } else {
              Swal.fire('Success!', 'Images analyzed! Check the smart folder suggestions below.', 'success');
              // Refresh smart cards
              loadSmartSuggestions();
            }
          })
          .catch(err => {
            Swal.fire('Error', 'Failed to analyze images: ' + err.message, 'error');
          });
      }
    });
  }

  // Delete Selected Files Function
  function deleteSelectedFiles() {
    const selectedFiles = getSelectedFiles();
    if (selectedFiles.length === 0) {
      Swal.fire('No Selection', 'Please select files first by checking the boxes in search results.', 'warning');
      return;
    }
    
    Swal.fire({
      title: `Delete ${selectedFiles.length} Files?`,
      text: 'This action cannot be undone!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete them!',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#d33'
    }).then((result) => {
      if (result.isConfirmed) {
        // Show loading
        Swal.fire({
          title: 'Deleting Files...',
          text: 'Please wait while we delete the selected files',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });
        
        fetch('/api/batch_delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file_ids: selectedFiles })
        })
        .then(r => r.json())
        .then(data => {
          Swal.fire('Success!', `${data.deleted_count} files deleted successfully.`, 'success');
          clearSelection();
          // Refresh search results if visible
          const searchInput = document.getElementById('searchInput');
          if (searchInput && searchInput.value.trim()) {
            performSearch(searchInput.value.trim());
          }
        })
        .catch(err => {
          Swal.fire('Error', 'Failed to delete files: ' + err.message, 'error');
        });
      }
    });
  }

  // Move Selected to Folder Function
  function moveSelectedToFolder() {
    const selectedFiles = getSelectedFiles();
    if (selectedFiles.length === 0) {
      Swal.fire('No Selection', 'Please select files first by checking the boxes in search results.', 'warning');
      return;
    }
    
    Swal.fire({
      title: `Move ${selectedFiles.length} Files`,
      html: `
        <div class="text-start">
          <p>Enter the folder name to move the selected files to:</p>
          <input type="text" id="folderName" class="form-control" placeholder="e.g., Documents, Images, etc.">
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Move Files',
      cancelButtonText: 'Cancel',
      preConfirm: () => {
        const folderName = document.getElementById('folderName').value;
        if (!folderName.trim()) {
          Swal.showValidationMessage('Please enter a folder name');
          return false;
        }
        return { folder_name: folderName.trim() };
      }
    }).then((result) => {
      if (result.isConfirmed) {
        // Show loading
        Swal.fire({
          title: 'Moving Files...',
          text: 'Please wait while we move the files',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });
        
        fetch('/api/batch_move', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            file_ids: selectedFiles,
            folder_name: result.value.folder_name
          })
        })
        .then(r => r.json())
        .then(data => {
          Swal.fire('Success!', `${data.moved_count} files moved to "${result.value.folder_name}".`, 'success');
          clearSelection();
          // Refresh search results if visible
          const searchInput = document.getElementById('searchInput');
          if (searchInput && searchInput.value.trim()) {
            performSearch(searchInput.value.trim());
          }
        })
        .catch(err => {
          Swal.fire('Error', 'Failed to move files: ' + err.message, 'error');
        });
      }
    });
  }

  // Load Smart Suggestions Function
  function loadSmartSuggestions() {
    const smartCards = document.getElementById('smartCards');
    if (!smartCards) return;
    
    fetch('/api/smart_suggestions')
      .then(r => r.json())
      .then(suggestions => {
        if (suggestions.error) {
          smartCards.innerHTML = `
            <div class="col-12">
              <div class="alert alert-warning">
                <i class="fa fa-exclamation-triangle me-2"></i>
                ${suggestions.error}
              </div>
            </div>
          `;
          return;
        }
        
        if (suggestions.length === 0) {
          smartCards.innerHTML = `
            <div class="col-12">
              <div class="alert alert-info">
                <i class="fa fa-info-circle me-2"></i>
                Upload some images to get AI-powered folder suggestions
              </div>
            </div>
          `;
          return;
        }
        
        smartCards.innerHTML = '';
        suggestions.forEach(suggestion => {
          const col = document.createElement('div');
          col.className = 'col-md-6 col-lg-4 mb-3';
          col.innerHTML = `
            <div class="card smart-suggestion-card h-100">
              <div class="card-body">
                <h5 class="card-title">
                  <i class="fa fa-folder me-2 text-primary"></i>
                  ${suggestion.folder_name}
                </h5>
                <p class="card-text">${suggestion.description}</p>
                <div class="suggestion-files">
                  <small class="text-muted">Suggested files:</small>
                  <div class="mt-2">
                    ${suggestion.files.map(file => `
                      <span class="badge bg-light text-dark me-1 mb-1">${file}</span>
                    `).join('')}
                  </div>
                </div>
              </div>
              <div class="card-footer bg-transparent">
                <button class="btn btn-primary btn-sm w-100" onclick="createSmartFolder('${suggestion.folder_name}')">
                  <i class="fa fa-plus me-1"></i>Create Folder
                </button>
              </div>
            </div>
          `;
          smartCards.appendChild(col);
        });
      })
      .catch(err => {
        console.error('Failed to load smart suggestions:', err);
        smartCards.innerHTML = `
          <div class="col-12">
            <div class="alert alert-danger">
              <i class="fa fa-exclamation-triangle me-2"></i>
              Failed to load smart suggestions: ${err.message}
            </div>
          </div>
        `;
      });
  }

  // Create Smart Folder Function
  function createSmartFolder(folderName) {
    Swal.fire({
      title: `Create "${folderName}" Folder?`,
      text: 'This will create a new folder and organize related files into it.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes, create it!',
      cancelButtonText: 'Cancel'
    }).then((result) => {
      if (result.isConfirmed) {
        // Show loading
        Swal.fire({
          title: 'Creating Folder...',
          text: 'Please wait while we create the folder and organize files',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });
        
        fetch('/api/create_smart_folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ folder_name: folderName })
        })
        .then(r => r.json())
        .then(data => {
          Swal.fire('Success!', `Folder "${folderName}" created with ${data.moved_files} files organized.`, 'success');
          loadSmartSuggestions(); // Refresh suggestions
        })
        .catch(err => {
          Swal.fire('Error', 'Failed to create folder: ' + err.message, 'error');
        });
      }
    });
  }

  // Batch Operations
  const deleteSelectedBtn = document.querySelector('#batchPanel .btn-outline-danger');
  const moveToFolderBtn = document.querySelector('#batchPanel .btn-outline-primary');

  if (deleteSelectedBtn) {
    deleteSelectedBtn.addEventListener('click', () => {
      const selectedFiles = getSelectedFiles();
      if (selectedFiles.length === 0) {
        Swal.fire('No Files Selected', 'Please select files from other panels first.', 'warning');
        return;
      }
      
      Swal.fire({
        title: 'Delete Selected Files',
        text: `Are you sure you want to delete ${selectedFiles.length} files?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Yes, delete them!'
      }).then((result) => {
        if (result.isConfirmed) {
          fetch('/api/batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delete', file_ids: selectedFiles })
          })
          .then(r => r.json())
          .then(results => {
            const deleted = results.filter(r => r.status === 'deleted').length;
            Swal.fire('Success!', `${deleted} files have been deleted.`, 'success');
            clearSelectedFiles();
            updateBatchList();
          })
          .catch(err => {
            Swal.fire('Error', 'Failed to delete files: ' + err.message, 'error');
          });
        }
      });
    });
  }

  // Global file selection tracking
  let selectedFiles = [];
  
  function getSelectedFiles() {
    return selectedFiles;
  }
  
  function addSelectedFile(fileId) {
    if (!selectedFiles.includes(fileId)) {
      selectedFiles.push(fileId);
      updateBatchList();
    }
  }
  
  function removeSelectedFile(fileId) {
    selectedFiles = selectedFiles.filter(id => id !== fileId);
    updateBatchList();
  }
  
  function clearSelectedFiles() {
    selectedFiles = [];
    updateBatchList();
  }
  
  function updateBatchList() {
    const batchList = document.getElementById('batchList');
    if (!batchList) return;
    
    if (selectedFiles.length === 0) {
      batchList.innerHTML = '<div class="col-12"><div class="alert alert-info"><i class="fa fa-info-circle me-2"></i>Select files from other panels to perform batch operations</div></div>';
    } else {
      batchList.innerHTML = `<div class="col-12"><div class="alert alert-success"><i class="fa fa-check me-2"></i>${selectedFiles.length} files selected for batch operations</div></div>`;
    }
  }

  // Dark mode toggle
  const darkToggle = document.getElementById('darkToggle');
  if (darkToggle){
    darkToggle.addEventListener('click', ()=>{
      document.body.classList.toggle('dark');
      const isDark = document.body.classList.contains('dark');
      darkToggle.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
      localStorage.setItem('ifos_dark', isDark ? '1' : '0');
    });
    if (localStorage.getItem('ifos_dark') === '1'){
      document.body.classList.add('dark');
      darkToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
    }
  }

  // Select All and Clear Selection buttons
  const selectAllBtn = document.getElementById('selectAllBtn');
  const clearSelectionBtn = document.getElementById('clearSelectionBtn');

  if (selectAllBtn) {
    selectAllBtn.addEventListener('click', () => {
      const checkboxes = document.querySelectorAll('.file-checkbox');
      checkboxes.forEach(checkbox => {
        if (!checkbox.checked) {
          checkbox.checked = true;
          addSelectedFile(checkbox.value);
        }
      });
    });
  }

  if (clearSelectionBtn) {
    clearSelectionBtn.addEventListener('click', () => {
      const checkboxes = document.querySelectorAll('.file-checkbox');
      checkboxes.forEach(checkbox => {
        checkbox.checked = false;
      });
      clearSelectedFiles();
    });
  }

  // Show/hide selection buttons based on current panel
  function updateSelectionButtons() {
    const hasCheckboxes = document.querySelectorAll('.file-checkbox').length > 0;
    if (selectAllBtn) selectAllBtn.style.display = hasCheckboxes ? 'inline-block' : 'none';
    if (clearSelectionBtn) clearSelectionBtn.style.display = hasCheckboxes ? 'inline-block' : 'none';
  }

  // Override showPanel to update selection buttons
  const originalShowPanel = showPanel;
  showPanel = function(id) {
    originalShowPanel(id);
    setTimeout(updateSelectionButtons, 100); // Small delay to ensure DOM is updated
  };

  // Initialize batch list
  updateBatchList();
})();
