import Image from "next/image";
import type { Work } from "@/lib/work";

/** The main picture of a project, cropped to the shape every card shares. A phone screenshot is shown whole instead. */
export function WorkPicture({ work, sizes }: { work: Work; sizes: string }) {
  const main = work.pictures[0];
  if (!main) return null;
  const phone = main.height > main.width && main.height < main.width * 2.5;
  return <Image src={main.src} alt="" width={main.width} height={main.height} sizes={sizes} className={phone ? "work-shot phone" : "work-shot"} />;
}
