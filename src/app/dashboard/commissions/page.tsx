import { requireUser } from "@/lib/auth";
import ComingSoon from "@/components/ComingSoon";

export default async function CommissionsPage() {
  await requireUser();
  return (
    <ComingSoon
      title="Komisyon"
      icon="💸"
      description="Auto-computed na komisyon ng City at Provincial Distributor, na may automated disbursement via Xendit (pending → processing → paid/failed)."
    />
  );
}
