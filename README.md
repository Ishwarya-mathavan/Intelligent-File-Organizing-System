# 🗂️ IntelliFile Organizer (IFO)

An intelligent file management system that uses AI to automatically organize, categorize, and process your files.

## ✨ Features

### 🔍 **Smart File Organization**
- **AI-Powered Categorization**: Automatically categorizes files using OpenAI GPT-4o-mini or Google Gemini
- **Intelligent Search**: Find files by name or content using custom Trie-based search engine
- **Duplicate Detection**: Identify and remove duplicate files using MD5 hashing
- **File Tree Visualization**: Browse your files in a hierarchical tree structure

### 📁 **File Processing**
- **Multi-Format Support**: Upload and process various file types (PDF, images, documents, etc.)
- **Text Extraction**: Extract text from PDFs and images using OCR (Tesseract)
- **EXIF Metadata**: Extract and store image metadata
- **Format Conversion**: Convert files between PDF, DOCX, PPTX, and XLSX formats

### 🤖 **AI Features**
- **Smart Folder Suggestions**: AI analyzes images to suggest folder organization
- **Content Analysis**: Extract and index text content for search
- **Computer Vision**: Face detection and image classification using OpenCV

### 🎨 **Modern Interface**
- **Responsive Design**: Works on desktop and mobile devices
- **Dark Mode**: Toggle between light and dark themes
- **Drag & Drop Upload**: Easy file upload with progress tracking
- **Batch Operations**: Select and process multiple files at once

## 🚀 Quick Start & Run Guide

Below are the instructions to set up and run the website on both **macOS** and **Windows**.

### Prerequisites
- **Python 3.8 or higher** installed on your system.
- **pip** (Python package manager).
- **Tesseract OCR** (optional, required for text extraction from images):
  - **macOS**: `brew install tesseract`
  - **Windows**: Download the installer from UB Mannheim, install it, and optionally add it to your system Path or specify `TESSERACT_CMD` in your `.env` file (e.g., `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe`).
- **Pandoc** (optional, required for document conversions to/from PDF/DOCX/PPTX/XLSX):
  - **macOS**: `brew install pandoc`
  - **Windows**: Install via winget: `winget install pandoc` or download from the Pandoc website.

---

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

## 🔧 Configuration

### Environment Variables (Optional)
Create a `.env` file in the project root:

```env
# AI Services (Optional - will use heuristic fallback if not provided)
OPENAI_API_KEY=your_openai_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here

# Database (Optional - defaults to SQLite)
DATABASE_URL=sqlite:///intellifile.db

# Security
SECRET_KEY=your_secret_key_here

# Tesseract OCR (Optional - for text extraction from images)
TESSERACT_CMD=/usr/bin/tesseract
```

### AI Services Setup
- **OpenAI**: Get API key from [OpenAI Platform](https://platform.openai.com/)
- **Google Gemini**: Get API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
- **Tesseract OCR**: Install Tesseract for text extraction from images

## 📖 User Guide

### 1. **Upload Files**
- Drag and drop files onto the upload area
- Or click to browse and select files
- Files are automatically processed and indexed

### 2. **Search & Categorize**
- Use the search bar to find files by name or content
- Click "Auto Categorize" to AI-categorize all files
- Select files using checkboxes for batch operations

### 3. **File Tree**
- View your files in a hierarchical structure
- Click "Refresh" to update the tree view

### 4. **Duplicate Management**
- View duplicate files grouped by MD5 hash
- Click "Clean Duplicates" to remove duplicates (keeps one copy)

### 5. **Smart Suggestions**
- Upload images to get AI-powered folder suggestions
- Click "Analyze Images" to process uploaded images

### 6. **File Conversion**
- Select a file and choose output format
- Supports conversion to PDF, DOCX, PPTX, XLSX

### 7. **Batch Operations**
- Select files from any panel using checkboxes
- Use "Select All" and "Clear Selection" buttons
- Perform batch delete operations

## 🏗️ Architecture

### Backend
- **Flask**: Web framework
- **SQLAlchemy**: Database ORM
- **Flask-Login**: User authentication
- **Flask-Limiter**: Rate limiting

### Services
- **AI Service**: OpenAI/Gemini integration for categorization
- **Extract Service**: Text extraction from various file formats
- **Convert Service**: File format conversion
- **CV Service**: Computer vision for image analysis
- **Search Service**: Custom Trie-based search engine

### Frontend
- **Bootstrap 5**: Responsive UI framework
- **Font Awesome**: Icons
- **DataTables**: Table functionality
- **SweetAlert2**: User notifications

## 🔒 Security Features

- **User Authentication**: Login/logout system
- **Rate Limiting**: Prevents abuse with request limits
- **File Validation**: Secure file upload handling
- **User Isolation**: Each user's files are separated

## 📁 Project Structure

```
IFO/
├── app/                    # Main application package
│   ├── blueprints/        # Route handlers
│   ├── services/          # Business logic
│   ├── data_structures/   # Custom data structures
│   ├── models.py          # Database models
│   ├── config.py          # Configuration
│   └── extensions.py      # Flask extensions
├── static/                # Static files (CSS, JS)
├── templates/             # HTML templates
├── uploads/               # User uploaded files
├── processed/             # Processed/converted files
├── requirements.txt       # Python dependencies
├── run.py                 # Startup script
└── README.md             # This file
```

## 🐛 Troubleshooting

### Common Issues

1. **"Module not found" errors**
   - Run: `pip install -r requirements.txt`

2. **Upload not working**
   - Check file size limits (200MB max)
   - Ensure uploads directory exists

3. **AI features not working**
   - Check API keys in environment variables
   - Features will fall back to heuristic methods

4. **Text extraction failing**
   - Install Tesseract OCR
   - Set TESSERACT_CMD environment variable

### Getting Help
- Check the console output for error messages
- Ensure all dependencies are installed
- Verify file permissions for uploads directory

## 🚀 Advanced Usage

### Custom Categories
Edit `app/services/ai.py` to modify the candidate categories list.

### Adding New File Types
Extend the text extraction in `app/services/extract.py`.

### Custom Search
Modify the search algorithm in `app/services/search_index.py`.

## 📄 License

This project is open source. Feel free to modify and distribute.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

---

**Made with ❤️ for intelligent file organization**
