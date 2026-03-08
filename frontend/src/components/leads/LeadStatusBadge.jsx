import Badge from "../shared/Badge";

const toneByStatus = {
  new: "default",
  calling: "info",
  qualified: "success",
  unqualified: "danger",
  booked: "purple",
  failed: "warning",
};

const labelByStatus = {
  new: "New",
  calling: "Calling...",
  qualified: "Qualified",
  unqualified: "Not Qualified",
  booked: "Meeting Booked",
  failed: "Call Failed",
};

export default function LeadStatusBadge({ status }) {
  return <Badge tone={toneByStatus[status]}>{labelByStatus[status] || status}</Badge>;
}

