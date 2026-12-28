export const DEFAULT_EXPRESS_SOURCE = `<a2ui>
root = Card(content)
content = Column([title, summary, status])
title = Text($/title)
summary = Text($/summary)
status = Text($/status, variant="caption")
</a2ui>`;

export const DEFAULT_SAMPLE_DATA = JSON.stringify(
  {
    title: "Cedar Workspace",
    summary: "Synthetic listing data bound to an A2UI surface.",
    status: "Sample",
  },
  null,
  2,
);

export const EXPRESS_EXAMPLES = [
  {
    id: "listing-card",
    title: "Listing card",
    summary: "A card with a title, description, and status label.",
    source: DEFAULT_EXPRESS_SOURCE,
    sampleData: DEFAULT_SAMPLE_DATA,
  },
  {
    id: "status-panel",
    title: "Status panel",
    summary: "A compact status message with supporting detail.",
    source: `<a2ui>
root = Card(content)
content = Column([title, message, status])
title = Text($/title)
message = Text($/message)
status = Text($/status, variant="caption")
</a2ui>`,
    sampleData: JSON.stringify(
      {
        title: "Import complete",
        message: "Three synthetic records were checked.",
        status: "Ready",
      },
      null,
      2,
    ),
  },
  {
    id: "metric-card",
    title: "Metric card",
    summary: "A labeled value with a short explanatory line.",
    source: `<a2ui>
root = Card(content)
content = Column([label, value, detail])
label = Text($/label, variant="caption")
value = Text($/value)
detail = Text($/detail)
</a2ui>`,
    sampleData: JSON.stringify(
      {
        label: "SAMPLE RECORDS",
        value: "12",
        detail: "Synthetic records available for this demo.",
      },
      null,
      2,
    ),
  },
];
