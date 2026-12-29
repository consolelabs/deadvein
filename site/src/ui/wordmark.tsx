const DEAD = "M11 0h5v2h-5zM22 0h7v2h-7zM31 0h7v2h-7zM41 0h4v2h-4zM48 0h7v2h-7zM10 2h7v2h-7zM22 2h8v2h-8zM31 2h7v2h-7zM40 2h6v2h-6zM48 2h8v2h-8zM8 4h10v2h-10zM22 4h3v2h-3zM27 4h3v2h-3zM31 4h3v2h-3zM40 4h2v2h-2zM44 4h2v2h-2zM48 4h3v2h-3zM53 4h3v2h-3zM10 6h8v2h-8zM22 6h3v2h-3zM27 6h3v2h-3zM31 6h6v2h-6zM39 6h3v2h-3zM44 6h3v2h-3zM48 6h3v2h-3zM53 6h3v2h-3zM12 8h5v2h-5zM22 8h3v2h-3zM27 8h3v2h-3zM31 8h6v2h-6zM39 8h3v2h-3zM44 8h3v2h-3zM48 8h3v2h-3zM53 8h3v2h-3zM10 10h5v2h-5zM22 10h3v2h-3zM27 10h3v2h-3zM31 10h3v2h-3zM39 10h8v2h-8zM48 10h3v2h-3zM53 10h3v2h-3zM10 12h3v2h-3zM22 12h8v2h-8zM31 12h7v2h-7zM39 12h3v2h-3zM44 12h3v2h-3zM48 12h8v2h-8zM10 14h1v2h-1zM22 14h7v2h-7zM31 14h7v2h-7zM39 14h3v2h-3zM44 14h3v2h-3zM48 14h7v2h-7z"
const VEIN = "M2 0h5v2h-5zM58 0h3v2h-3zM63 0h3v2h-3zM67 0h7v2h-7zM75 0h3v2h-3zM79 0h3v2h-3zM85 0h3v2h-3zM1 2h7v2h-7zM58 2h3v2h-3zM63 2h3v2h-3zM67 2h7v2h-7zM75 2h3v2h-3zM79 2h4v2h-4zM85 2h3v2h-3zM0 4h6v2h-6zM58 4h3v2h-3zM63 4h3v2h-3zM67 4h3v2h-3zM75 4h3v2h-3zM79 4h5v2h-5zM85 4h3v2h-3zM0 6h8v2h-8zM58 6h3v2h-3zM63 6h3v2h-3zM67 6h6v2h-6zM75 6h3v2h-3zM79 6h9v2h-9zM1 8h9v2h-9zM59 8h2v2h-2zM63 8h2v2h-2zM67 8h6v2h-6zM75 8h3v2h-3zM79 8h9v2h-9zM3 10h5v2h-5zM59 10h6v2h-6zM67 10h3v2h-3zM75 10h3v2h-3zM79 10h3v2h-3zM83 10h5v2h-5zM5 12h3v2h-3zM60 12h4v2h-4zM67 12h7v2h-7zM75 12h3v2h-3zM79 12h3v2h-3zM84 12h4v2h-4zM7 14h1v2h-1zM61 14h2v2h-2zM67 14h7v2h-7zM75 14h3v2h-3zM79 14h3v2h-3zM85 14h3v2h-3z"

export function Wordmark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 88 16" shapeRendering="crispEdges" role="img" aria-label="deadvein">
      <path className="fill-dried" d={DEAD} />
      <path className="fill-red" d={VEIN} />
    </svg>
  )
}
