#!/usr/bin/env python3
"""Local stdin/stdout NDJSON JSON-RPC worker for Composer Plus Privacy Shield.

Supports two offline local modes:
1. Full local engine (optional): fine-tuned ModernBERT-TR NER + RapidOCR from --model-dir.
2. Standalone built-in OCR mode (1-click install): open-source RapidOCR + Pillow + built-in
   PII / ERP / form-label detectors with zero external model downloads or PyTorch required.

Never opens network ports, never phones home, and never touches Apple Intelligence.
"""

from __future__ import annotations

import argparse
import base64
import contextlib
import difflib
import gc
import io
import json
import os
import re
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

# Cap BLAS/OpenMP/ONNX thread pools before importing ML libs so OCR/NER never saturates all CPU cores.
for _env_k, _env_v in (
    ("OMP_NUM_THREADS", "2"),
    ("OPENBLAS_NUM_THREADS", "2"),
    ("MKL_NUM_THREADS", "2"),
    ("VECLIB_MAXIMUM_THREADS", "2"),
    ("NUMEXPR_NUM_THREADS", "2"),
    ("ORT_INTRA_OP_NUM_THREADS", "2"),
    ("ORT_INTER_OP_NUM_THREADS", "1"),
):
    os.environ.setdefault(_env_k, _env_v)


_TR_LOWER_MAP = str.maketrans({"I": "ı", "İ": "i", "Ç": "ç", "Ğ": "ğ", "Ö": "ö", "Ş": "ş", "Ü": "ü"})
_ASCII_FOLD_MAP = str.maketrans({
    "Ç": "c", "ç": "c", "Ğ": "g", "ğ": "g", "İ": "i", "I": "i", "ı": "i",
    "Ö": "o", "ö": "o", "Ş": "s", "ş": "s", "Ü": "u", "ü": "u",
})
_MIME_EXT = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/bmp": ".bmp",
}


def tr_lower(text: str) -> str:
    return str(text or "").translate(_TR_LOWER_MAP).lower()


def ascii_fold(text: str) -> str:
    s = str(text or "").translate(_ASCII_FOLD_MAP).lower()
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9/ ]+", " ", s)).strip()


def _check_ocr_imports() -> bool:
    try:
        from PIL import Image  # noqa: F401
    except Exception:
        return False
    for mod in ("rapidocr", "rapidocr_onnxruntime"):
        try:
            __import__(mod)
            return True
        except Exception:
            continue
    return False


# ── Standalone Built-In OCR Masker (zero PyTorch / external files required) ──

_RE_EMAIL = re.compile(r"\b[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}\b")
_RE_PHONE = re.compile(r"(?<!\d)(?:\+90|0090|0)[\s.-]*\(?[2-5]\d{2}\)?[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)")
_RE_IBAN = re.compile(r"\b(?:TR|DE|NL|GB|FR|IT|ES|AT|CH|BE|PL|BG|RO|GR|CZ|HU|SE|DK)\d{2}(?:[ ]?[A-Z0-9]){12,28}\b")
_RE_CARD = re.compile(r"(?<!\d)(?:\d{4}[\s-]?){3}\d{4}(?!\d)")
_RE_DIGITS_11 = re.compile(r"(?<!\d)\d{11}(?!\d)")
_RE_SECRETS = (
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}\b"),
    re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{16,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
)
_RE_ORG = re.compile(
    r"(?:[A-ZÇĞİÖŞÜ][A-Za-zÇĞİÖŞÜçğıöşü0-9.&-]+\s+){1,5}"
    r"(?:A\.[ŞS]\.|Ltd\.\s*[ŞS]ti\.|LTD\.\s*[ŞS]T[İI]\.|San\.\s*(?:[Vv][Ee]\s*)?Tic\.|SAN\.\s*(?:[Vv][Ee]\s*)?T[İI]C\.|Holding|GmbH|Corp\.|Inc\.|LLC)"
)
_RE_ADDR = re.compile(
    r"(?:Mah(?:\.|allesi)|Mh\.|Cad(?:\.|desi)|Cd\.|Sok(?:\.|ak|ağı)|Sk\.|Bulvarı|Blv\.|OSB)",
    re.IGNORECASE,
)
_RE_ERP_CODE = re.compile(r"\b[A-Z]{2,4}\d{2,4}\.[A-Z0-9]{4,14}\b")
_RE_ORDER_CODE = re.compile(r"\b(?:SS\d{5,10}|(?:SO|PO|WO|IE|MO)-\d{4,10})\b")
_RE_SALUTATION = re.compile(
    r"\b(?:Sayın|Sn\.)\s+([A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ]+(?:\s+[A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ]+){0,2})"
)
_RE_DB_NAME = re.compile(r"(?:Veritaban[ıiI]|Database|Initial\s+Catalog)\s*[:=]\s*([A-Za-z0-9_-]{3,40})", re.IGNORECASE)

_FORM_LABEL_RULES: list[tuple[list[str], str]] = [
    (["sirket unvani", "firma unvani", "firma adi", "company name"], "ORG"),
    (["vergi dairesi", "tax office"], "TAX_OFFICE"),
    (["mersis no", "mersis"], "MERSIS"),
    (["vkn / tckn", "vkn/tckn", "vergi no", "tckn", "tax id"], "VKN"),
    (["ticaret sicil no", "tic sicil no"], "REG_NO"),
    (["adres", "acik adres", "address"], "ADDRESS"),
    (["ilce", "district"], "DISTRICT"),
    (["sehir", "city"], "CITY"),
    (["posta kutusu", "posta kodu", "postal code"], "POSTAL"),
    (["telefon", "tel no", "phone"], "PHONE"),
    (["e posta", "eposta", "email"], "EMAIL"),
    (["web sitesi", "website"], "WEB"),
    (["ad soyad", "yetkili", "musteri adi", "full name", "customer name"], "PERSON"),
    (["iban", "hesap no"], "IBAN"),
    (["siparis no", "siparis numarasi", "belge no", "order no"], "ORDER_NO"),
    (["is emri no", "is emri", "uretim emri", "work order"], "WORK_ORDER"),
    (["proje", "proje no", "proje kodu", "project"], "PROJECT"),
    (["urun", "urun kodu", "urun tanimi", "malzeme", "stok kodu", "item"], "PRODUCT"),
    (["rota", "istasyon", "operasyon", "route"], "ROUTE"),
]

_UI_BUTTON_WORDS = {
    "tamam", "iptal", "kapat", "ac", "detay", "birak", "kaydet", "sil", "duzenle",
    "ok", "cancel", "close", "open", "save", "delete", "edit", "ara", "search",
}


def _is_valid_tckn(val: str) -> bool:
    if len(val) != 11 or not val.isdigit() or val[0] == "0":
        return False
    d = [int(c) for c in val]
    d10 = ((sum(d[0:9:2]) * 7) - sum(d[1:8:2])) % 10
    d11 = sum(d[:10]) % 10
    return d[9] == d10 and d[10] == d11


def _is_valid_iban(raw: str) -> bool:
    s = re.sub(r"\s+", "", raw).upper()
    if len(s) < 15 or len(s) > 34 or not s[:2].isalpha() or not s[2:4].isdigit():
        return False
    rearranged = s[4:] + s[:4]
    num = "".join(str(ord(ch) - 55) if ch.isalpha() else ch for ch in rearranged)
    rem = 0
    for ch in num:
        rem = (rem * 10 + int(ch)) % 97
    return rem == 1


def _is_valid_luhn(raw: str) -> bool:
    digits = [int(c) for c in raw if c.isdigit()]
    if len(digits) < 13 or len(digits) > 19:
        return False
    total = 0
    for idx, d in enumerate(reversed(digits)):
        if idx % 2 == 1:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return total % 10 == 0


def _match_form_label(text: str) -> str | None:
    norm = ascii_fold(text)
    if not norm or len(norm) > 36:
        return None
    for aliases, label in _FORM_LABEL_RULES:
        for alias in aliases:
            if norm == alias or (len(alias) >= 5 and alias in norm):
                return label
            if len(norm) >= 4 and len(alias) >= 4 and difflib.SequenceMatcher(None, norm, alias).ratio() >= 0.72:
                return label
    return None


@dataclass
class _OCRBox:
    x: float
    y: float
    w: float
    h: float
    text: str
    score: float


@dataclass
class _StandaloneRedaction:
    label: str
    original_ocr: str
    fake_text: str
    reason: str


class _StandaloneImageMasker:
    """Built-in offline RapidOCR + Pillow masker requiring only rapidocr + onnxruntime + pillow."""

    def __init__(self) -> None:
        self._ocr = None
        self._font_path = self._find_font()

    @staticmethod
    def _find_font() -> str | None:
        candidates = [
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/System/Library/Fonts/Helvetica.ttc",
            "/Library/Fonts/Arial.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/TTF/DejaVuSans.ttf",
            "C:\\Windows\\Fonts\\arial.ttf",
            "C:\\Windows\\Fonts\\segoeui.ttf",
        ]
        for p in candidates:
            if os.path.exists(p):
                return p
        return None

    def _ensure_engine(self):
        if self._ocr is not None:
            return self._ocr
        with contextlib.redirect_stdout(sys.stderr):
            try:
                from rapidocr import RapidOCR
                self._ocr = ("v3", RapidOCR())
            except ImportError:
                from rapidocr_onnxruntime import RapidOCR
                self._ocr = ("v1", RapidOCR())
        return self._ocr

    def _run_ocr(self, img_path: Path) -> list[_OCRBox]:
        kind, engine = self._ensure_engine()
        with contextlib.redirect_stdout(sys.stderr):
            res = engine(str(img_path))
        boxes: list[_OCRBox] = []
        if kind == "v3" and res is not None and getattr(res, "boxes", None) is not None:
            pts_list = res.boxes
            txts = res.txts or []
            scores = res.scores if res.scores is not None else [1.0] * len(txts)
            for pts, txt, sc in zip(pts_list, txts, scores):
                t = str(txt or "").strip()
                if not t:
                    continue
                xs = [float(p[0]) for p in pts]
                ys = [float(p[1]) for p in pts]
                x0, x1 = min(xs), max(xs)
                y0, y1 = min(ys), max(ys)
                boxes.append(_OCRBox(x0, y0, max(1.0, x1 - x0), max(1.0, y1 - y0), t, float(sc)))
        else:
            items = res[0] if isinstance(res, tuple) else res
            for item in items or []:
                if not item or len(item) < 2:
                    continue
                pts, txt = item[0], str(item[1] or "").strip()
                sc = float(item[2]) if len(item) > 2 else 1.0
                if not txt:
                    continue
                xs = [float(p[0]) for p in pts]
                ys = [float(p[1]) for p in pts]
                x0, x1 = min(xs), max(xs)
                y0, y1 = min(ys), max(ys)
                boxes.append(_OCRBox(x0, y0, max(1.0, x1 - x0), max(1.0, y1 - y0), txt, sc))
        return boxes

    def _classify_box(self, text: str) -> str | None:
        if any(rx.search(text) for rx in _RE_SECRETS):
            return "SECRET"
        if _RE_EMAIL.search(text):
            return "EMAIL"
        for m in _RE_IBAN.finditer(text):
            if _is_valid_iban(m.group(0)):
                return "IBAN"
        for m in _RE_CARD.finditer(text):
            if _is_valid_luhn(m.group(0)):
                return "CARD"
        for m in _RE_DIGITS_11.finditer(text):
            if _is_valid_tckn(m.group(0)):
                return "TCKN"
        if _RE_PHONE.search(text):
            return "PHONE"
        if _RE_ORG.search(text):
            return "ORG"
        if _RE_ADDR.search(text) and len(text) >= 12:
            return "ADDRESS"
        if _RE_SALUTATION.search(text):
            return "PERSON"
        if _RE_ERP_CODE.search(text):
            return "PRODUCT_CODE"
        if _RE_ORDER_CODE.search(text):
            return "ORDER_NO"
        if _RE_DB_NAME.search(text):
            return "DB_NAME"
        return None

    def _make_fake(self, label: str, orig: str, forward: dict[str, tuple[str, str]], counters: dict[str, int]) -> str:
        norm_orig = "".join(tr_lower(orig).split())
        key = f"{label}:{norm_orig}"
        if key in forward:
            return forward[key][1]
        for fk_key, (_, fk_val) in forward.items():
            if fk_key.split(":", 1)[1] == norm_orig:
                return fk_val
        counters[label] = counters.get(label, 0) + 1
        idx = counters[label]
        if label == "EMAIL":
            fake = f"kullanici{idx}@ornek{idx}.test"
        elif label == "PHONE":
            fake = f"0500 000 {10 + (idx % 89):02d} {10 + ((idx * 7) % 89):02d}"
        elif label == "ORG":
            fake = f"Örnek Kurum {idx} A.Ş."
        elif label == "PERSON":
            fake = f"Örnek Kişi {idx}"
        elif label == "ADDRESS":
            fake = f"Örnek Mah. {idx}. Sok. No:{10 + idx}"
        elif label in ("PRODUCT", "PRODUCT_CODE"):
            fake = f"PRD-{1000 + idx}"
        elif label == "ORDER_NO":
            fake = f"SIP-{1000 + idx}"
        elif label == "WORK_ORDER":
            fake = str(900100 + idx)
        elif label == "PROJECT":
            fake = f"PRJ-{1000 + idx}"
        elif label == "ROUTE":
            fake = f"ROTA-{idx}"
        elif label == "DB_NAME":
            fake = "DB-ORNEK" if idx == 1 else f"DB-ORNEK-{idx}"
        elif label == "VKN":
            fake = f"1000000{100 + idx:03d}"
        elif label == "TCKN":
            fake = f"10000000{100 + idx:03d}"
        else:
            fake = f"[{label}-{idx}]"
        forward[key] = (label, fake)
        return fake

    def mask_image(
        self,
        in_path: Path,
        out_path: Path,
        known_mappings: list[dict[str, Any]],
        excludes: set[str],
    ) -> tuple[list[_StandaloneRedaction], list[str], float]:
        from PIL import Image, ImageDraw, ImageFont

        t0 = time.perf_counter()
        boxes = self._run_ocr(in_path)
        known_by_low: dict[str, tuple[str, str]] = {}
        forward: dict[str, tuple[str, str]] = {}
        for item in known_mappings:
            orig = str(item.get("original") or "").strip()
            fake = str(item.get("fake") or "").strip()
            lbl = str(item.get("label") or "CUSTOM")
            low = tr_lower(orig)
            if orig and fake and low not in excludes:
                known_by_low[low] = (lbl, fake)
                forward[f"{lbl}:{''.join(low.split())}"] = (lbl, fake)

        # Pair form labels with horizontal-right or vertical-below value boxes
        form_targets: dict[int, str] = {}
        label_indices: set[int] = set()
        for i, b in enumerate(boxes):
            lbl = _match_form_label(b.text)
            if lbl is None:
                continue
            label_indices.add(i)
            best_j = None
            best_dist = 1e9
            for j, cand in enumerate(boxes):
                if i == j or j in label_indices:
                    continue
                if _match_form_label(cand.text) is not None:
                    continue
                if ascii_fold(cand.text) in _UI_BUTTON_WORDS:
                    continue
                # Horizontal right on same row (wider reach for SAP/ERP form input columns)
                dy = abs((cand.y + cand.h / 2) - (b.y + b.h / 2))
                dx = cand.x - (b.x + b.w)
                if dy <= max(b.h, cand.h) * 1.05 and -4 <= dx <= max(380.0, b.w * 5.0):
                    dist = dx + dy * 2.0
                    if dist < best_dist:
                        best_dist = dist
                        best_j = j
                    continue
                # Vertical below in same column (table header -> cell or stacked form input)
                vdy = cand.y - (b.y + b.h)
                vdx = abs(cand.x - b.x)
                if 0 <= vdy <= max(52.0, b.h * 3.0) and vdx <= max(80.0, b.w * 1.2):
                    dist = vdy * 1.5 + vdx + 40.0
                    if dist < best_dist:
                        best_dist = dist
                        best_j = j
            if best_j is not None and best_j not in form_targets:
                form_targets[best_j] = lbl

        counters: dict[str, int] = {}
        to_draw: list[tuple[_OCRBox, _StandaloneRedaction]] = []
        for idx, b in enumerate(boxes):
            low = tr_lower(b.text).strip()
            if not low or low in excludes or ascii_fold(b.text) in _UI_BUTTON_WORDS:
                continue
            if idx in label_indices:
                continue
            if low in known_by_low:
                lbl, fake = known_by_low[low]
                to_draw.append((b, _StandaloneRedaction(lbl, b.text, fake, "known-mapping")))
                continue
            # Substring match against known chat mappings (length >= 4)
            matched_known = None
            for k_low, (k_lbl, k_fake) in known_by_low.items():
                if len(k_low) >= 4 and k_low in low:
                    matched_known = (k_lbl, k_fake)
                    break
            if matched_known is not None:
                lbl, fake = matched_known
                to_draw.append((b, _StandaloneRedaction(lbl, b.text, fake, "known-substring")))
                continue
            lbl = form_targets.get(idx) or self._classify_box(b.text)
            if lbl is None:
                continue
            fake = self._make_fake(lbl, b.text, forward, counters)
            reason = "form-field" if idx in form_targets else "detector"
            to_draw.append((b, _StandaloneRedaction(lbl, b.text, fake, reason)))

        img = Image.open(in_path).convert("RGB")
        draw = ImageDraw.Draw(img)
        iw, ih = img.size
        for b, red in to_draw:
            x0 = max(0, int(b.x) - 2)
            y0 = max(0, int(b.y) - 2)
            x1 = min(iw - 1, int(b.x + b.w) + 2)
            y1 = min(ih - 1, int(b.y + b.h) + 2)
            # Sample local background color from box corners
            samples = [
                img.getpixel((x0, y0)),
                img.getpixel((x1, y0)),
                img.getpixel((x0, y1)),
                img.getpixel((x1, y1)),
            ]
            bg = tuple(int(sum(c[ch] for c in samples) / len(samples)) for ch in range(3))
            lum = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]
            fg = (20, 24, 30) if lum >= 128 else (240, 242, 245)
            draw.rectangle([x0, y0, x1, y1], fill=bg)
            font_size = max(10, min(28, int(b.h * 0.72)))
            try:
                font = ImageFont.truetype(self._font_path, font_size) if self._font_path else ImageFont.load_default()
            except Exception:
                font = ImageFont.load_default()
            draw.text((x0 + 2, y0 + 1), red.fake_text, fill=fg, font=font)

        img.save(out_path, format="PNG", optimize=True)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        return [r for _, r in to_draw], [], elapsed_ms


class PrivacyWorker:
    def __init__(self, model_dir: str | None = None) -> None:
        self.model_dir = Path(model_dir).expanduser() if model_dir else None
        self.ner = None
        self.image_masker = None
        self._standalone_masker = None
        self._ner_cls = None
        self._img_cls = None
        self._session_cls = None
        self._ft_dir = None
        self._load_error = ""
        self._import_modules()

    def _import_modules(self) -> None:
        if self.model_dir and self.model_dir.exists():
            root_str = str(self.model_dir)
            if root_str not in sys.path:
                sys.path.insert(0, root_str)
        try:
            with contextlib.redirect_stdout(sys.stderr):
                from masker import PrivacySession
                from ner_modernbert import FINETUNED_MODEL_DIR, ModernBertTurkishNER
                from image_masker import ImagePrivacyMasker
            self._session_cls = PrivacySession
            self._ner_cls = ModernBertTurkishNER
            self._img_cls = ImagePrivacyMasker
            self._ft_dir = FINETUNED_MODEL_DIR
        except Exception as exc:
            self._load_error = f"Import error: {exc}"

    def _has_external_ner(self) -> bool:
        return self._ner_cls is not None and self._ft_dir is not None and Path(self._ft_dir).exists()

    def _ensure_ner(self):
        if self.ner is not None:
            return self.ner
        if self._ner_cls is None:
            raise RuntimeError(self._load_error or "NER module not available")
        # Offline only: a missing local model is an error, never a download (model_dir=None could fetch one).
        if not self._ft_dir or not Path(self._ft_dir).exists():
            raise RuntimeError(f"Local NER model folder not found: {self._ft_dir}")
        with contextlib.redirect_stdout(sys.stderr):
            try:
                import torch
                torch.set_num_threads(2)
            except Exception:
                pass
            self.ner = self._ner_cls(model_dir=self._ft_dir)
        return self.ner

    def _ensure_ocr(self):
        if self._img_cls is not None and self._has_external_ner():
            if self.image_masker is None:
                with contextlib.redirect_stdout(sys.stderr):
                    self.image_masker = self._img_cls()
            return ("external", self.image_masker)
        if not _check_ocr_imports():
            raise RuntimeError("Local OCR libraries (rapidocr and Pillow) are not installed")
        if self._standalone_masker is None:
            self._standalone_masker = _StandaloneImageMasker()
        return ("standalone", self._standalone_masker)

    def handle_health(self, _params: dict[str, Any]) -> dict[str, Any]:
        ocr_ready = _check_ocr_imports()
        ner_ready = False
        device = "cpu"
        ner_err = ""
        if self._has_external_ner():
            try:
                ner = self._ensure_ner()
                ner_ready = True
                device = getattr(ner, "device", "cpu")
            except Exception as exc:
                ner_err = str(exc)

        if ner_ready or ocr_ready:
            return {
                "ok": True,
                "nerReady": ner_ready,
                "ocrReady": ocr_ready,
                "mode": "ner+ocr" if (ner_ready and ocr_ready) else ("ner" if ner_ready else "ocr"),
                "device": device,
                "modelDir": str(getattr(self.ner, "model_dir", self.model_dir or "")),
            }
        return {
            "ok": False,
            "nerReady": False,
            "ocrReady": False,
            "modelDir": str(self.model_dir or ""),
            "error": ner_err or self._load_error or "Local OCR libraries (rapidocr, Pillow) not installed",
        }

    def handle_detect(self, params: dict[str, Any]) -> dict[str, Any]:
        text = str(params.get("text") or "")
        if not text:
            return {"ok": True, "spans": []}
        if not self._has_external_ner():
            # Standalone OCR-only sidecar: built-in rules in Host handle text; return empty NER spans cleanly.
            if _check_ocr_imports():
                return {"ok": True, "spans": []}
            return {"ok": False, "error": self._load_error or "NER module not available"}
        ner = self._ensure_ner()
        with contextlib.redirect_stdout(sys.stderr):
            spans = ner.detect(text)
        out = [
            {
                "start": int(sp.start),
                "end": int(sp.end),
                "label": str(sp.label),
                "text": str(sp.text),
                "suffix": str(getattr(sp, "suffix", "") or ""),
                "source": str(getattr(sp, "source", "modernbert")),
            }
            for sp in spans
        ]
        return {"ok": True, "spans": out}

    def handle_mask_image(self, params: dict[str, Any]) -> dict[str, Any]:
        b64 = str(params.get("base64") or "")
        if not b64:
            return {"ok": False, "error": "Missing image base64 payload"}

        excludes = {
            tr_lower(e).strip()
            for e in (params.get("excludes") or [])
            if isinstance(e, str) and e.strip()
        }
        known_mappings = params.get("knownMappings") or []
        raw_bytes = base64.b64decode(b64)
        ext = _MIME_EXT.get(str(params.get("mimeType") or "").lower().split(";")[0].strip(), ".png")
        kind, masker = self._ensure_ocr()

        try:
            with tempfile.TemporaryDirectory(prefix="dsh-privacy-img-") as tmpdir:
                in_path = Path(tmpdir) / f"in{ext}"
                out_path = Path(tmpdir) / "out.png"
                in_path.write_bytes(raw_bytes)

                if kind == "external":
                    session = self._session_cls(extra_detectors=[masker.ner])
                    if excludes and hasattr(session, "_excludes"):
                        session._excludes.update(excludes)
                    for item in known_mappings:
                        try:
                            lbl = str(item.get("label") or "CUSTOM")
                            orig = str(item.get("original") or "")
                            fake = str(item.get("fake") or "")
                            if orig and fake and tr_lower(orig).strip() not in excludes:
                                norm_key = f"{lbl}:{''.join(tr_lower(orig).split())}"
                                session._forward[norm_key] = (lbl, orig, fake)
                                session._register_reverse(fake, orig)
                                session._used_fakes.add(tr_lower(fake))
                        except Exception:
                            continue
                    orig_mask_text = getattr(session, "mask_text", None)
                    if excludes and callable(orig_mask_text):
                        def _filtered_mask_text(text: str, *a: Any, **kw: Any):
                            if tr_lower(text).strip() in excludes:
                                return text, []
                            return orig_mask_text(text, *a, **kw)
                        session.mask_text = _filtered_mask_text
                    with contextlib.redirect_stdout(sys.stderr):
                        _, redactions, warnings, elapsed_ms = masker.mask_image(in_path, out_path, session=session)
                else:
                    with contextlib.redirect_stdout(sys.stderr):
                        redactions, warnings, elapsed_ms = masker.mask_image(
                            in_path, out_path, known_mappings=known_mappings, excludes=excludes
                        )

                masked_bytes = out_path.read_bytes()
        finally:
            # Release decoded full-resolution screenshot arrays & MPS cache right away so RAM stays flat.
            gc.collect()
            try:
                import torch
                if hasattr(torch, "mps") and torch.mps.is_available():
                    torch.mps.empty_cache()
            except Exception:
                pass

        mappings = [
            {
                "label": str(r.label),
                "original": str(r.original_ocr),
                "fake": str(r.fake_text),
                "reason": str(r.reason),
            }
            for r in redactions
            if r.label != "FACE" and r.original_ocr and r.fake_text
        ]
        return {
            "ok": True,
            "maskedBase64": base64.b64encode(masked_bytes).decode("ascii"),
            "mimeType": "image/png",
            "mappings": mappings,
            "redactionCount": len(redactions),
            "warnings": warnings,
            "elapsedMs": round(float(elapsed_ms), 1),
        }

    def dispatch(self, method: str, params: dict[str, Any]) -> dict[str, Any]:
        if method == "ping":
            return {"ok": True, "pong": True}
        if method == "health":
            return self.handle_health(params)
        if method == "detect":
            return self.handle_detect(params)
        if method == "mask_image":
            return self.handle_mask_image(params)
        return {"ok": False, "error": f"Unknown method: {method}"}


def main() -> int:
    # Lower OS scheduling priority so interactive macOS UI & dsh always beat background NER/OCR.
    try:
        os.nice(10)
    except OSError:
        pass
    # Reserve real fd 1 for NDJSON JSON-RPC and redirect OS fd 1 -> fd 2 so C/C++ libraries
    # (PyTorch/ONNXRuntime/RapidOCR/OpenMP) can never corrupt the protocol pipe.
    proto_fd = os.dup(1)
    os.dup2(2, 1)
    sys.stdout = sys.stderr
    proto_out = os.fdopen(proto_fd, "w", encoding="utf-8", buffering=1)

    parser = argparse.ArgumentParser(description="Composer Plus Privacy Shield local worker")
    parser.add_argument("--model-dir", default=os.environ.get("DSH_PRIVACY_MODEL_DIR", ""))
    parser.add_argument("--eager", action="store_true")
    args = parser.parse_args()

    worker = PrivacyWorker(model_dir=args.model_dir or None)
    if args.eager:
        worker.handle_health({})

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            method = str(req.get("method") or "")
            params = req.get("params") or {}
            result = worker.dispatch(method, params)
            resp = {"id": req_id, "result": result}
        except Exception as exc:
            resp = {"id": req_id, "error": str(exc)}
        proto_out.write(json.dumps(resp, ensure_ascii=False) + "\n")
        proto_out.flush()
    proto_out.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
