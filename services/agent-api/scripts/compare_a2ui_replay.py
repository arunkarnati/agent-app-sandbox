"""Compare identical synthetic workflows across locked, baseline, and candidate SDKs."""

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path


def outcome(trace: dict) -> str:
    return str(len(trace["operations"])) if trace["accepted"] else "rejected"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--json",
        action="store_true",
        help="Include full snapshots, stage traces, feedback, and activity history.",
    )
    arguments = parser.parse_args()
    uv = shutil.which("uv")
    if uv is None:
        raise SystemExit("uv is required to run isolated SDK overlays.")
    service = Path(__file__).resolve().parents[1]
    matrix = [
        ("locked", []),
        ("baseline", ["a2ui-agent-sdk==0.12.0", "a2ui-core==0.7.1"]),
        ("candidate", ["a2ui-agent-sdk==0.14.1", "a2ui-core==0.9.0"]),
    ]
    reports = {}
    for label, dependencies in matrix:
        print(f"Running {label} replay comparison...", file=sys.stderr, flush=True)
        command = [uv, "run", "--frozen"]
        for dependency in dependencies:
            command.extend(["--with", dependency])
        command.extend(
            ["python", "-m", "agent_api.a2ui_replay_comparison_probe", "--json"]
        )
        result = subprocess.run(
            command,
            cwd=service,
            text=True,
            stdout=subprocess.PIPE,
            check=True,
            timeout=180,
        )
        reports[label] = json.loads(result.stdout)
    # A changed compiler must not silently change the reference workflow itself.
    reference = [
        (case["reference"]["accepted"], case["reference"]["operations"])
        for case in reports["locked"]["cases"]
    ]
    for label, report in reports.items():
        candidate = [
            (case["reference"]["accepted"], case["reference"]["operations"])
            for case in report["cases"]
        ]
        if candidate != reference:
            raise SystemExit(
                f"Reference compiler/workflow changed in {label}; inspect individual --json traces before interpreting replay parity."
            )
    if arguments.json:
        print(json.dumps(reports, indent=2))
        return
    print(
        "Counts are emitted update operations; 'rejected' means feedback with no publication."
    )
    for label, report in reports.items():
        print(
            f"{label}: {report['versions']}; surface setup: {report['surface_setup']}"
        )
    print(
        f"{'Case':30} {'Reference':12} {'SDK locked':12} {'SDK baseline':14} SDK candidate"
    )
    for index, case in enumerate(reports["locked"]["cases"]):
        values = [outcome(reports[label]["cases"][index]["sdk"]) for label, _ in matrix]
        print(
            f"{case['case']:30} {outcome(case['reference']):12} {values[0]:12} {values[1]:14} {values[2]}"
        )
    for label, report in reports.items():
        print(
            f"{label} catalog compatibility: "
            + str(
                {
                    key: value["accepted"]
                    for key, value in report["catalog_compatibility"].items()
                }
            )
        )
        mismatches = [case["case"] for case in report["cases"] if not case["matches"]]
        print(f"{label} mismatches: {', '.join(mismatches) or 'none'}")


if __name__ == "__main__":
    main()
