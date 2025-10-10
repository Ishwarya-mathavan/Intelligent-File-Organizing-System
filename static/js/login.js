(function(){
  const form = document.getElementById('loginForm');
  if (!form) return;
  const userInput = document.getElementById('username');
  const saved = localStorage.getItem('ifos_username');
  if (saved) userInput.value = saved;
  form.addEventListener('submit', function(){
    const remember = document.getElementById('remember');
    if (remember && remember.checked) {
      localStorage.setItem('ifos_username', userInput.value);
    } else {
      localStorage.removeItem('ifos_username');
    }
  });
})();
