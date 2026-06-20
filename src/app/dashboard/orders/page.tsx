import { requireUser } from "@/lib/auth";
import ComingSoon from "@/components/ComingSoon";

export default async function OrdersPage() {
  await requireUser();
  return (
    <ComingSoon
      title="Mga Order"
      icon="🚚"
      description="Order management na may proof-of-payment upload, manual approval ng Admin, at SPX (Shopee Xpress) tracking (pending → packed → shipped → delivered)."
    />
  );
}
