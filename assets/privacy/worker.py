#!/usr/bin/env python3
"""Local stdin/stdout NDJSON JSON-RPC worker for Composer Plus Privacy Shield.

Uses offline fine-tuned ModernBERT-TR NER and open-source RapidOCR only.
Never opens network ports, never phones home, and never touches Apple Intelligence.
"""

from __future__ import annotations

import argparse
import base64
import contextlib
import gc
import json
import os
import sys
import tempfile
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


class PrivacyWorker:
    def __init__(self, model_dir: str | None = None) -> None:
        self.model_dir = Path(model_dir).expanduser() if model_dir else None
        self.ner = None
        self.image_masker = None
        self._ner_cls = None
        self._img_cls = None
        self._session_cls = None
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

    def _ensure_ner(self):
        if self.ner is not None:
            return self.ner
        if self._ner_cls is None:
            raise RuntimeError(self._load_error or "NER module not available")
        # Offline only: a missing local model is an error, never a download (model_dir=None could fetch one).
        if not self._ft_dir.exists():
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
        if self.image_masker is not None:
            return self.image_masker
        if self._img_cls is None:
            raise RuntimeError(self._load_error or "ImagePrivacyMasker module not available")
        with contextlib.redirect_stdout(sys.stderr):
            self.image_masker = self._img_cls()
        return self.image_masker

    def handle_health(self, _params: dict[str, Any]) -> dict[str, Any]:
        if self._load_error:
            return {
                "ok": False,
                "nerReady": False,
                "ocrReady": False,
                "modelDir": str(self.model_dir or ""),
                "error": self._load_error,
            }
        try:
            ner = self._ensure_ner()
            ocr_ready = False
            if self._img_cls is not None:
                try:
                    import rapidocr_onnxruntime  # noqa: F401
                    from PIL import Image  # noqa: F401
                    ocr_ready = True
                except Exception:
                    ocr_ready = False
            return {
                "ok": True,
                "nerReady": True,
                "ocrReady": ocr_ready,
                "device": getattr(ner, "device", "cpu"),
                "modelDir": str(getattr(ner, "model_dir", self.model_dir or "")),
            }
        except Exception as exc:
            return {
                "ok": False,
                "nerReady": False,
                "ocrReady": False,
                "modelDir": str(self.model_dir or ""),
                "error": str(exc),
            }

    def handle_detect(self, params: dict[str, Any]) -> dict[str, Any]:
        text = str(params.get("text") or "")
        if not text:
            return {"ok": True, "spans": []}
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
        masker = self._ensure_ocr()
        session = self._session_cls(extra_detectors=[masker.ner])

        excludes = {
            tr_lower(e).strip()
            for e in (params.get("excludes") or [])
            if isinstance(e, str) and e.strip()
        }
        if excludes and hasattr(session, "_excludes"):
            session._excludes.update(excludes)

        # Seed existing chat mappings with Turkish case folding so image fakes match chat history
        for item in params.get("knownMappings") or []:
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

        # Filter out excluded terms from any extra detector spans so excluded text stays visible
        orig_mask_text = getattr(session, "mask_text", None)
        if excludes and callable(orig_mask_text):
            def _filtered_mask_text(text: str, *a: Any, **kw: Any):
                if tr_lower(text).strip() in excludes:
                    return text, []
                return orig_mask_text(text, *a, **kw)
            session.mask_text = _filtered_mask_text

        raw_bytes = base64.b64decode(b64)
        ext = _MIME_EXT.get(str(params.get("mimeType") or "").lower().split(";")[0].strip(), ".png")
        try:
            with tempfile.TemporaryDirectory(prefix="dsh-privacy-img-") as tmpdir:
                in_path = Path(tmpdir) / f"in{ext}"
                out_path = Path(tmpdir) / "out.png"
                in_path.write_bytes(raw_bytes)
                with contextlib.redirect_stdout(sys.stderr):
                    _, redactions, warnings, elapsed_ms = masker.mask_image(in_path, out_path, session=session)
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
