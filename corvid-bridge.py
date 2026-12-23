#!/usr/bin/env python3
"""Composer Plus virtual-memory bridge: one-shot CorvidKV calls for the Host.

The Host (index.js) spawns this script once per call through dsh's subprocess
service: one JSON request on stdin, one JSON response on stdout. The store
directory is argv[1]. CorvidKV is imported from the environment (pip-installed
package, or PYTHONPATH set by the Host); without it the reply is an error the
panel shows as "unavailable" instead of failing the chat. Dense/MLX extras are
never required: the default hash embedder + FTS5 route serves the trial well.
"""
import json
import sys


def main():
    try:
        req = json.load(sys.stdin)
    except Exception as exc:  # noqa: BLE001 - the Host gets one JSON line either way
        print(json.dumps({"error": f"bad request: {exc}"}))
        return
    try:
        from corvidkv.scale_mmu import CorvidScaleMMU
    except Exception as exc:  # noqa: BLE001
        print(json.dumps({"error": f"corvidkv bulunamadı (pip install corvidkv): {exc}"}, ensure_ascii=False))
        return
    mmu = CorvidScaleMMU(req["store"])
    try:
        op = req.get("op")
        if op == "ingest":
            texts = req.get("texts") or []
            lo, hi = mmu.ingest_pages_batch(texts)
            print(json.dumps({"ok": True, "from": lo, "to": hi}, ensure_ascii=False))
        elif op == "route":
            result = mmu.route(req.get("query") or "", top_k=int(req.get("top_k") or 3))
            print(json.dumps({
                "ok": True,
                "route_ms": result.route_ms,
                "pages": [{"page_num": p.page_num, "score": p.score, "text": p.text} for p in result.pages],
            }, ensure_ascii=False))
        elif op == "forget":
            # The package has no delete call. optimize takes the words out of the index, and VACUUM writes the file
            # again without its free pages, which still hold them. It also runs without a match: a retry after an error.
            texts = set(req.get("texts") or [])
            db = mmu._db
            with db:
                rows = [(n,) for n, text in db.execute("SELECT rowid, text FROM pages") if text in texts]
                if rows:
                    db.executemany("DELETE FROM pages WHERE rowid = ?", rows)
                    db.execute("INSERT INTO pages(pages) VALUES ('optimize')")
            db.execute("VACUUM")
            print(json.dumps({"ok": True, "removed": len(rows)}))
        elif op == "stats":
            print(json.dumps({"ok": True, "stats": mmu.storage_stats()}, ensure_ascii=False))
        else:
            print(json.dumps({"error": f"unknown op: {op!r}"}))
    except Exception as exc:  # noqa: BLE001
        print(json.dumps({"error": str(exc)}, ensure_ascii=False))
    finally:
        mmu.close()


if __name__ == "__main__":
    main()
