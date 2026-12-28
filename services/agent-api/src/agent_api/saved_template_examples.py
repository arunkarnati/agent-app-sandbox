"""Synthetic starter templates for the saved-template persistence probe."""

from dataclasses import dataclass


@dataclass(frozen=True)
class SavedTemplateExample:
    name: str
    surface_id: str
    express_source: str


SAVED_TEMPLATE_EXAMPLES = (
    SavedTemplateExample(
        name="Starter: Project status card",
        surface_id="starter-project-status",
        express_source="""<a2ui>
root = Card(content)
content = Column([title, summary, status])
title = Text($/title)
summary = Text($/summary)
status = Text($/status)
</a2ui>""",
    ),
    SavedTemplateExample(
        name="Starter: Review card",
        surface_id="starter-review-card",
        express_source="""<a2ui>
root = Card(content)
content = Column([title, owner, decision, next_step])
title = Text($/title)
owner = Text($/owner)
decision = Text($/decision)
next_step = Text($/next_step)
</a2ui>""",
    ),
)
