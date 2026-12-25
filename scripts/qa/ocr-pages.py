"""Manual, local-only OCR for one PDF. Emits page results as JSON Lines."""

import argparse
import json
import math
from pathlib import Path
from time import perf_counter

import pymupdf


def emit(value):
    print(json.dumps(value), flush=True)


def scan(pdf_path, tessdata, dpi):
    if pdf_path.suffix.lower() != '.pdf' or pdf_path.stat().st_size > 25 * 1024**2:
        raise ValueError('Expected a PDF no larger than 25 MiB')
    if not (tessdata / 'eng.traineddata').is_file():
        raise ValueError('Expected eng.traineddata in the supplied directory')

    with pymupdf.open(pdf_path) as pdf:
        if not pdf.is_pdf or pdf.needs_pass or not 1 <= len(pdf) <= 60:
            raise ValueError('Expected an unlocked PDF with 1–60 pages')

        emit({'pageCount': len(pdf), 'renderer': f'PyMuPDF {pymupdf.VersionBind}'})
        for page in pdf:
            number = page.number + 1
            start = perf_counter()
            text = page.get_text().strip()
            method = 'embedded'
            if not text:
                emit({'ocrStart': number})
                width = math.ceil(page.rect.width * dpi / 72)
                height = math.ceil(page.rect.height * dpi / 72)
                if width * height > 12_000_000:
                    emit({'page': number, 'method': 'pixel-limit', 'text': '', 'ms': 0})
                    continue
                try:
                    # The local OCR binding produced empty results for grayscale pixmaps.
                    pix = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csRGB)
                    with pymupdf.open('pdf', pix.pdfocr_tobytes(language='eng', tessdata=str(tessdata))) as ocr:
                        text = ocr[0].get_text().strip()
                    method = 'ocr' if text else 'no-text-recognized'
                except (RuntimeError, ValueError):
                    method = 'ocr-failed'
            emit({'page': number, 'method': method, 'text': text, 'ms': round((perf_counter() - start) * 1000, 1)})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdf', type=Path)
    parser.add_argument('tessdata', type=Path)
    parser.add_argument('--dpi', type=int, choices=(200, 300), default=200)
    args = parser.parse_args()
    scan(args.pdf, args.tessdata, args.dpi)
