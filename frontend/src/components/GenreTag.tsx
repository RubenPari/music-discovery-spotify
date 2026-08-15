// Il peso è reso come barra di riempimento dietro al nome del genere.
const GenreTag = ({ genre, weight }: { genre: string; weight: number }) => {
  const percent = Math.round(weight * 100);

  return (
    <span className="relative isolate flex items-center gap-2 overflow-hidden rounded-full border border-line bg-white/5 px-3 py-1.5 text-sm text-ink">
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 -z-10 bg-accent-soft"
        style={{ width: `${Math.max(percent, 6)}%` }}
      />
      {genre}
      <span className="text-xs text-faint">{percent}%</span>
    </span>
  );
};

export default GenreTag;
