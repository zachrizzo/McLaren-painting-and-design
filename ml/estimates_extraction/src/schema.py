"""Pydantic models for extracted estimate records.

Bump SCHEMA_VERSION whenever any field is added/removed/retyped — this
invalidates the LLM extraction cache automatically.
"""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

SCHEMA_VERSION = 1

SourceFormat = Literal["pdf", "docx", "doc"]


class ExtractedEstimate(BaseModel):
    """One row of the estimates.csv output."""

    # Identity / metadata
    estimate_number: int = Field(description="Estimate number, leading zeros stripped.")
    revision_label: str = Field(default="", description='"", "Revised", "Revised 1", etc.')
    date: str = Field(description="ISO date YYYY-MM-DD.")
    customer_name: str = ""
    street_address: str = ""
    city: str = ""
    state: str = ""
    zip: str = ""
    source_file: str
    source_format: SourceFormat
    extraction_confidence: float = Field(ge=0.0, le=1.0)
    extraction_notes: str = ""

    # Set by validation stage (not by LLM)
    needs_review: bool = False
    validation_errors: Optional[str] = None

    # Job classification (multi-label)
    is_interior_paint: bool = False
    is_exterior_paint: bool = False
    is_deck_or_stain: bool = False
    is_carpentry: bool = False
    is_drywall: bool = False
    is_other: bool = False
    estimated_days: Optional[float] = None
    num_coats: Optional[int] = None
    paint_brand: Optional[str] = None
    paint_product: Optional[str] = None

    # Exterior scope
    ext_siding: bool = False
    ext_trim: bool = False
    ext_soffits: bool = False
    ext_rake: bool = False
    ext_fascia: bool = False
    ext_gutters: bool = False
    ext_downspouts: bool = False
    ext_doors: bool = False
    ext_shutters: bool = False
    ext_foundation: bool = False
    ext_deck: bool = False
    ext_shed: bool = False
    ext_power_wash: bool = False
    ext_rot_removal: bool = False
    ext_carpentry_included: bool = False

    # Interior scope
    int_ceilings_painted: bool = False
    int_baseboards_painted: bool = False
    int_doors_painted: bool = False
    int_trim_painted: bool = False
    int_walls_painted: bool = False
    int_has_basement: bool = False
    int_has_kitchen: bool = False
    int_has_dining_room: bool = False
    int_has_living_room: bool = False
    int_has_family_room: bool = False
    int_has_foyer: bool = False
    int_num_bedrooms: Optional[int] = None
    int_num_bathrooms: Optional[int] = None
    int_num_closets: Optional[int] = None
    int_num_rooms_total: Optional[int] = None

    # Pricing
    original_total: float = Field(description="The signed contract price before add-ons. ML target.")
    subtotal_before_discount: Optional[float] = None
    discount_pct: Optional[float] = None
    prep_cost: Optional[float] = None
    materials_cost: Optional[float] = None
    labor_cost: Optional[float] = None
    additions_total: Optional[float] = None
    final_total: float
    additions_description: Optional[str] = None

    # Free-text
    scope_of_work_raw: str = ""
    color_notes_raw: str = ""


class LLMExtraction(BaseModel):
    """Subset returned directly by the LLM (everything ExtractedEstimate has
    *except* identity fields the orchestrator already knows from the filename
    and validation fields the validator sets)."""

    date: str
    customer_name: str = ""
    street_address: str = ""
    city: str = ""
    state: str = ""
    zip: str = ""
    extraction_confidence: float = Field(ge=0.0, le=1.0)
    extraction_notes: str = ""

    is_interior_paint: bool = False
    is_exterior_paint: bool = False
    is_deck_or_stain: bool = False
    is_carpentry: bool = False
    is_drywall: bool = False
    is_other: bool = False
    estimated_days: Optional[float] = None
    num_coats: Optional[int] = None
    paint_brand: Optional[str] = None
    paint_product: Optional[str] = None

    ext_siding: bool = False
    ext_trim: bool = False
    ext_soffits: bool = False
    ext_rake: bool = False
    ext_fascia: bool = False
    ext_gutters: bool = False
    ext_downspouts: bool = False
    ext_doors: bool = False
    ext_shutters: bool = False
    ext_foundation: bool = False
    ext_deck: bool = False
    ext_shed: bool = False
    ext_power_wash: bool = False
    ext_rot_removal: bool = False
    ext_carpentry_included: bool = False

    int_ceilings_painted: bool = False
    int_baseboards_painted: bool = False
    int_doors_painted: bool = False
    int_trim_painted: bool = False
    int_walls_painted: bool = False
    int_has_basement: bool = False
    int_has_kitchen: bool = False
    int_has_dining_room: bool = False
    int_has_living_room: bool = False
    int_has_family_room: bool = False
    int_has_foyer: bool = False
    int_num_bedrooms: Optional[int] = None
    int_num_bathrooms: Optional[int] = None
    int_num_closets: Optional[int] = None
    int_num_rooms_total: Optional[int] = None

    original_total: float
    subtotal_before_discount: Optional[float] = None
    discount_pct: Optional[float] = None
    prep_cost: Optional[float] = None
    materials_cost: Optional[float] = None
    labor_cost: Optional[float] = None
    additions_total: Optional[float] = None
    final_total: float
    additions_description: Optional[str] = None

    scope_of_work_raw: str = ""
    color_notes_raw: str = ""
