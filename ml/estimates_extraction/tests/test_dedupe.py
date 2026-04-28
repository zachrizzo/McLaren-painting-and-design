import pytest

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
