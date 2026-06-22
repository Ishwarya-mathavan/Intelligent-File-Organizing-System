

### macOS & Linux Setup

1. **Open Terminal** and navigate to the project directory:
   ```bash
   cd IFO
   ```

2. **Create a virtual environment**:
   ```bash
   python3 -m venv venv
   ```

3. **Activate the virtual environment**:
   ```bash
   source venv/bin/activate
   ```

4. **Install the required packages**:
   ```bash
   pip install --upgrade pip
   pip install -r requirements.txt
   ```

5. **Run the web application**:
   ```bash
   python run.py
   ```

6. **Access the website**:
   - Open your browser and go to: **[http://localhost:5002](http://localhost:5002)**
   - Default login credentials:
     - **Admin**: `admin` / `admin123`
     - **Demo**: `demo` / `demo123`

---

### Windows Setup

1. **Open Command Prompt or PowerShell** and navigate to the project directory:
   ```cmd
   cd IFO
   ```

2. **Create a virtual environment**:
   ```cmd
   python -m venv venv
   ```

3. **Activate the virtual environment**:
   - **Command Prompt (cmd)**:
     ```cmd
     venv\Scripts\activate.bat
     ```
   - **PowerShell**:
     ```powershell
     venv\Scripts\Activate.ps1
     ```
   - **Git Bash**:
     ```bash
     source venv/Scripts/activate
     ```

4. **Install the required packages**:
   ```cmd
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   ```

5. **Run the web application**:
   ```cmd
   python run.py
   ```

6. **Access the website**:
   - Open your browser and go to: **[http://localhost:5002](http://localhost:5002)**
   - Default login credentials:
     - **Admin**: `admin` / `admin123`
     - **Demo**: `demo` / `demo123`
