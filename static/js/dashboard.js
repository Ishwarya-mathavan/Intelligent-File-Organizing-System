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

  // Enhanced Search with real-time results
  const searchBtn = document.getElementById('searchBtn');
  const searchInput = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');
  
  function performSearch(query) {
    if (!query.trim()) {
      results.innerHTML = '<div class="col-12"><div class="alert alert-info"><i class="fa fa-info-circle me-2"></i>Enter a search term to find files</div></div>';
      return;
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
      .then(r=>r.json())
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
                  <div class="d-flex gap-2">
                    <a class="btn btn-primary btn-sm flex-fill" href="/api/download/${item.id}">
                      <i class="fa fa-download me-1"></i>Download
                    </a>
                    <button class="btn btn-outline-info btn-sm" onclick="previewFile('${item.id}')">
                      <i class="fa fa-eye"></i>
                    </button>
                  </div>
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
    // Placeholder for file preview functionality
    Swal.fire({
      title: 'File Preview',
      text: 'File preview functionality will be implemented here',
      icon: 'info'
    });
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

  // Enhanced Duplicates table
  const dupsTableEl = document.getElementById('dupsTable');
  if (dupsTableEl){
    fetch('/api/duplicates')
      .then(r=>r.json())
      .then(groups=>{
        const tbody = dupsTableEl.querySelector('tbody');
        if (groups.length === 0) {
          tbody.innerHTML = '<tr><td colspan="2" class="text-center text-muted">No duplicates found</td></tr>';
        } else {
          groups.forEach(group=>{
            const tr = document.createElement('tr');
            tr.innerHTML = `
              <td><span class="badge bg-warning">${group.length} files</span></td>
              <td>${group.map(g=>`<span class="badge bg-secondary me-1">${g.filename}</span>`).join('')}</td>`;
            tbody.appendChild(tr);
          });
          $(dupsTableEl).DataTable({
            responsive: true,
            pageLength: 10
          });
        }
      })
      .catch(err=>{
        const tbody = dupsTableEl.querySelector('tbody');
        tbody.innerHTML = '<tr><td colspan="2" class="text-center text-danger">Error loading duplicates</td></tr>';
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
          .then(r => r.json())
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
      return response.blob();
    })
    .then(blob => {
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${file.name.split('.')[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      // Show success message
      convertOutput.innerHTML = `
        <div class="alert alert-success">
          <div class="d-flex align-items-center">
            <i class="fa fa-check-circle me-2"></i>
            <div>
              <strong>Conversion Successful!</strong><br>
              <small>File has been converted and downloaded as ${file.name.split('.')[0]}.${format}</small>
            </div>
          </div>
        </div>
      `;
      
      // Show success notification
      Swal.fire({
        title: 'Success!',
        text: `File converted to ${format.toUpperCase()} successfully!`,
        icon: 'success',
        confirmButtonColor: '#667eea',
        timer: 3000,
        timerProgressBar: true
      });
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
