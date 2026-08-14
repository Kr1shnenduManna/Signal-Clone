"use client";

import ComingSoon from "@/components/ui/ComingSoon";
import { IconPhone } from "@/components/ui/icons";

export default function CallsPage() {
  return (
    <ComingSoon
      icon={<IconPhone size={28} />}
      title="Calls"
      blurb="Voice and video calling are coming soon in this demo."
    />
  );
}