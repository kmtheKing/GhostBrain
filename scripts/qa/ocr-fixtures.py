"""Generate a synthetic scan, its ground truth, and challenging controls."""

import io
import json
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageEnhance


root = Path(sys.argv[1])
truth = []
with pymupdf.open() as pdf, pymupdf.open() as clean:
    for number in range(1, 31):
        name = {2: 'Nimbus', 3: 'Cobalt', 7: 'Harbor'}.get(number, f'Archive {number:02}')
        code = 84117 + 13 * number
        lines = [
            f'{name} project reimbursement record',
            f'The approved reimbursement limit for the {name} project is ${code}.',
            'The finance office reviewed the original documents on 12 October 2026.',
            'Keep this page with the supporting records for the annual audit.',
        ]
        kind = 'clean' if number <= 24 else 'degraded'
        text = '\n'.join(lines)
        source = clean.new_page(width=612, height=792)
        source.insert_text((55, 78), text, fontsize=13)
        pix = source.get_pixmap(dpi=180 if kind == 'clean' else 75, colorspace=pymupdf.csGRAY)
        with Image.frombytes('L', (pix.width, pix.height), pix.samples) as raster:
            stream = io.BytesIO()
            if kind == 'degraded':
                raster = ImageEnhance.Contrast(raster).enhance(0.4).rotate(3, fillcolor=245)
            raster.save(stream, format='PNG')
        page = pdf.new_page(width=612, height=792)
        page.insert_image(page.rect, stream=stream.getvalue())
        truth.append({'page': number, 'text': text, 'kind': kind, 'field': str(code)})

    embedded = 'Embedded control page. Internal record number 90317.'
    pdf.new_page().insert_text((55, 78), embedded, fontsize=13)
    truth.append({'page': 31, 'text': embedded, 'kind': 'embedded', 'field': '90317'})
    pdf.new_page()
    truth.append({'page': 32, 'text': '', 'kind': 'blank'})
    pdf.save(root / 'Scan.pdf', deflate=True)

(root / 'truth.json').write_text(json.dumps(truth), encoding='utf-8')
