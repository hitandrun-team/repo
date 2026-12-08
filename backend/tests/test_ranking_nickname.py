from app.services.ranking_service import _rank_entries


def test_public_ranking_hides_account_name():
    entry = {
        "career_id": 1, "player_name": "Su", "role": "pitcher", "position": "SP",
        "last_team_code": None, "avatar_spec": None,
        "_scores": {"mlb_mvp": 1, "best_ovr": 80, "career_value": 10},
    }
    rows = _rank_entries([entry], "mlb_mvp")
    assert rows[0]["nickname"] is None
