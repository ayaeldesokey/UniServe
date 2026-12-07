/** The UniServe "U" mark (same artwork as public/uniserve.svg). `bare` draws only the letter. */
export function Logo({ className = 'h-10 w-10', bare = false }: { className?: string; bare?: boolean }) {
  return (
    <svg className={`${className} shrink-0`} viewBox="0 0 64 64" role="img" aria-label="UniServe">
      {!bare && <rect width="64" height="64" rx="16" fill="#14243b" />}
      <path d="M18 18h10v24c0 5 3 8 9 8s9-3 9-8V18h10v25c0 11-7 17-19 17s-19-6-19-17V18Z" fill="#9bd8ce" />
    </svg>
  )
}
