import { Loader2 } from 'lucide-react';

/** Schermata di attesa a tutta pagina (auth callback, guardia di rotta). */
const Spinner = ({ label }: { label: string }) => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-muted">
    <Loader2 className="h-6 w-6 animate-spin text-accent" aria-hidden />
    <p className="text-sm">{label}</p>
  </div>
);

export default Spinner;
