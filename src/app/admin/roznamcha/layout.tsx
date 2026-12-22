import RoznamchaBookLayout from "@/components/roznamcha/BookContext";

/** Every Roznamcha page works inside one Roznamcha, chosen here. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoznamchaBookLayout>{children}</RoznamchaBookLayout>;
}
