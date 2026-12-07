from datetime import datetime

import openpyxl
import pytest

HEADER = [
    "Datetime",
    "Average Fish Weight (g)",
    "Temperature (°C)",
    "Dissolved Oxygen (mg/L)",
    "pH",
    "Turbidity (NTU)",
    "Average Temperature (°C)",
    "High Temperature (°C)",
    "ph",
]


@pytest.fixture
def tiny_xlsx(tmp_path):
    """Tiny synthetic stand-in for the Monteria workbook (never the real file)."""
    path = tmp_path / "tiny.xlsx"
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(HEADER)
    ws.append([datetime(2024, 1, 1, 0), 275.0, 27.5, 6.3, 7.9, 3.3, 29.1, 33.9, 0.38])
    ws.append([datetime(2024, 1, 1, 1), 275.0, 27.4, None, 7.8, "n/a", 29.0, 33.9, 0.30])
    ws.append([datetime(2024, 1, 1, 2), 275.0, 27.3, 0, 7.7, 3.1, 28.9, 33.9, 0.31])
    wb.save(path)
    return path
