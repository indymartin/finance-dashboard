import { useRef } from 'react';
import { Upload } from 'lucide-react';

interface Props {
  label: string;
  hint: string;
  loaded: boolean;
  onFile: (file: File) => void;
}

export function FileUpload({ label, hint, loaded, onFile }: Props) {
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div
      onClick={() => ref.current?.click()}
      className={`
        border-2 border-dashed rounded-xl p-8 cursor-pointer transition-all text-center
        ${loaded
          ? 'border-emerald-500 bg-emerald-500/10'
          : 'border-gray-700 hover:border-indigo-500 hover:bg-indigo-500/5'}
      `}
    >
      <input
        ref={ref}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
        }}
      />
      <Upload className={`mx-auto mb-3 w-8 h-8 ${loaded ? 'text-emerald-400' : 'text-gray-500'}`} />
      <p className={`font-medium ${loaded ? 'text-emerald-300' : 'text-gray-300'}`}>{label}</p>
      <p className="text-sm text-gray-500 mt-1">{loaded ? 'Loaded — click to replace' : hint}</p>
    </div>
  );
}
