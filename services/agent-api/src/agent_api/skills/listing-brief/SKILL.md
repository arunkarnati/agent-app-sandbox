---
name: listing-brief
description: Create a concise, factual brief for one synthetic sale listing. Use when a user asks to summarize a listing or explicitly asks to use the listing-brief skill.
---

# Listing brief

1. Call `get_synthetic_sale_listing` with artifact ID
   `sample-sale-listings-v1` and the record ID requested by the user. If no
   record ID is supplied, ask which listing to summarize.
2. Use only the returned listing fields. Do not infer facts such as investment
   value, neighborhood quality, condition, or availability beyond those fields.
3. Write a short brief with the title, price, location, property type, and the
   strongest listed highlights. Include property details and status only when
   useful, and identify the record as synthetic.
4. When the user asks for a card or visual brief, call
   `render_summary_surface` after the listing lookup. It emits an A2UI v1.0
   card. Use the listing title as the card title, a one-sentence factual
   summary, and a status that identifies the record as synthetic.
5. If the record cannot be loaded, explain the lookup issue without inventing a
   replacement listing or rendering a card.
