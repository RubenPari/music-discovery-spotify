const GenreTag = ({ genre, weight }: { genre: string; weight: number }) => (
  <span className="rounded-full bg-zinc-800 px-3 py-1 text-sm text-zinc-200">
    {genre}
    <span className="ml-2 text-xs text-zinc-500">{Math.round(weight * 100)}%</span>
  </span>
);

export default GenreTag;
