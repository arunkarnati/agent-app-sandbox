"""Load allowlisted Agent Skills from the packaged agent_api module."""

from dataclasses import dataclass
from functools import lru_cache
from importlib.resources import files

SKILL_NAMES = ("listing-brief",)


@dataclass(frozen=True)
class AgentSkill:
    name: str
    description: str
    instructions: str


@lru_cache(maxsize=None)
def get_skill(name: str) -> AgentSkill:
    """Load one known skill without accepting caller-controlled file paths."""
    if name not in SKILL_NAMES:
        raise ValueError(f"Unknown agent skill: {name!r}.")

    content = (
        files("agent_api")
        .joinpath("skills", name, "SKILL.md")
        .read_text(encoding="utf-8")
    )
    if not content.startswith("---\n"):
        raise ValueError(f"Skill {name!r} is missing YAML frontmatter.")

    _, frontmatter, instructions = content.split("---", maxsplit=2)
    metadata: dict[str, str] = {}
    for line in frontmatter.splitlines():
        key, separator, value = line.partition(":")
        if separator:
            metadata[key.strip()] = value.strip()

    if metadata.get("name") != name or not metadata.get("description"):
        raise ValueError(f"Skill {name!r} has invalid name or description metadata.")

    return AgentSkill(
        name=name,
        description=metadata["description"],
        instructions=instructions.strip(),
    )


def list_skills() -> list[dict[str, str]]:
    """Return skill metadata for discovery without loading instructions."""
    return [
        {"name": skill.name, "description": skill.description}
        for skill in (get_skill(name) for name in SKILL_NAMES)
    ]
