"""Single-file PDF extraction workflow for the document extraction probe."""

import os
from functools import lru_cache

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from pydantic_ai import Agent
from pydantic_ai.messages import BinaryContent

MAX_PDF_BYTES = 5 * 1024 * 1024
MODEL = "google:gemini-3.5-flash-lite"

EXTRACTION_INSTRUCTIONS = (
    "Extract only information explicitly visible in the attached synthetic or "
    "user-provided PDF. Return null for missing fields and an empty list when "
    "there are no line items. Do not infer values or calculate amounts. For each "
    "returned value, include a short exact quote from the document and its page "
    "number. If the document is unreadable or not an itemized receipt, return "
    "the fields you can support and explain the limitation in notes."
)


class ReceiptLineItem(BaseModel):
    description: str
    quantity: str | None = None
    amount: str | None = None


class ExtractionEvidence(BaseModel):
    field: str
    page: int = Field(ge=1)
    quote: str


class ReceiptExtraction(BaseModel):
    document_type: str | None = None
    reference_id: str | None = None
    document_date: str | None = None
    currency: str | None = None
    items: list[ReceiptLineItem] = Field(default_factory=list)
    subtotal: str | None = None
    tax: str | None = None
    total: str | None = None
    evidence: list[ExtractionEvidence] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


@lru_cache(maxsize=1)
def get_document_extraction_agent() -> Agent[None, ReceiptExtraction]:
    return Agent(
        MODEL,
        output_type=ReceiptExtraction,
        instructions=EXTRACTION_INSTRUCTIONS,
    )


router = APIRouter()


@router.post("/probes/document-extraction")
async def extract_document(request: Request) -> dict[str, object]:
    if not os.getenv("GOOGLE_API_KEY", "").strip():
        raise HTTPException(
            status_code=503,
            detail="Configure GOOGLE_API_KEY and restart the Agent API to extract a PDF.",
        )

    if (
        request.headers.get("content-type", "").split(";", maxsplit=1)[0].lower()
        != "application/pdf"
    ):
        raise HTTPException(status_code=415, detail="Upload one PDF file.")

    content_length = request.headers.get("content-length")
    if (
        content_length
        and content_length.isdigit()
        and int(content_length) > MAX_PDF_BYTES
    ):
        raise HTTPException(
            status_code=413, detail="PDF files must be 5 MiB or smaller."
        )

    chunks: list[bytes] = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_PDF_BYTES:
            raise HTTPException(
                status_code=413, detail="PDF files must be 5 MiB or smaller."
            )
        chunks.append(chunk)

    data = b"".join(chunks)
    if not data.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400, detail="The uploaded file does not look like a PDF."
        )

    try:
        result = await get_document_extraction_agent().run(
            [
                "Extract the receipt fields and supporting evidence from this PDF.",
                BinaryContent(data=data, media_type="application/pdf"),
            ]
        )
    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail="The configured model could not extract this PDF.",
        ) from error

    return result.output.model_dump()
