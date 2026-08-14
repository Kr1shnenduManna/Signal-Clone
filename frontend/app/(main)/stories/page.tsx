"use client";

import ComingSoon from "@/components/ui/ComingSoon";
import { IconImage } from "@/components/ui/icons";

export default function StoriesPage() {
  return (
    <ComingSoon
      icon={<IconImage size={28} />}
      title="Stories"
      blurb="Stories are coming soon in this demo."
    />
  );
}