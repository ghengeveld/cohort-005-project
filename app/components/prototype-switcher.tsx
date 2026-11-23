import { ArrowLeft, ArrowRight, FlaskConical } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { cn } from "~/lib/utils";

type Variant = {
  key: string;
  label: string;
};

export function PrototypeSwitcher({
  variants,
  current,
}: {
  variants: Variant[];
  current: string;
}) {
  const [, setSearchParams] = useSearchParams();

  function move(offset: number) {
    const currentIndex = Math.max(
      0,
      variants.findIndex((variant) => variant.key === current)
    );
    const next =
      variants[(currentIndex + offset + variants.length) % variants.length];
    setSearchParams({ variant: next.key }, { replace: true });
  }

  useEffect(() => {
    if (import.meta.env.PROD) return;

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "ArrowLeft") move(-1);
      if (event.key === "ArrowRight") move(1);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (import.meta.env.PROD) return null;

  const active =
    variants.find((variant) => variant.key === current) ?? variants[0];

  return (
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2">
      <div className="flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-950 p-1 text-zinc-100 shadow-2xl">
        <button
          type="button"
          onClick={() => move(-1)}
          className="grid size-8 place-items-center rounded-full hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          aria-label="Previous prototype variant"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="flex min-w-44 items-center justify-center gap-2 px-3 text-xs font-medium">
          <FlaskConical className="size-3.5 text-amber-300" />
          <span>
            {active.key}: {active.label}
          </span>
        </div>
        <button
          type="button"
          onClick={() => move(1)}
          className="grid size-8 place-items-center rounded-full hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          aria-label="Next prototype variant"
        >
          <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
