import Image from "next/image";
import Link from "next/link";
import BackButton from "./BackButton";
import ThemeToggle from "./ThemeToggle";

/** Header for standalone public pages: sticky brand bar plus a title band. */
export default function PublicPageHeader({
  eyebrow,
  title,
  description,
  meta,
}: {
  eyebrow: string;
  title: string;
  description: string;
  meta?: string;
}) {
  return (
    <>
      <div className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-8">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5">
            <Image src="/tdk-it-logo.svg" alt="" width={36} height={36} className="h-9 w-9 shrink-0" />
            <span className="whitespace-nowrap font-bold">TDK IT</span>
          </Link>
          <div className="flex shrink-0 items-center gap-3 sm:gap-5">
            <BackButton />
            <ThemeToggle className="h-11 w-11" />
          </div>
        </div>
      </div>

      <header className="border-b border-border bg-muted">
        <div className="mx-auto w-full max-w-5xl px-4 py-9 sm:px-8 sm:py-14">
          <p className="flex items-center gap-3 text-sm font-semibold text-muted-foreground">
            <span className="h-0.5 w-8 bg-primary" aria-hidden="true" />
            {eyebrow}
          </p>
          <h1 className="mt-3 font-serif-thai text-3xl font-bold leading-snug sm:text-5xl sm:leading-snug">{title}</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{description}</p>
          {meta && <p className="mt-4 text-sm font-medium text-muted-foreground">{meta}</p>}
        </div>
      </header>
    </>
  );
}
