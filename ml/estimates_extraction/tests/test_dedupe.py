import pytest
from pathlib import Path

from src.dedupe import parse_estimate_number


@pytest.mark.parametrize(
    "filename,expected",
    [
        ("572 Smith.pdf", 572),
        ("572 Smith.doc", 572),
        ("0140 1807 Brooktrail Court.doc", 140),       # leading zero stripped
        ("951-Whitmore (1).doc", 951),                   # parenthetical
        ("952-Whitmore (3).pdf", 952),
        ("Bentley 974.doc", 974),                        # number at end
        ("Mary McCarthy Interior Painting Estimate 964 Revised.doc", 964),
        ("Tim Barber-McLaren Painting and Design-Interior Painting Estimate-989 (1).doc", 989),
        ("619 Bondi Revised 1.doc", 619),
        ("616GS.doc", 616),                              # adjacent letters
        ("704GS 2.doc", 704),
    ],
)
def test_parse_estimate_number_success(filename, expected):
    assert parse_estimate_number(filename) == expected


@pytest.mark.parametrize(
    "filename",
    [
        "Ada Lopez.doc",
        "Chip.doc",
        "Subcontracting",
        "Downloads - Shortcut.lnk",
    ],
)
def test_parse_estimate_number_returns_none_when_no_number(filename):
    assert parse_estimate_number(filename) is None


from src.dedupe import parse_revision_label, revision_rank


@pytest.mark.parametrize(
    "filename,expected_label",
    [
        ("572 Smith.pdf", ""),
        ("619 Bondi.doc", ""),
        ("619 Bondi Revised.doc", "Revised"),
        ("619 Bondi Revised 1.doc", "Revised 1"),
        ("672 Rice Revised.pdf", "Revised"),
        ("765 Smith Revised.doc", "Revised"),
        ("747 Khan Revised 2.doc", "Revised 2"),
        ("888 Aitoumeziane 2.doc", "Revised 2"),  # bare " N" trailing means revision N
        ("952-Whitmore (3).doc", "Revised 3"),     # parenthetical (N) means revision N
    ],
)
def test_parse_revision_label(filename, expected_label):
    assert parse_revision_label(filename) == expected_label


def test_revision_rank_ordering():
    files = [
        "619 Bondi.doc",
        "619 Bondi Revised 1.doc",
        "619 Bondi Revised.doc",
        "619 Bondi Revised 2.doc",
    ]
    ranked = sorted(files, key=lambda f: revision_rank(parse_revision_label(f)))
    assert ranked[0] == "619 Bondi.doc"  # lowest rank
    assert ranked[-1] == "619 Bondi Revised 2.doc"  # highest rank


from src.dedupe import InventoryItem, build_inventory


def _fixture_paths():
    text = (Path(__file__).parent / "fixtures" / "filenames.txt").read_text().splitlines()
    return [Path(line.strip()) for line in text if line.strip()]


def test_build_inventory_excludes_lockfiles_and_subcontracting():
    items = build_inventory(_fixture_paths())
    paths = {str(i.path) for i in items.selected}
    assert "~$1 Marina Towers.doc" not in paths
    assert "~$90 Hersh.doc" not in paths
    assert not any("Subcontracting" in p for p in paths)
    assert "Downloads - Shortcut.lnk" not in paths


def test_build_inventory_picks_latest_revision():
    items = build_inventory(_fixture_paths())
    by_num = {i.estimate_number: i for i in items.selected}
    # 619 has originals + Revised + Revised 1 — Revised 1 wins
    assert by_num[619].path.name == "619 Bondi Revised 1.doc"
    # 952 has (1) and (3) — (3) wins
    assert by_num[952].path.name == "952-Whitmore (3).pdf"
    # 765 has originals + Revised in both formats — Revised PDF wins
    assert by_num[765].path.name == "765 Smith Revised.pdf"


def test_build_inventory_prefers_pdf_over_doc():
    items = build_inventory(_fixture_paths())
    by_num = {i.estimate_number: i for i in items.selected}
    # 572 has both .doc and .pdf at the same revision (none) — pdf wins
    assert by_num[572].path.suffix == ".pdf"
    assert by_num[974].path.suffix == ".pdf"  # Bentley 974


def test_build_inventory_flags_no_number_files():
    items = build_inventory(_fixture_paths())
    flagged_names = [p.name for p in items.flagged]
    assert "Ada Lopez.doc" in flagged_names
