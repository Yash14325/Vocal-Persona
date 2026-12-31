import pytest
from utils.feature_scoring import delivery_score


@pytest.mark.parametrize("pace", [0, 0.5, 1, 50, 99, 100, 160, 1000])
def test_delivery_bounded(pace):
    assert 0 <= delivery_score(pace, 55, 0.1) <= 100
    assert delivery_score(350, 0.7, 0.1) < delivery_score(140, 0.7, 0.1)
    assert delivery_score(0, 0, 1) == 0
