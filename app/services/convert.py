from __future__ import annotations
from pathlib import Path
from typing import Optional
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
import pypandoc
from docx import Document
from pptx import Presentation
from openpyxl import Workbook


def to_pdf(input_path: Path, output_path: Path) -> Path:
    suffix = input_path.suffix.lower()
    if suffix in {'.png', '.jpg', '.jpeg', '.bmp', '.gif'}:
        image = Image.open(input_path)
        rgb = image.convert('RGB')
        rgb.save(output_path)
        return output_path
    if suffix in {'.txt', '.md'}:
        c = canvas.Canvas(str(output_path), pagesize=letter)
        width, height = letter
        with open(input_path, 'r', errors='ignore') as f:
            y = height - 72
            for line in f:
                c.drawString(72, y, line[:90])
                y -= 14
                if y < 72:
                    c.showPage()
                    y = height - 72
        c.save()
        return output_path
    # Try pandoc for others
    try:
        pypandoc.convert_file(str(input_path), 'pdf', outputfile=str(output_path))
        return output_path
    except Exception:
        # Last resort: wrap as image-less PDF stub
        c = canvas.Canvas(str(output_path), pagesize=letter)
        c.drawString(72, 720, f"Converted placeholder for {input_path.name}")
        c.save()
        return output_path


def to_docx(input_path: Path, output_path: Path) -> Path:
    suffix = input_path.suffix.lower()
    doc = Document()
    if suffix in {'.txt', '.md'}:
        with open(input_path, 'r', errors='ignore') as f:
            for line in f:
                doc.add_paragraph(line.rstrip('\n'))
    else:
        doc.add_paragraph(f"Placeholder conversion for {input_path.name}")
    doc.save(output_path)
    return output_path


def to_pptx(input_path: Path, output_path: Path) -> Path:
    prs = Presentation()
    slide_layout = prs.slide_layouts[5]
    slide = prs.slides.add_slide(slide_layout)
    tf = slide.shapes.add_textbox(50, 50, 600, 400).text_frame
    tf.text = f"Converted from {input_path.name}"
    prs.save(output_path)
    return output_path


def to_xlsx(input_path: Path, output_path: Path) -> Path:
    wb = Workbook()
    ws = wb.active
    ws['A1'] = f"Converted from {input_path.name}"
    try:
        with open(input_path, 'r', errors='ignore') as f:
            row = 2
            for line in f:
                ws.cell(row=row, column=1, value=line.rstrip('\n'))
                row += 1
    except Exception:
        pass
    wb.save(output_path)
    return output_path


def convert_file(input_path: Path, out_format: str, out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    base = input_path.stem
    out_path = out_dir / f"{base}.{out_format.lower()}"
    
    try:
        if out_format.lower() == 'pdf':
            return to_pdf(input_path, out_path)
        elif out_format.lower() == 'docx':
            return to_docx(input_path, out_path)
        elif out_format.lower() == 'pptx':
            return to_pptx(input_path, out_path)
        elif out_format.lower() == 'xlsx':
            return to_xlsx(input_path, out_path)
        else:
            raise ValueError(f'Unsupported format: {out_format}')
    except Exception as e:
        # Clean up failed output file
        if out_path.exists():
            out_path.unlink()
        raise Exception(f'Conversion failed: {str(e)}')
