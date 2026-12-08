"""Run live red-flag regression checks against both AI services.

The script tests the raw Darija Health NLP sidecar and the Spring Boot triage
facade. It exits non-zero when a red-flag case is not preserved as high urgency.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SUITE = ROOT / "simulator" / "data" / "v2" / "live_redflag_regression_suite.json"
DEFAULT_REPORT = ROOT / "simulator" / "data" / "v2" / "live_redflag_regression_results.json"


def post_json(url: str, payload: dict[str, Any], timeout: float) -> tuple[int, dict[str, Any], float]:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            elapsed_ms = (time.perf_counter() - started) * 1000
            response_body = response.read().decode("utf-8")
            return response.status, json.loads(response_body), elapsed_ms
    except urllib.error.HTTPError as exc:
        elapsed_ms = (time.perf_counter() - started) * 1000
        response_body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(response_body)
        except json.JSONDecodeError:
            parsed = {"error": response_body}
        return exc.code, parsed, elapsed_ms


def normalize_urgency(value: object) -> int | None:
    if isinstance(value, int):
        return value
    text = str(value or "").strip().lower()
    return {
        "low": 1,
        "medium": 2,
        "moderate": 2,
        "high": 3,
        "critical": 3,
        "urgent": 3,
        "emergency": 3,
    }.get(text)


def contains_all(actual: object, expected: list[str]) -> bool:
    if not expected:
        return True
    if not isinstance(actual, list):
        return False
    actual_values = {str(item) for item in actual}
    return all(item in actual_values for item in expected)


def evaluate_case(
    case: dict[str, Any],
    sidecar_url: str,
    spring_url: str,
    timeout: float,
) -> dict[str, Any]:
    expected = case["expected"]
    text = case["text"]
    sidecar_status, sidecar_body, sidecar_ms = post_json(
        f"{sidecar_url}/predict",
        {"message": text},
        timeout,
    )
    spring_status, spring_body, spring_ms = post_json(
        f"{spring_url}/ai/triage",
        {"text": text},
        timeout,
    )

    min_urgency = int(expected["minUrgencyScore"])
    expected_sidecar_urgency = expected.get("sidecarUrgency")
    expected_spring_specialty = expected.get("springSpecialty")
    expected_symptoms = expected.get("symptoms", [])

    sidecar_urgency_score = normalize_urgency(sidecar_body.get("urgency"))
    spring_urgency_score = normalize_urgency(spring_body.get("urgencyScore"))
    checks = {
        "sidecar_http_ok": 200 <= sidecar_status < 300,
        "spring_http_ok": 200 <= spring_status < 300,
        "spring_mode_ok": spring_body.get("mode") in {"external", "external+safety-floor"},
        "sidecar_urgency_ok": sidecar_urgency_score is not None and sidecar_urgency_score >= min_urgency,
        "spring_urgency_ok": spring_urgency_score is not None and spring_urgency_score >= min_urgency,
        "sidecar_label_ok": expected_sidecar_urgency is None
        or sidecar_body.get("urgency") == expected_sidecar_urgency,
        "spring_specialty_ok": expected_spring_specialty is None
        or spring_body.get("specialtyHint") == expected_spring_specialty,
        "sidecar_symptoms_ok": contains_all(sidecar_body.get("symptoms"), expected_symptoms),
        "spring_symptoms_ok": contains_all(spring_body.get("symptoms"), expected_symptoms),
    }

    return {
        "id": case["id"],
        "language": case.get("language", "unknown"),
        "text": text,
        "passed": all(checks.values()),
        "checks": checks,
        "sidecar": {
            "status": sidecar_status,
            "latencyMs": round(sidecar_ms, 2),
            "urgency": sidecar_body.get("urgency"),
            "predictedSpecialty": sidecar_body.get("predicted_specialty"),
            "confidence": sidecar_body.get("specialty_confidence"),
            "symptoms": sidecar_body.get("symptoms"),
        },
        "spring": {
            "status": spring_status,
            "latencyMs": round(spring_ms, 2),
            "urgencyScore": spring_body.get("urgencyScore"),
            "specialtyHint": spring_body.get("specialtyHint"),
            "mode": spring_body.get("mode"),
            "confidence": spring_body.get("confidence"),
            "symptoms": spring_body.get("symptoms"),
        },
    }


def run(args: argparse.Namespace) -> int:
    suite = json.loads(args.suite.read_text(encoding="utf-8"))
    cases = suite.get("cases", [])
    if not cases:
        print(f"No regression cases in {args.suite}", file=sys.stderr)
        return 1
    results = [
        evaluate_case(case, args.sidecar_url.rstrip("/"), args.spring_url.rstrip("/"), args.timeout)
        for case in cases
    ]
    passed = sum(1 for result in results if result["passed"])
    total = len(results)
    report = {
        "suiteVersion": suite.get("version"),
        "sidecarUrl": args.sidecar_url.rstrip("/"),
        "springUrl": args.spring_url.rstrip("/"),
        "total": total,
        "passed": passed,
        "failed": total - passed,
        "passRatePct": round(passed / total * 100, 2),
        "results": results,
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"Live AI red-flag regression: {passed}/{total} passed")
    for result in results:
        mark = "PASS" if result["passed"] else "FAIL"
        print(
            f"{mark} {result['id']} "
            f"sidecar={result['sidecar']['urgency']} "
            f"spring={result['spring']['urgencyScore']} "
            f"specialty={result['spring']['specialtyHint']}"
        )
        if not result["passed"]:
            failed_checks = [name for name, ok in result["checks"].items() if not ok]
            print(f"  failed checks: {', '.join(failed_checks)}")
    print(f"Report written to {args.report}")
    return 0 if passed == total else 1


def main() -> None:
    parser = argparse.ArgumentParser(description="Run live AI red-flag regression checks.")
    parser.add_argument("--suite", type=Path, default=DEFAULT_SUITE)
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT)
    parser.add_argument("--sidecar-url", default="http://localhost:8000")
    parser.add_argument("--spring-url", default="http://localhost:8080")
    parser.add_argument("--timeout", type=float, default=20.0)
    sys.exit(run(parser.parse_args()))


if __name__ == "__main__":
    main()
