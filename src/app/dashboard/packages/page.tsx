import { requireUser } from "@/lib/auth";
import ComingSoon from "@/components/ComingSoon";

export default async function PackagesPage() {
  await requireUser();
  return (
    <ComingSoon
      title="Reseller Packages"
      icon="📦"
      description="Mga package offer na gawa ng Admin (products + quantities + fixed commission %). Pwedeng i-market ng City Distributor kahit cross-area, na may dropship fulfillment."
    />
  );
}
