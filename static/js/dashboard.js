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
    progressDiv.innerHTML = `<div class="d-flex justify-content-between align-items-center"><span>${file.name}</span><div class="spinner-border spinner-border-sm" role="status"></div></div>`;
    progress.appendChild(progressDiv);
    
    fetch('/api/upload', { method: 'POST', body: fd })
      .then(r=>r.json())
      .then(res=>{
        if (res.error) throw new Error(res.error);
        progressDiv.innerHTML = `<div class="d-flex justify-content-between align-items-center"><span>${file.name}</span><span class="text-success"><i class="fa fa-check"></i> Uploaded</span></div>`;
        setTimeout(() => progressDiv.remove(), 3000);
      })
      .catch(err=>{
        progressDiv.innerHTML = `<div class="d-flex justify-content-between align-items-center"><span>${file.name}</span><span class="text-danger"><i class="fa fa-times"></i> Failed</span></div>`;
        Swal.fire('Upload failed', err.message, 'error');
      });
  }

  if (dropzone){
    ['dragenter','dragover','dragleave','drop'].forEach(eventName=>{
      dropzone.addEventListener(eventName, e=>{ e.preventDefault(); e.stopPropagation(); });
    });
    ['dragenter','dragover'].forEach(eventName=>{
      dropzone.addEventListener(eventName, ()=>dropzone.classList.add('drag-over'));
    });
    ['dragleave','drop'].forEach(eventName=>{
      dropzone.addEventListener(eventName, ()=>dropzone.classList.remove('drag-over'));
    });
    dropzone.addEventListener('drop', e=>{
      const files = e.dataTransfer.files;
      [...files].forEach(uploadFile);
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
      results.innerHTML = '<div class="col-12"><div class="alert alert-info">Enter a search term to find files</div></div>';
      return;
    }
    
    searchBtn.disabled = true;
    searchBtn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Searching...';
    
    fetch('/api/search?q=' + encodeURIComponent(query))
      .then(r=>r.json())
      .then(items=>{
        results.innerHTML = '';
        if (items.length === 0) {
          results.innerHTML = '<div class="col-12"><div class="alert alert-warning">No files found matching your search</div></div>';
        } else {
          items.forEach(item=>{
            const col = document.createElement('div');
            col.className = 'col-md-6 col-lg-4 mb-3';
            col.innerHTML = `
              <div class="card h-100 shadow-sm">
                <div class="card-body">
                  <h6 class="card-title"><i class="fa fa-file me-2"></i>${item.filename}</h6>
                  <p class="card-text small text-muted">${(item.content||'').slice(0,150)}${(item.content||'').length > 150 ? '...' : ''}</p>
                </div>
                <div class="card-footer bg-transparent">
                  <a class="btn btn-primary btn-sm" href="/api/download/${item.id}">
                    <i class="fa fa-download me-1"></i>Download
                  </a>
                </div>
              </div>`;
            results.appendChild(col);
          });
        }
      })
      .catch(err=>{
        results.innerHTML = '<div class="col-12"><div class="alert alert-danger">Search failed: ' + err.message + '</div></div>';
      })
      .finally(()=>{
        searchBtn.disabled = false;
        searchBtn.innerHTML = '<i class="fa fa-search"></i> Search';
      });
  }

  if (searchBtn && searchInput) {
    searchBtn.addEventListener('click', ()=>performSearch(searchInput.value.trim()));
    searchInput.addEventListener('keypress', e=>{
      if (e.key === 'Enter') performSearch(searchInput.value.trim());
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
})();
