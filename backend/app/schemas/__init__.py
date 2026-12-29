from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Text = lambda lo, hi: Annotated[str, StringConstraints(strip_whitespace=True, min_length=lo, max_length=hi)]
Status = Literal["Pending", "Critical", "Rescue sent", "Resolved"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ReportIn(Strict):
    category: Literal["Rescue needed", "Medical emergency", "Road blocked", "Food & water shortage", "Shelter capacity"]
    title: Text(1, 200)
    district: Text(1, 40)
    address: Text(0, 300) = ""
    description: Text(0, 5000) = ""
    urgent: bool = False


class StatusIn(Strict):
    status: Literal["Rescue sent", "Resolved"]


class NoteIn(Strict):
    note: Text(1, 2000)


class ProfileIn(Strict):
    full_name: Text(1, 100) | None = None
    phone: Text(0, 30) | None = None
    district: Text(1, 40) | None = None


class CenterIn(Strict):
    name: Text(1, 150)
    org: Text(1, 150)
    district: Text(1, 40)
    address: Text(1, 300)


class CenterPatch(Strict):
    name: Text(1, 150) | None = None
    org: Text(1, 150) | None = None
    district: Text(1, 40) | None = None
    address: Text(1, 300) | None = None
    status: Literal["Verified", "Pending", "Rejected"] | None = None


class ReviewIn(Strict):
    status: Literal["Verified", "Rejected"]


Quantity = Annotated[int, Field(strict=True, ge=0, le=100000)]


class DonationIn(Strict):
    center_id: UUID | None = None
    water: Quantity = 0
    food: Quantity = 0
    candles: Quantity = 0

    @model_validator(mode="after")
    def not_empty(self):
        if not (self.water or self.food or self.candles):
            raise ValueError("Select at least one item.")
        return self


class Question(Strict):
    message: Text(1, 500)


class QaIn(Strict):
    question: Text(1, 300)
    keyword: Text(1, 500)
    answer: Text(1, 3000)
    status: Literal["Active", "Outdated", "Disabled"] = "Active"


class QaPatch(Strict):
    question: Text(1, 300) | None = None
    keyword: Text(1, 500) | None = None
    answer: Text(1, 3000) | None = None
    status: Literal["Active", "Outdated", "Disabled"] | None = None


Role = Literal["citizen", "authority", "admin"]


class RoleIn(Strict):
    role: Role


class ActiveIn(Strict):
    is_active: bool


class DistrictsIn(Strict):
    districts: list[Text(1, 40)] = Field(max_length=64)


class InviteIn(DistrictsIn):
    email: Text(3, 254)
    full_name: Text(1, 100)
    role: Literal["authority", "admin"]
