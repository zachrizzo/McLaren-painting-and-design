"""
McLaren Painting Estimate PDF → Structured Data Extractor

Usage: python3 extract_estimate.py <pdf_path>
Outputs a JSON record with all extracted fields.
"""
import re
import sys
import json
from pathlib import Path
from pypdf import PdfReader


ROOM_KEYWORDS = {
    'bedroom': 'bedroom', 'primary bedroom': 'primary_bedroom',
    'bathroom': 'bathroom', 'powder room': 'powder_room',
    'kitchen': 'kitchen', 'living room': 'living_room',
    'dining room': 'dining_room', 'family room': 'family_room',
    'foyer': 'foyer', 'stairwell': 'stairwell', 'hallway': 'hallway',
    'closet': 'closet', 'office': 'office', 'den': 'den',
    'basement': 'basement', 'garage': 'garage', 'laundry': 'laundry',
    'nook': 'nook', 'sunroom': 'sunroom',
}

PAINT_BRANDS = ['sherwin williams', 'benjamin moore', 'behr', 'ppg', 'valspar']
FINISHES = ['flat', 'eggshell', 'satin', 'semi-gloss', 'semigloss', 'gloss', 'matte']


def money(s):
    m = re.search(r'\$\s*([\d,]+(?:\.\d+)?)', s)
    return float(m.group(1).replace(',', '')) if m else None


def extract(pdf_path):
    text = '\n'.join(p.extract_text() for p in PdfReader(pdf_path).pages)
    lower = text.lower()
    rec = {'source_file': Path(pdf_path).name}

    m = re.search(r'Estimate\s*[:#]?\s*(\d+)', text, re.I)
    rec['estimate_number'] = int(m.group(1)) if m else None

    # Date
    m = re.search(r'Date\s*:?\s*([\d\-./]+)', text)
    rec['date'] = m.group(1).strip() if m else None

    # Job type
    if 'interior painting' in lower and 'exterior painting' in lower:
        rec['job_type'] = 'interior_exterior'
    elif 'interior painting' in lower:
        rec['job_type'] = 'interior'
    elif 'exterior painting' in lower:
        rec['job_type'] = 'exterior'
    elif 'deck' in lower: rec['job_type'] = 'deck'
    elif 'fence' in lower: rec['job_type'] = 'fence'
    else: rec['job_type'] = 'other'

    # Customer — line right after ATTN: or PARTIES:
    m = re.search(r'ATTN:\s*([^\n]+)', text, re.I)
    rec['customer'] = m.group(1).strip().title() if m else None

    # Address (line after customer name, before estimate #)
    m = re.search(r'([\w\s&]+)\n(\d+\s+[\w\s\.]+)\n([\w\s]+\s[A-Z]{2}\s*\d{5})', text)
    if m:
        rec['address_street'] = m.group(2).strip()
        rec['address_city_state_zip'] = m.group(3).strip()
        mz = re.search(r'([A-Z][a-z]+(?:\s[A-Z][a-z]+)*)\s+([A-Z]{2})\s*(\d{5})', rec['address_city_state_zip'])
        if mz:
            rec['city'] = mz.group(1)
            rec['state'] = mz.group(2)
            rec['zip'] = mz.group(3)

    # Scope of Work block — rooms named
    scope_m = re.search(r'SCOPE OF WORK(.*?)(?:Price includes|Specialty Items|\*No ceilings)', text, re.S | re.I)
    scope_text = (scope_m.group(1) if scope_m else text).lower()

    room_counts = {}
    for kw, key in ROOM_KEYWORDS.items():
        cnt = len(re.findall(r'\b' + re.escape(kw) + r'\b', scope_text))
        if cnt:
            room_counts[key] = cnt
    rec['rooms'] = room_counts
    rec['total_rooms_mentioned'] = sum(room_counts.values())

    # Floors mentioned
    floors = set()
    for f in re.findall(r'(ground floor|1st floor|2nd floor|3rd floor|4th floor|basement)', lower):
        floors.add(f)
    rec['floors'] = sorted(floors)
    rec['floor_count'] = len(floors)

    # Specialty items (prep complexity)
    spec_m = re.search(r'Specialty Items:(.*?)(?:\*No|Price includes|Estimated)', text, re.S | re.I)
    if spec_m:
        items = [l.strip() for l in spec_m.group(1).split('\n') if l.strip() and not l.strip().startswith('*')]
        rec['specialty_items'] = items
        rec['specialty_item_count'] = len(items)
    else:
        rec['specialty_items'] = []
        rec['specialty_item_count'] = 0

    # Exclusions (big cost driver — what's NOT being painted)
    excl_m = re.search(r'\*No ([^\.]+?)\s*to be painted', text, re.I)
    rec['exclusions'] = [x.strip() for x in excl_m.group(1).split(',')] if excl_m else []

    # Duration
    m = re.search(r'Estimated time to complete (?:the )?job:\s*(\d+)\s*days?', text, re.I)
    rec['estimated_days'] = int(m.group(1)) if m else None

    # Paint brand / tier
    rec['paint_brand'] = next((b for b in PAINT_BRANDS if b in lower), None)
    m = re.search(r'(Super Paint|Emerald|Duration|ProClassic|Cashmere|Regal|Aura|Advance)', text, re.I)
    rec['paint_tier'] = m.group(1) if m else None

    # Finishes used
    rec['finishes'] = sorted({f for f in FINISHES if re.search(r'\b' + f + r'\b', lower)})

    # Number of coats (detect most common)
    coats = re.findall(r'(\d)\s*coats?', lower)
    rec['coats_mentioned'] = sorted(set(int(c) for c in coats)) if coats else []

    # Money extraction from "TOTAL COST" section
    cost_m = re.search(r'TOTAL COST(.*?)SUPPLIES', text, re.S | re.I)
    cost_block = cost_m.group(1) if cost_m else text

    m = re.search(r'sum of\s*\$?\s*([\d,]+\.?\d*)\s*(?:[–\-]\s*(\d+)%)?', cost_block)
    if m:
        rec['labor_pre_discount'] = float(m.group(1).replace(',', ''))
        rec['discount_pct'] = float(m.group(2)) / 100 if m.group(2) else 0

    m = re.search(r'\$\s*([\d,]+\.?\d*)\s*for labor', cost_block)
    rec['labor_final'] = float(m.group(1).replace(',', '')) if m else None

    m = re.search(r'sum of\s*\$?\s*([\d,]+\.?\d*)\s*for materials', cost_block)
    rec['materials'] = float(m.group(1).replace(',', '')) if m else None

    m = re.search(r'TOTAL:\s*\$?\s*([\d,]+\.?\d*)', text)
    rec['total'] = float(m.group(1).replace(',', '')) if m else None

    # Discount indicator
    rec['is_repeat_customer'] = 'repeat customer' in lower

    return rec


if __name__ == '__main__':
    path = sys.argv[1] if len(sys.argv) > 1 else '/Users/zachrizzo/Downloads/981 Goudy Interior.pdf'
    result = extract(path)
    print(json.dumps(result, indent=2))
