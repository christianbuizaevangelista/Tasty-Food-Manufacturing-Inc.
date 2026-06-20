import { requireUser } from "@/lib/auth";
import ComingSoon from "@/components/ComingSoon";

export default async function NetworkPage() {
  await requireUser();
  return (
    <ComingSoon
      title="Network"
      icon="🌐"
      description="Dito makikita ang buong network tree: Provincial → City → Reseller → Sub-Reseller, kasama ang pag-encode ng mga reseller per barangay."
    />
  );
}
