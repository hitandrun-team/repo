from app.services.ranking_service import public_nickname


def test_strips_numeric_suffix():
    assert public_nickname("김수현_749284") == "김수현"


def test_keeps_other_values():
    assert public_nickname(None) is None
    assert public_nickname("fan_123") == "fan_123"
