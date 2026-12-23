import { AGREEMENT_STATUSES, type AgreementStatus } from "@/lib/agreements";

const LOOK: Record<AgreementStatus, string> = { sent: "tag-upcoming", signed: "tag-due", accepted: "tag-paid", withdrawn: "tag-upcoming" };

export function AgreementTag({ status }: { status: AgreementStatus }) {
  return <span className={`tag ${LOOK[status]}`}>{AGREEMENT_STATUSES[status]}</span>;
}
