import { MotionProvider } from "@/components/ui/motion";

export default function SiteDevLayout({ children }: { children: React.ReactNode }) {
  return <MotionProvider>{children}</MotionProvider>;
}
