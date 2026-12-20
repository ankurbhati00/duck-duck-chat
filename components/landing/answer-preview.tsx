import { FileTile } from "@/components/chat/brand"

/**
 * The landing page's picture of the product: a question about a contract, an
 * answer citing [1], and the page it cites, with the quoted sentence
 * highlighted in the same green as the citation. Static markup, no screenshot,
 * so it follows the light and dark themes.
 */
export function AnswerPreview() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[30rem] pb-28 select-none sm:pb-24">
      {/* The cited page, behind the chat */}
      <div className="absolute right-0 bottom-0 w-[64%] rotate-2 rounded-lg border-[1.5px] border-tile-stroke bg-tile-pdf p-4 shadow-pop">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-foreground">
          <span className="truncate">employment-contract.pdf</span>
          <span className="ml-auto shrink-0 font-normal opacity-70">page 4</span>
        </div>
        <div className="mt-3 flex flex-col gap-1.5">
          <span className="h-1.5 w-[86%] rounded-full bg-tile-stroke/25" />
          <span className="h-1.5 w-[72%] rounded-full bg-tile-stroke/25" />
        </div>
        <p className="relative mt-2 text-[11px] leading-snug text-foreground">
          <span className="cite-highlight rounded-[3px] box-decoration-clone px-0.5">
            Either party may end this agreement by giving two months&apos; written notice.
          </span>
          <CiteMark className="absolute -top-2.5 -left-3" />
        </p>
        <div className="mt-2 flex flex-col gap-1.5">
          <span className="h-1.5 w-[90%] rounded-full bg-tile-stroke/25" />
          <span className="h-1.5 w-[58%] rounded-full bg-tile-stroke/25" />
        </div>
      </div>

      {/* The chat */}
      <div className="relative w-[88%] rounded-xl border bg-card p-4" style={{ boxShadow: "var(--sheet-shadow)" }}>
        <div className="ml-auto flex w-fit max-w-[90%] flex-col items-end gap-2">
          <span className="flex items-center gap-2 rounded-lg border bg-background py-1 pr-2.5 pl-1.5 text-[11px]">
            <FileTile kind="pdf" name="contract.pdf" className="size-5 rounded-[5px] text-[6px]" />
            employment-contract.pdf
          </span>
          <p className="rounded-xl rounded-br-sm bg-secondary px-3 py-2 text-[13px] leading-snug">
            How much notice do I have to give if I leave?
          </p>
        </div>
        <p className="mt-4 text-[13px] leading-relaxed">
          You have to give <strong>two months&apos; written notice</strong>, and the same applies if your employer ends
          the contract <CiteMark className="align-[1px]" />
        </p>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          Source: employment-contract.pdf, page 4
        </p>
      </div>
    </div>
  )
}

/** The [1] citation, styled the same in the answer and on the page so the eye links them. */
function CiteMark({ className }: { className?: string }) {
  return (
    <span
      className={`inline-grid h-4 min-w-4 place-items-center rounded-[4px] border-[1.3px] border-pop-border bg-pop px-0.5 font-heading text-[9px] leading-none font-bold text-pop-foreground shadow-pop-sm ${className ?? ""}`}
    >
      1
    </span>
  )
}
