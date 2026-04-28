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
